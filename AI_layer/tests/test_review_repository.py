from __future__ import annotations

from datetime import datetime, timezone

import pytest
from bson import ObjectId

from database import COLLECTION_REVIEWS, serialize_doc, to_id_str, to_object_id
from normalizers import compute_content_hash, normalize_review_record
from repositories import create_product_with_listing, save_normalized_reviews


def test_save_normalized_reviews_deduplicates_and_tracks_content_hash(in_memory_db):
    _, listing_oid = create_product_with_listing(
        in_memory_db,
        name="RaayLens Buds",
        model="RL-100",
        variant="Black",
        store="amazon",
        url="https://www.amazon.in/dp/B000TEST",
    )

    r1 = normalize_review_record(
        {
            "externalReviewId": "R01",
            "text": "Calls sound clear, but the battery lasts only two hours.",
            "rating": 3,
            "reviewDate": "2026-12-01",
        }
    )
    first_save = save_normalized_reviews(in_memory_db, listing_oid, [r1])
    assert first_save.inserted_count == 1
    assert first_save.reanalysis_required_count == 1

    # Simulate completed Groq analysis
    in_memory_db[COLLECTION_REVIEWS].update_one(
        {"listingId": listing_oid, "externalReviewId": "R01"},
        {
            "$set": {
                "analysisStatus": "completed",
                "labels": {"overallSentiment": "mixed", "features": [], "featureRequests": []},
                "modelVersion": "llama-3.3-70b-versatile",
            }
        },
    )

    # Identical re-scrape -> unchanged, no reanalysis
    repeat_save = save_normalized_reviews(in_memory_db, listing_oid, [r1])
    assert repeat_save.inserted_count == 0
    assert repeat_save.unchanged_count == 1
    assert repeat_save.reanalysis_required_count == 0

    # Rating-only update -> preserve AI labels, recalculate metrics
    r1_rating_changed = normalize_review_record(
        {
            "externalReviewId": "R01",
            "text": "Calls sound clear, but the battery lasts only two hours.",
            "rating": 4,
            "reviewDate": "2026-12-01",
        }
    )
    rating_save = save_normalized_reviews(in_memory_db, listing_oid, [r1_rating_changed])
    assert rating_save.updated_metadata_count == 1
    assert rating_save.reanalysis_required_count == 0
    assert rating_save.recalculate_metrics is True

    doc_after_rating = in_memory_db[COLLECTION_REVIEWS].find_one(
        {"listingId": listing_oid, "externalReviewId": "R01"}
    )
    assert doc_after_rating is not None
    assert doc_after_rating["rating"] == 4
    assert doc_after_rating["analysisStatus"] == "completed"
    assert doc_after_rating["modelVersion"] == "llama-3.3-70b-versatile"

    # Edited text -> contentHash changes -> reset to pending for AI re-run
    r1_text_changed = normalize_review_record(
        {
            "externalReviewId": "R01",
            "text": "Calls sound clear, and battery improved after update.",
            "rating": 4,
            "reviewDate": "2026-12-01",
        }
    )
    text_save = save_normalized_reviews(in_memory_db, listing_oid, [r1_text_changed])
    assert text_save.updated_text_count == 1
    assert text_save.reanalysis_required_count == 1

    doc_after_text = in_memory_db[COLLECTION_REVIEWS].find_one(
        {"listingId": listing_oid, "externalReviewId": "R01"}
    )
    assert doc_after_text is not None
    assert doc_after_text["analysisStatus"] == "pending"
    assert doc_after_text["labels"] is None
    assert doc_after_text["contentHash"] == compute_content_hash(
        "Calls sound clear, and battery improved after update."
    )


def test_reviews_without_stable_id_are_never_collapsed(in_memory_db):
    _, listing_oid = create_product_with_listing(
        in_memory_db,
        name="RaayLens Buds",
        model="RL-100",
        variant="Black",
        store="flipkart",
        url="https://www.flipkart.com/product/p/itm123",
    )

    buyer_one = normalize_review_record(
        {"externalReviewId": None, "text": "Good product.", "rating": 5, "reviewDate": "2026-12-01"}
    )
    buyer_two = normalize_review_record(
        {"externalReviewId": "", "text": "Good product.", "rating": 4, "reviewDate": "2026-12-02"}
    )

    summary = save_normalized_reviews(in_memory_db, listing_oid, [buyer_one, buyer_two])
    assert summary.inserted_count == 2
    assert summary.uncertain_count == 2
    assert summary.total_reviews_in_listing == 2

    docs = [d for d in in_memory_db[COLLECTION_REVIEWS].docs if d["listingId"] == listing_oid]
    assert all(d["uncertainMatch"] is True for d in docs)
    assert docs[0]["uncertaintyReason"] == "missing_stable_review_id"
    assert docs[1]["uncertaintyReason"] == "missing_stable_id_and_matching_text"


def test_object_id_and_serialization_helpers():
    oid = ObjectId()
    hex_id = to_id_str(oid)
    assert hex_id == str(oid)
    assert to_object_id(hex_id, "listingId") == oid

    with pytest.raises(ValueError):
        to_object_id("invalid-object-id", "listingId")

    serialized = serialize_doc({"_id": oid, "createdAt": datetime(2026, 12, 1, tzinfo=timezone.utc)})
    assert serialized == {"_id": str(oid), "createdAt": "2026-12-01T00:00:00+00:00"}
