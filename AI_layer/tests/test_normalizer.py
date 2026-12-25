from __future__ import annotations

from datetime import datetime, timezone

import pytest

from normalizers import (
    ReviewValidationError,
    normalize_rating,
    normalize_review_date,
    normalize_review_record,
    normalize_text,
)


def test_normalize_text_preserves_hindi_and_hinglish():
    assert normalize_text("   आवाज़ बहुत अच्छी है।   ") == "आवाज़ बहुत अच्छी है।"
    assert normalize_text("  Battery   bahut jaldi\tkhatam hoti hai.  ") == (
        "Battery bahut jaldi khatam hoti hai."
    )

    with pytest.raises(ReviewValidationError):
        normalize_text("   \n\t  ")
    with pytest.raises(ReviewValidationError):
        normalize_text(None)


def test_normalize_rating_and_date():
    assert normalize_rating(None) is None
    assert normalize_rating("") is None
    assert normalize_rating("4") == 4
    assert normalize_rating(3.0) == 3

    for bad_rating in ["0", "6", "-2", "bad", True]:
        with pytest.raises(ReviewValidationError):
            normalize_rating(bad_rating)

    assert normalize_review_date(None) is None
    assert normalize_review_date("") is None
    assert normalize_review_date("2026-12-03") == datetime(2026, 12, 3, tzinfo=timezone.utc)

    for bad_date in ["12/03/2026", "2026-13-01", "2026-02-30"]:
        with pytest.raises(ReviewValidationError):
            normalize_review_date(bad_date)


def test_normalize_review_record_defaults_to_scraper_source():
    rec = normalize_review_record(
        {
            "externalReviewId": "  R01 ",
            "text": "  Good mic clarity  ",
            "rating": 4,
            "reviewDate": "2026-12-01",
        }
    )
    assert rec.external_review_id == "R01"
    assert rec.text == "Good mic clarity"
    assert rec.rating == 4
    assert rec.source == "scraper"
