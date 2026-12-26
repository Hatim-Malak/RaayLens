from __future__ import annotations

from typing import Any, TypedDict


class AnalysisGraphState(TypedDict, total=False):
    listing_id: str
    product_id: str
    job_id: str
    batches: list[list[dict[str, str]]]
    batch_index: int
    completed_batch_ids: list[str]
    batches_processed_this_run: int
    halted: bool
    final_status: str
    message: str
    insight_id: str | None
    retry_after_seconds: int | None
    max_batch_size: int
    max_batch_chars: int
    max_review_chars: int
    max_reviews_per_run: int
    interrupt_after_batches: int | None
    analysis_started_ts: float
    summary: dict[str, Any]
