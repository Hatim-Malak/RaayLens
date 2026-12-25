from __future__ import annotations

from dataclasses import dataclass, field

from .groq_client import BatchAnalyzerClient
from .schemas import ReviewAnalysisItem
from .validator import validate_batch_response


@dataclass
class BatchOutcome:
    succeeded: dict[str, ReviewAnalysisItem] = field(default_factory=dict)
    flagged_ids: dict[str, str] = field(default_factory=dict)
    retried_ids: list[str] = field(default_factory=list)


def analyze_batch_with_retry(
    client: BatchAnalyzerClient,
    batch_items: list[dict[str, str]],
) -> BatchOutcome:
    """
    Analyze one batch and validate IDs + excerpts.
    Token-efficiency optimization: if some reviews pass and only a subset fail,
    retry ONLY the failed IDs once rather than re-sending the whole batch.
    Unresolved records are flagged for manual review and excluded from sentiment metrics.
    """
    if not batch_items:
        return BatchOutcome()

    expected_texts = {item["id"]: item["text"] for item in batch_items}
    first_response = client.analyze_batch(batch_items)
    first_validation = validate_batch_response(expected_texts, first_response)

    outcome = BatchOutcome(succeeded=dict(first_validation.valid_by_id))

    if not first_validation.invalid_ids:
        return outcome

    failed_items = [item for item in batch_items if item["id"] in first_validation.invalid_ids]
    outcome.retried_ids = [item["id"] for item in failed_items]

    retry_texts = {item["id"]: item["text"] for item in failed_items}
    retry_response = client.analyze_batch(failed_items)
    retry_validation = validate_batch_response(retry_texts, retry_response)

    outcome.succeeded.update(retry_validation.valid_by_id)
    for rid, reason in retry_validation.invalid_ids.items():
        outcome.flagged_ids[rid] = reason

    return outcome
