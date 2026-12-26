from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any

from .schemas import BatchAnalysisResponse, ReviewAnalysisItem

WS_PATTERN = re.compile(r"\s+")


@dataclass
class BatchValidationResult:
    valid_by_id: dict[str, ReviewAnalysisItem] = field(default_factory=dict)
    invalid_ids: dict[str, str] = field(default_factory=dict)
    extra_ids: list[str] = field(default_factory=list)
    duplicate_ids: list[str] = field(default_factory=list)


def _normalize_for_match(text: str) -> str:
    return WS_PATTERN.sub(" ", text or "").strip().casefold()


def verify_excerpt_in_text(excerpt: str, source_text: str) -> bool:
    """Verify that an AI-returned excerpt actually appears in the supplied review text."""
    clean_excerpt = _normalize_for_match(excerpt).strip(".,;:\"'")
    if not clean_excerpt:
        return False
    clean_source = _normalize_for_match(source_text)
    return clean_excerpt in clean_source


def validate_batch_response(
    expected_texts_by_id: dict[str, str],
    response: BatchAnalysisResponse,
) -> BatchValidationResult:
    """
    Validate a Groq batch response:
    - Detect missing, extra, or duplicate review IDs.
    - Verify every feature excerpt against the supplied redacted review text.
    """
    result = BatchValidationResult()
    seen_counts: dict[str, int] = {}

    for item in response.results:
        rid = item.review_id
        seen_counts[rid] = seen_counts.get(rid, 0) + 1

    for rid, count in seen_counts.items():
        if rid not in expected_texts_by_id:
            result.extra_ids.append(rid)
        elif count > 1:
            result.duplicate_ids.append(rid)
            result.invalid_ids[rid] = f"Duplicate review_id {rid!r} returned by model."

    for item in response.results:
        rid = item.review_id
        if rid not in expected_texts_by_id or rid in result.invalid_ids:
            continue

        source_text = expected_texts_by_id[rid]
        bad_excerpts = [
            f.excerpt for f in item.features if not verify_excerpt_in_text(f.excerpt, source_text)
        ]
        if bad_excerpts:
            result.invalid_ids[rid] = f"Unverified excerpt(s): {bad_excerpts!r}"
            continue

        result.valid_by_id[rid] = item

    for expected_id in expected_texts_by_id:
        if expected_id not in result.valid_by_id and expected_id not in result.invalid_ids:
            result.invalid_ids[expected_id] = "Missing review_id in model response."

    return result


def _normalize_feature_name(raw_name: str) -> str:
    cleaned = WS_PATTERN.sub(" ", (raw_name or "").strip().lower())
    return cleaned or "general"


def to_mongo_labels(item: ReviewAnalysisItem) -> dict[str, Any]:
    """Convert Pydantic ReviewAnalysisItem into MongoDB `reviews.labels` shape."""
    return {
        "overallSentiment": item.overall_sentiment,
        "features": [
            {
                "name": _normalize_feature_name(feat.name),
                "sentiment": feat.sentiment,
                "excerpt": feat.excerpt.strip(),
            }
            for feat in item.features
        ],
        "featureRequests": [req.strip() for req in item.feature_requests if req.strip()],
    }
