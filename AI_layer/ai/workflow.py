from __future__ import annotations

from dataclasses import asdict, dataclass
from datetime import datetime, timedelta, timezone
import time
from typing import Any

from bson import ObjectId
from langgraph.graph import END, START, StateGraph
from pymongo.database import Database

from config import get_settings
from repositories import (
    count_listing_review_statuses,
    create_job,
    find_listing_with_product,
    find_pending_reviews_for_listing,
    get_job,
    publish_insights_for_job,
    save_batch_analysis_results,
    update_job_state,
)
from .batch_analyzer import analyze_batch_with_retry
from .graph_state import AnalysisGraphState
from .groq_client import BatchAnalyzerClient, GroqRateLimitError, LangChainGroqClient
from .pii_redactor import prepare_review_for_ai
from .prompt_builder import split_into_adaptive_batches
from .validator import to_mongo_labels


@dataclass(frozen=True)
class WorkflowRunResult:
    job_id: str
    listing_id: str
    product_id: str
    status: str
    batches_completed_this_run: int
    total_completed_batches: int
    analyzed_count: int
    pending_count: int
    flagged_count: int
    insight_id: str | None
    message: str

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def _with_scrape_meta(
    db: Database,
    job_id: str,
    counts: dict[str, Any],
    *,
    percent_complete: int,
    estimated_remaining_seconds: int | None,
) -> dict[str, Any]:
    try:
        existing = get_job(db, job_id).get("progress") or {}
    except LookupError:
        existing = {}
    return {
        **counts,
        "pagesVisited": existing.get("pagesVisited", 0),
        "maxPages": existing.get("maxPages", 0),
        "scrapedCount": existing.get("scrapedCount", counts.get("savedCount", 0)),
        "percentComplete": percent_complete,
        "estimatedRemainingSeconds": estimated_remaining_seconds,
    }


