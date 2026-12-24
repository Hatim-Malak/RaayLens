from __future__ import annotations

import hashlib
import math
import re
import unicodedata
from dataclasses import dataclass
from datetime import date, datetime, timezone
from typing import Any, Literal

DATE_PATTERN = re.compile(r"^\d{4}-\d{2}-\d{2}$")
HORIZONTAL_WS_PATTERN = re.compile(r"[ \t]+")


class ReviewValidationError(ValueError):
    """Raised when a review record fails normalization or field validation."""

    def __init__(self, field: str, message: str):
        super().__init__(message)
        self.field = field
        self.message = message


@dataclass(frozen=True)
class NormalizedReview:
    external_review_id: str | None
    text: str
    rating: int | float | None
    review_date: datetime | None
    content_hash: str
    source: Literal["csv", "scraper"] = "csv"
    is_test_data: bool = False


def normalize_text(raw_text: Any) -> str:
    """
    Trim whitespace, preserve Hindi (Devanagari) and Hinglish text,
    and reject empty or non-string review text.
    """
    if raw_text is None:
        raise ReviewValidationError("review_text", "Review text is required.")
    if not isinstance(raw_text, str):
        raw_text = str(raw_text)

    normalized = unicodedata.normalize("NFC", raw_text)
    normalized = normalized.replace("\r\n", "\n").replace("\r", "\n")
    lines = [HORIZONTAL_WS_PATTERN.sub(" ", line).strip() for line in normalized.split("\n")]
    cleaned = "\n".join(line for line in lines if line != "" or len(lines) == 1).strip()

    if not cleaned:
        raise ReviewValidationError("review_text", "Review text cannot be empty.")
    return cleaned


def compute_content_hash(normalized_text: str) -> str:
    """Return a deterministic SHA-256 hex digest of normalized review text."""
    return hashlib.sha256(normalized_text.encode("utf-8")).hexdigest()


def normalize_rating(raw_rating: Any) -> int | float | None:
    """
    Keep missing ratings as None (BSON null).
    Validate optional ratings to be within [1, 5].
    """
    if raw_rating is None:
        return None
    if isinstance(raw_rating, bool):
        raise ReviewValidationError("rating", "Rating must be a number between 1 and 5.")
    if isinstance(raw_rating, str):
        stripped = raw_rating.strip()
        if not stripped:
            return None
        raw_value: Any = stripped
    else:
        raw_value = raw_rating

    try:
        numeric = float(raw_value)
    except (TypeError, ValueError) as exc:
        raise ReviewValidationError("rating", f"Invalid rating {raw_rating!r}: must be 1 to 5.") from exc

    if math.isnan(numeric) or math.isinf(numeric) or numeric < 1 or numeric > 5:
        raise ReviewValidationError("rating", f"Rating {raw_rating!r} must be between 1 and 5.")

    if numeric.is_integer():
        return int(numeric)
    return round(numeric, 2)


def normalize_review_date(raw_date: Any) -> datetime | None:
    """
    Keep missing dates as None (BSON null).
    Require YYYY-MM-DD format and convert to UTC midnight datetime for BSON Date parity.
    """
    if raw_date is None:
        return None
    if isinstance(raw_date, datetime):
        dt = raw_date if raw_date.tzinfo is not None else raw_date.replace(tzinfo=timezone.utc)
        return datetime(dt.year, dt.month, dt.day, tzinfo=timezone.utc)
    if isinstance(raw_date, date):
        return datetime(raw_date.year, raw_date.month, raw_date.day, tzinfo=timezone.utc)

    s = str(raw_date).strip()
    if not s:
        return None
    if not DATE_PATTERN.match(s):
        raise ReviewValidationError("review_date", f"Invalid date {raw_date!r}: expected YYYY-MM-DD.")
    try:
        parsed = datetime.strptime(s, "%Y-%m-%d")
    except ValueError as exc:
        raise ReviewValidationError("review_date", f"Invalid calendar date {raw_date!r}.") from exc

    return parsed.replace(tzinfo=timezone.utc)


def normalize_external_review_id(raw_id: Any) -> str | None:
    """Trim source review ID; return None when no stable ID exists."""
    if raw_id is None:
        return None
    s = str(raw_id).strip()
    return s if s else None


def normalize_review_record(
    raw: dict[str, Any],
    *,
    source: Literal["csv", "scraper"] = "csv",
    require_external_id: bool = False,
    is_test_data: bool = False,
) -> NormalizedReview:
    """
    Shared normalizer for both CSV imports and web scrapers.
    """
    raw_id = raw.get("review_id") if "review_id" in raw else raw.get("externalReviewId")
    external_review_id = normalize_external_review_id(raw_id)
    if require_external_id and external_review_id is None:
        raise ReviewValidationError("review_id", "Review ID is required.")

    raw_text = raw.get("review_text") if "review_text" in raw else raw.get("text")
    text = normalize_text(raw_text)

    raw_rating = raw.get("rating")
    rating = normalize_rating(raw_rating)

    raw_date = raw.get("review_date") if "review_date" in raw else raw.get("reviewDate")
    review_date = normalize_review_date(raw_date)

    return NormalizedReview(
        external_review_id=external_review_id,
        text=text,
        rating=rating,
        review_date=review_date,
        content_hash=compute_content_hash(text),
        source=source,
        is_test_data=is_test_data,
    )
