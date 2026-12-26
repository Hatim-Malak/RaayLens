from __future__ import annotations

import math
import threading
import time
from datetime import datetime, timedelta, timezone

from bson import ObjectId
from pymongo.database import Database

from ai import resume_analysis_job, run_analysis_workflow
from config import get_settings
from repositories import (
    count_listing_review_statuses,
    get_job,
    update_job_state,
)
from scrapers import ScrapeStatus, scrape_listing_reviews

# Pilot single-worker lock: one active job runs at a time inside FastAPI.
_ACTIVE_LOCK = threading.Lock()
_ACTIVE_JOB_INFO: dict[str, str] | None = None  # {"job_id": ..., "listing_id": ...}


def try_acquire_worker(job_id: str, listing_id: str) -> tuple[bool, str]:
    """
    Acquire the single-worker slot for `job_id`.
    Returns (acquired, reason):
      - (True, "acquired") if slot was free
      - (False, "already_running") if this exact job or listing is already active
      - (False, "busy") if another listing is currently running
    """
    global _ACTIVE_JOB_INFO
    with _ACTIVE_LOCK:
        if _ACTIVE_JOB_INFO is None:
            _ACTIVE_JOB_INFO = {"job_id": job_id, "listing_id": listing_id}
            return True, "acquired"
        if _ACTIVE_JOB_INFO["job_id"] == job_id or _ACTIVE_JOB_INFO["listing_id"] == listing_id:
            return False, "already_running"
        return False, "busy"


def release_worker(job_id: str) -> None:
    global _ACTIVE_JOB_INFO
    with _ACTIVE_LOCK:
        if _ACTIVE_JOB_INFO is not None and _ACTIVE_JOB_INFO["job_id"] == job_id:
            _ACTIVE_JOB_INFO = None


def get_active_worker_info() -> dict[str, str] | None:
    with _ACTIVE_LOCK:
        return dict(_ACTIVE_JOB_INFO) if _ACTIVE_JOB_INFO is not None else None


def run_job_pipeline(
    db: Database,
    job_id: str | ObjectId,
    *,
    scraper_fn=scrape_listing_reviews,
    workflow_fn=run_analysis_workflow,
    resume_fn=resume_analysis_job,
) -> None:
    """
    Execute collection (web scraping) followed by LangGraph AI analysis for a job.
    Stops immediately if scraping is blocked/restricted and never bypasses access controls.
    """
    job_doc = get_job(db, job_id)
    job_id_str = str(job_doc["_id"])
    listing_oid: ObjectId = job_doc["listingId"]
    completed_batches = list(job_doc.get("completedBatchIds") or [])
    mode = str(job_doc.get("mode") or "next")
    settings = get_settings()
    batch_limit = min(50, max(1, int(job_doc.get("batchLimit") or settings.reviews_per_run)))

    try:
        # If this job already completed batches earlier (paused/interrupted), resume AI directly
        if completed_batches or job_doc.get("stage") in {"paused", "interrupted"}:
            resume_fn(db, job_doc["_id"])
            return

        counts = count_listing_review_statuses(db, listing_oid)

        # If pending reviews already exist in MongoDB (e.g. >50 were saved), analyze the next 50 directly
        if mode == "next" and counts.get("pendingCount", 0) > 0:
            workflow_fn(
                db,
                listing_oid,
                job_id=job_doc["_id"],
                max_reviews_per_run=batch_limit,
            )
            return
        update_job_state(
            db,
            job_doc["_id"],
            stage="collecting",
            status="active",
            progress={
                **counts,
                "pagesVisited": 0,
                "maxPages": 0,
                "scrapedCount": 0,
                "percentComplete": 8,
                "estimatedRemainingSeconds": None,
            },
            completed_batch_ids=completed_batches,
        )

        scrape_started = time.monotonic()

        def _on_page_progress(
            pages_visited: int,
            max_pages: int,
            scraped_count: int,
            will_continue: bool,
        ) -> None:
            elapsed = max(0.5, time.monotonic() - scrape_started)
            avg_page_sec = elapsed / max(pages_visited, 1)
            est_ai_sec = max(2, math.ceil(max(scraped_count, 1) / 5) * 3)
            if will_continue:
                pct = min(38, 10 + int(28 * (pages_visited / max(max_pages, 1))))
                rem_pages = max(1, min(max_pages - pages_visited, 3))
                est_rem = round(avg_page_sec * rem_pages) + est_ai_sec
            else:
                pct = 40
                est_rem = est_ai_sec

            live_counts = count_listing_review_statuses(db, listing_oid)
            update_job_state(
                db,
                job_doc["_id"],
                stage="collecting",
                status="active",
                progress={
                    **live_counts,
                    "pagesVisited": pages_visited,
                    "maxPages": max_pages,
                    "scrapedCount": scraped_count,
                    "percentComplete": pct,
                    "estimatedRemainingSeconds": est_rem,
                },
                completed_batch_ids=completed_batches,
            )

        if scraper_fn is scrape_listing_reviews:
            scrape_result = scraper_fn(
                db,
                listing_oid,
                max_reviews=batch_limit,
                mode=mode,
                on_page_progress=_on_page_progress,
            )
        else:
            scrape_result = scraper_fn(db, listing_oid)
        counts = count_listing_review_statuses(db, listing_oid)

        if scrape_result.status in {ScrapeStatus.RESTRICTED, ScrapeStatus.RATE_LIMITED}:
            now = datetime.now(timezone.utc)
            retry_at = (
                now + timedelta(seconds=scrape_result.retry_after_seconds)
                if scrape_result.retry_after_seconds is not None
                else None
            )
            mapped_status = "paused" if scrape_result.status == ScrapeStatus.RATE_LIMITED else "restricted"
            update_job_state(
                db,
                job_doc["_id"],
                stage=mapped_status,
                status=mapped_status,
                progress=counts,
                completed_batch_ids=completed_batches,
                retry_after=retry_at,
                failure_reason=scrape_result.message,
            )
            return

        if scrape_result.status in {ScrapeStatus.INVALID_URL, ScrapeStatus.PARSE_ERROR}:
            update_job_state(
                db,
                job_doc["_id"],
                stage="failed",
                status="failed",
                progress=counts,
                completed_batch_ids=completed_batches,
                failure_reason=scrape_result.message,
            )
            return

        if scrape_result.status == ScrapeStatus.NO_REVIEWS:
            update_job_state(
                db,
                job_doc["_id"],
                stage="completed",
                status="completed",
                progress=counts,
                completed_batch_ids=completed_batches,
                completed_at=datetime.now(timezone.utc),
                failure_reason=scrape_result.message,
            )
            return

        workflow_result = workflow_fn(
            db,
            listing_oid,
            job_id=job_doc["_id"],
            max_reviews_per_run=batch_limit,
        )
        if scrape_result.status == ScrapeStatus.PARTIAL and workflow_result.status == "completed":
            final_counts = count_listing_review_statuses(db, listing_oid)
            updated_job = get_job(db, job_doc["_id"])
            update_job_state(
                db,
                job_doc["_id"],
                stage="partial",
                status="partial",
                progress=final_counts,
                completed_batch_ids=list(updated_job.get("completedBatchIds") or []),
                completed_at=datetime.now(timezone.utc),
                failure_reason=scrape_result.message,
            )
    except Exception as exc:
        counts = count_listing_review_statuses(db, listing_oid)
        update_job_state(
            db,
            job_doc["_id"],
            stage="failed",
            status="failed",
            progress=counts,
            completed_batch_ids=completed_batches,
            failure_reason=str(exc),
        )
    finally:
        release_worker(job_id_str)