def build_analysis_graph(
    db: Database,
    client: BatchAnalyzerClient,
    *,
    auto_wait_max_seconds: int = 0,
    max_rate_limit_retries: int = 4,
    inter_batch_delay_seconds: float = 0.0,
    sleep_fn=time.sleep,
):
    """
    Build the LangGraph StateGraph that loads pending reviews, analyzes them
    in token-budgeted batches, persists each batch before continuing, handles
    rate-limit pauses / interruptions, and publishes final insights.
    """

    def load_pending_node(state: AnalysisGraphState) -> AnalysisGraphState:
        listing_id = state["listing_id"]
        job_id = state["job_id"]
        max_review_chars = state["max_review_chars"]
        max_batch_size = state["max_batch_size"]
        max_batch_chars = state["max_batch_chars"]
        max_reviews_per_run = state.get("max_reviews_per_run", 50)

        pending_docs = find_pending_reviews_for_listing(db, listing_id)[:max_reviews_per_run]
        prepared_items = [
            {
                "id": str(doc["_id"]),
                "prepared_text": prepare_review_for_ai(
                    doc.get("text", ""),
                    max_chars=max_review_chars,
                ),
            }
            for doc in pending_docs
        ]

        batches = split_into_adaptive_batches(
            prepared_items,
            max_batch_size=max_batch_size,
            max_batch_chars=max_batch_chars,
        )

        counts = count_listing_review_statuses(db, listing_id)
        saved_total = max(counts.get("savedCount", 0), 1)
        done_total = counts.get("analyzedCount", 0) + counts.get("flaggedCount", 0)
        start_pct = 40 + int(55 * (done_total / saved_total)) if batches else 92
        est_seconds = len(batches) * 3 + 2 if batches else 1
        progress = _with_scrape_meta(
            db,
            job_id,
            counts,
            percent_complete=max(40, start_pct),
            estimated_remaining_seconds=est_seconds,
        )
        update_job_state(
            db,
            job_id,
            stage="analyzing",
            status="active",
            progress=progress,
            completed_batch_ids=state.get("completed_batch_ids", []),
            retry_after=None,
            failure_reason=None,
        )

        return {
            "batches": batches,
            "batch_index": 0,
            "batches_processed_this_run": 0,
            "analysis_started_ts": time.monotonic(),
            "halted": False,
        }

    def analyze_next_batch_node(state: AnalysisGraphState) -> AnalysisGraphState:
        batches = state.get("batches", [])
        batch_index = state.get("batch_index", 0)
        processed_this_run = state.get("batches_processed_this_run", 0)
        interrupt_after = state.get("interrupt_after_batches")
        listing_id = state["listing_id"]
        job_id = state["job_id"]
        completed_batch_ids = list(state.get("completed_batch_ids", []))

        if interrupt_after is not None and processed_this_run >= interrupt_after:
            progress = count_listing_review_statuses(db, listing_id)
            update_job_state(
                db,
                job_id,
                stage="interrupted",
                status="interrupted",
                progress=progress,
                completed_batch_ids=completed_batch_ids,
                failure_reason="Job interrupted before all batches finished.",
            )
            return {
                "halted": True,
                "final_status": "interrupted",
                "message": "Job interrupted; remaining pending reviews can be resumed.",
            }

        batch = batches[batch_index]
        payload = [{"id": item["id"], "text": item["prepared_text"]} for item in batch]

        if batch_index > 0 and inter_batch_delay_seconds > 0:
            sleep_fn(inter_batch_delay_seconds)

        outcome = None
        for attempt in range(max_rate_limit_retries + 1):
            try:
                outcome = analyze_batch_with_retry(client, payload)
                break
            except GroqRateLimitError as exc:
                now = datetime.now(timezone.utc)
                can_auto_wait = (
                    not exc.is_daily_quota
                    and auto_wait_max_seconds > 0
                    and (exc.retry_after_seconds is None or exc.retry_after_seconds <= auto_wait_max_seconds)
                    and attempt < max_rate_limit_retries
                )
                if can_auto_wait:
                    wait_seconds = min(
                        max(int(exc.retry_after_seconds or 12) + 1, 3),
                        auto_wait_max_seconds,
                    )
                    retry_at = now + timedelta(seconds=wait_seconds)
                    counts = count_listing_review_statuses(db, listing_id)
                    saved_total = max(counts.get("savedCount", 0), 1)
                    done_total = counts.get("analyzedCount", 0) + counts.get("flaggedCount", 0)
                    pct = 40 + int(55 * (done_total / saved_total))
                    rem_batches = max(1, len(batches) - batch_index)
                    cooldown_progress = _with_scrape_meta(
                        db,
                        job_id,
                        counts,
                        percent_complete=min(95, max(40, pct)),
                        estimated_remaining_seconds=wait_seconds + rem_batches * 4,
                    )
                    update_job_state(
                        db,
                        job_id,
                        stage="analyzing",
                        status="active",
                        progress=cooldown_progress,
                        completed_batch_ids=completed_batch_ids,
                        retry_after=retry_at,
                        failure_reason=(
                            f"Groq rate limit cooldown — automatically resuming in {wait_seconds}s "
                            f"(retry {attempt + 1}/{max_rate_limit_retries})."
                        ),
                    )
                    sleep_fn(wait_seconds)
                    update_job_state(
                        db,
                        job_id,
                        stage="analyzing",
                        status="active",
                        completed_batch_ids=completed_batch_ids,
                        retry_after=None,
                        failure_reason=None,
                    )
                    continue

                retry_at = (
                    now + timedelta(seconds=exc.retry_after_seconds)
                    if exc.retry_after_seconds is not None
                    else None
                )
                reason = (
                    "Groq daily token quota reached. Job paused until quota resets."
                    if exc.is_daily_quota
                    else "Groq rate limit reached. Job paused; resume after retry window."
                )
                progress = count_listing_review_statuses(db, listing_id)
                update_job_state(
                    db,
                    job_id,
                    stage="paused",
                    status="paused",
                    progress=progress,
                    completed_batch_ids=completed_batch_ids,
                    retry_after=retry_at,
                    failure_reason=reason,
                )
                return {
                    "halted": True,
                    "final_status": "paused",
                    "retry_after_seconds": exc.retry_after_seconds,
                    "message": reason,
                }

        assert outcome is not None

        labels_by_id = {
            rid: to_mongo_labels(item)
            for rid, item in outcome.succeeded.items()
        }
        save_batch_analysis_results(
            db,
            succeeded_labels_by_id=labels_by_id,
            flagged_reasons_by_id=outcome.flagged_ids,
            model_version=client.model_name,
        )

        batch_id = f"batch-{len(completed_batch_ids) + 1}"
        completed_batch_ids.append(batch_id)

        done_batches = batch_index + 1
        new_processed_count = processed_this_run + 1
        elapsed = max(0.5, time.monotonic() - state.get("analysis_started_ts", time.monotonic()))
        sec_per_batch = elapsed / max(new_processed_count, 1)
        remaining_batches = max(0, len(batches) - done_batches)
        est_remaining = round(sec_per_batch * remaining_batches) + 2

        counts = count_listing_review_statuses(db, listing_id)
        saved_total = max(counts.get("savedCount", 0), 1)
        done_total = counts.get("analyzedCount", 0) + counts.get("flaggedCount", 0)
        pct = 40 + int(55 * (done_total / saved_total))
        progress = _with_scrape_meta(
            db,
            job_id,
            counts,
            percent_complete=min(95, max(40, pct)),
            estimated_remaining_seconds=est_remaining,
        )
        update_job_state(
            db,
            job_id,
            stage="analyzing",
            status="active",
            progress=progress,
            completed_batch_ids=completed_batch_ids,
        )

        return {
            "batch_index": batch_index + 1,
            "batches_processed_this_run": new_processed_count,
            "completed_batch_ids": completed_batch_ids,
            "halted": False,
        }

    def finalize_insights_node(state: AnalysisGraphState) -> AnalysisGraphState:
        listing_id = state["listing_id"]
        product_id = state["product_id"]
        job_id = state["job_id"]
        completed_batch_ids = list(state.get("completed_batch_ids", []))

        counts = count_listing_review_statuses(db, listing_id)
        update_job_state(
            db,
            job_id,
            stage="aggregating",
            status="active",
            progress=_with_scrape_meta(
                db,
                job_id,
                counts,
                percent_complete=96,
                estimated_remaining_seconds=1,
            ),
            completed_batch_ids=completed_batch_ids,
        )

        insight_oid = publish_insights_for_job(
            db,
            product_id=product_id,
            listing_id=listing_id,
            job_id=job_id,
        )

        now = datetime.now(timezone.utc)
        final_counts = count_listing_review_statuses(db, listing_id)
        update_job_state(
            db,
            job_id,
            stage="completed",
            status="completed",
            progress=_with_scrape_meta(
                db,
                job_id,
                final_counts,
                percent_complete=100,
                estimated_remaining_seconds=0,
            ),
            completed_batch_ids=completed_batch_ids,
            completed_at=now,
            failure_reason=None,
        )

        return {
            "final_status": "completed",
            "insight_id": str(insight_oid),
            "message": "Analysis and insight aggregation completed.",
        }

    def route_after_load(state: AnalysisGraphState) -> str:
        if state.get("batches"):
            return "analyze_next_batch"
        return "finalize_insights"

    def route_after_batch(state: AnalysisGraphState) -> str:
        if state.get("halted"):
            return "halt"
        batches = state.get("batches", [])
        if state.get("batch_index", 0) < len(batches):
            return "next_batch"
        return "finalize"

    graph = StateGraph(AnalysisGraphState)
    graph.add_node("load_pending", load_pending_node)
    graph.add_node("analyze_next_batch", analyze_next_batch_node)
    graph.add_node("finalize_insights", finalize_insights_node)

    graph.add_edge(START, "load_pending")
    graph.add_conditional_edges(
        "load_pending",
        route_after_load,
        {
            "analyze_next_batch": "analyze_next_batch",
            "finalize_insights": "finalize_insights",
        },
    )
    graph.add_conditional_edges(
        "analyze_next_batch",
        route_after_batch,
        {
            "next_batch": "analyze_next_batch",
            "finalize": "finalize_insights",
            "halt": END,
        },
    )
    graph.add_edge("finalize_insights", END)

    return graph.compile()


def run_analysis_workflow(
    db: Database,
    listing_id: str | ObjectId,
    *,
    job_id: str | ObjectId | None = None,
    client: BatchAnalyzerClient | None = None,
    max_batch_size: int | None = None,
    max_batch_chars: int | None = None,
    max_review_chars: int | None = None,
    max_reviews_per_run: int | None = None,
    interrupt_after_batches: int | None = None,
    auto_wait_max_seconds: int | None = None,
    max_rate_limit_retries: int = 4,
    inter_batch_delay_seconds: float | None = None,
    sleep_fn=time.sleep,
) -> WorkflowRunResult:
    """
    Start or resume the LangGraph AI analysis workflow for a listing.
    Only processes reviews currently marked `analysisStatus='pending'`.
    """
    settings = get_settings()
    product_doc, listing_doc = find_listing_with_product(db, listing_id)
    listing_oid: ObjectId = listing_doc["_id"]
    product_oid: ObjectId = product_doc["_id"]

    existing_completed_batches: list[str] = []
    if job_id is None:
        progress = count_listing_review_statuses(db, listing_oid)
        resolved_job_oid = create_job(
            db,
            listing_oid,
            product_id=product_oid,
            total_target=progress["savedCount"],
        )
    else:
        job_doc = get_job(db, job_id)
        resolved_job_oid = job_doc["_id"]
        existing_completed_batches = list(job_doc.get("completedBatchIds") or [])

    resolved_auto_wait = (
        auto_wait_max_seconds
        if auto_wait_max_seconds is not None
        else (0 if client is not None else 75)
    )
    resolved_inter_batch_delay = (
        inter_batch_delay_seconds
        if inter_batch_delay_seconds is not None
        else (0.0 if client is not None else 2.0)
    )

    active_client = client or LangChainGroqClient()
    app = build_analysis_graph(
        db,
        active_client,
        auto_wait_max_seconds=resolved_auto_wait,
        max_rate_limit_retries=max_rate_limit_retries,
        inter_batch_delay_seconds=resolved_inter_batch_delay,
        sleep_fn=sleep_fn,
    )

    final_state = app.invoke(
        {
            "listing_id": str(listing_oid),
            "product_id": str(product_oid),
            "job_id": str(resolved_job_oid),
            "completed_batch_ids": existing_completed_batches,
            "max_batch_size": max_batch_size or settings.batch_size,
            "max_batch_chars": max_batch_chars or settings.max_batch_chars,
            "max_review_chars": max_review_chars or settings.max_review_chars,
            "max_reviews_per_run": max_reviews_per_run or settings.reviews_per_run,
            "interrupt_after_batches": interrupt_after_batches,
        }
    )

    counts = count_listing_review_statuses(db, listing_oid)
    return WorkflowRunResult(
        job_id=str(resolved_job_oid),
        listing_id=str(listing_oid),
        product_id=str(product_oid),
        status=final_state.get("final_status", "completed"),
        batches_completed_this_run=final_state.get("batches_processed_this_run", 0),
        total_completed_batches=len(final_state.get("completed_batch_ids", existing_completed_batches)),
        analyzed_count=counts["analyzedCount"],
        pending_count=counts["pendingCount"],
        flagged_count=counts["flaggedCount"],
        insight_id=final_state.get("insight_id"),
        message=final_state.get("message", "Finished."),
    )


def resume_analysis_job(
    db: Database,
    job_id: str | ObjectId,
    *,
    client: BatchAnalyzerClient | None = None,
    max_batch_size: int | None = None,
    max_batch_chars: int | None = None,
    max_review_chars: int | None = None,
) -> WorkflowRunResult:
    """Resume a paused or interrupted job from MongoDB, processing only unfinished pending reviews."""
    job_doc = get_job(db, job_id)
    return run_analysis_workflow(
        db,
        job_doc["listingId"],
        job_id=job_doc["_id"],
        client=client,
        max_batch_size=max_batch_size,
        max_batch_chars=max_batch_chars,
        max_review_chars=max_review_chars,
    )
