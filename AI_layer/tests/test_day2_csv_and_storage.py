from __future__ import annotations

from copy import deepcopy
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pytest
from bson import ObjectId
from pymongo.errors import DuplicateKeyError

from collectors.csv_importer import confirm_csv_import, preview_csv_bytes, save_normalized_reviews
from collectors.normalizer import (
    NormalizedReview,
    ReviewValidationError,
    compute_content_hash,
    normalize_rating,
    normalize_review_date,
    normalize_review_record,
    normalize_text,
)
from db import (
    COLLECTION_INSIGHTS,
    COLLECTION_JOBS,
    COLLECTION_PRODUCTS,
    COLLECTION_REVIEWS,
    create_product_with_listing,
    ensure_indexes,
    serialize_doc,
    to_id_str,
    to_object_id,
)

TESTS_DIR = Path(__file__).resolve().parent
SAMPLE_CSV_PATH = TESTS_DIR / "reviews.csv"


class _InsertOneResult:
    def __init__(self, inserted_id: ObjectId):
        self.inserted_id = inserted_id


class InMemoryCollection:
    """
    Minimal PyMongo-compatible in-memory collection that enforces RaayLens indexes
    (including the partial unique index on (listingId, externalReviewId) for string IDs).
    """

    def __init__(self, name: str):
        self.name = name
        self.docs: list[dict[str, Any]] = []
        self.indexes: list[dict[str, Any]] = []

    def create_index(self, keys, **kwargs):
        self.indexes.append({"keys": list(keys), **kwargs})
        return kwargs.get("name") or "_".join(k for k, _ in keys)

    def _matches_query(self, doc: dict[str, Any], query: dict[str, Any]) -> bool:
        for key, expected in query.items():
            if key == "listings._id":
                listings = doc.get("listings", [])
                if not any(lst.get("_id") == expected for lst in listings):
                    return False
            elif doc.get(key) != expected:
                return False
        return True

    def find_one(self, query: dict[str, Any]) -> dict[str, Any] | None:
        for doc in self.docs:
            if self._matches_query(doc, query):
                return deepcopy(doc)
        return None

    def count_documents(self, query: dict[str, Any]) -> int:
        return sum(1 for doc in self.docs if self._matches_query(doc, query))

    def insert_one(self, doc: dict[str, Any]) -> _InsertOneResult:
        stored = deepcopy(doc)
        if "_id" not in stored:
            stored["_id"] = ObjectId()

        if self.name == COLLECTION_REVIEWS and isinstance(stored.get("externalReviewId"), str):
            for existing in self.docs:
                if (
                    existing.get("listingId") == stored.get("listingId")
                    and existing.get("externalReviewId") == stored.get("externalReviewId")
                ):
                    raise DuplicateKeyError("duplicate key error on (listingId, externalReviewId)")

        self.docs.append(stored)
        return _InsertOneResult(stored["_id"])

    def update_one(self, query: dict[str, Any], update: dict[str, Any]) -> None:
        for doc in self.docs:
            if self._matches_query(doc, query):
                set_fields = update.get("$set", {})
                for key, value in set_fields.items():
                    if key.startswith("listings.$."):
                        field = key.split("listings.$.", 1)[1]
                        target_listing_id = query.get("listings._id")
                        for lst in doc.get("listings", []):
                            if lst.get("_id") == target_listing_id:
                                lst[field] = deepcopy(value)
                    else:
                        doc[key] = deepcopy(value)
                return


class InMemoryDatabase:
    def __init__(self):
        self.collections: dict[str, InMemoryCollection] = {
            COLLECTION_PRODUCTS: InMemoryCollection(COLLECTION_PRODUCTS),
            COLLECTION_REVIEWS: InMemoryCollection(COLLECTION_REVIEWS),
            COLLECTION_JOBS: InMemoryCollection(COLLECTION_JOBS),
            COLLECTION_INSIGHTS: InMemoryCollection(COLLECTION_INSIGHTS),
        }

    def __getitem__(self, name: str) -> InMemoryCollection:
        if name not in self.collections:
            self.collections[name] = InMemoryCollection(name)
        return self.collections[name]


def test_normalizer_preserves_hindi_hinglish_and_trims_whitespace():
    hindi = normalize_text("   आवाज़ बहुत अच्छी है।   ")
    hinglish = normalize_text("  Battery   bahut jaldi\tkhatam hoti hai.  ")

    assert hindi == "आवाज़ बहुत अच्छी है।"
    assert hinglish == "Battery bahut jaldi khatam hoti hai."

    with pytest.raises(ReviewValidationError):
        normalize_text("   \n\t  ")
    with pytest.raises(ReviewValidationError):
        normalize_text(None)


def test_normalizer_ratings_and_dates():
    assert normalize_rating(None) is None
    assert normalize_rating("") is None
    assert normalize_rating("  ") is None
    assert normalize_rating("3") == 3
    assert normalize_rating(5) == 5

    for invalid in ["0", "6", "-1", "abc", True]:
        with pytest.raises(ReviewValidationError):
            normalize_rating(invalid)

    assert normalize_review_date("") is None
    assert normalize_review_date(None) is None
    parsed = normalize_review_date("2026-12-03")
    assert parsed == datetime(2026, 12, 3, tzinfo=timezone.utc)

    for bad_date in ["12/03/2026", "2026-13-01", "2026-02-30", "yesterday"]:
        with pytest.raises(ReviewValidationError):
            normalize_review_date(bad_date)


def test_preview_csv_reports_errors_by_row_number_without_saving():
    db = InMemoryDatabase()
    ensure_indexes(db)
    _, listing_oid = create_product_with_listing(
        db,
        name="RaayLens Buds",
        model="RL-100",
        variant="Black",
        store="csv",
    )

    bad_csv = (
        "review_id,review_text,rating,review_date\n"
        "R01,Great sound,,2026-12-01\n"
        ",Missing ID,4,2026-12-02\n"
        "R03,   ,3,2026-12-03\n"
        "R04,Bad rating,6,2026-12-04\n"
        "R05,Bad date,2,12/05/2026\n"
        "R01,Duplicate ID in file,4,2026-12-06\n"
    ).encode("utf-8")

    preview = preview_csv_bytes(bad_csv)
    assert preview.total_rows == 6
    assert preview.valid_count == 1
    assert preview.error_count == 5
    assert [(e.row_number, e.field) for e in preview.errors] == [
        (2, "review_id"),
        (3, "review_text"),
        (4, "rating"),
        (5, "review_date"),
        (6, "review_id"),
    ]
    assert db[COLLECTION_REVIEWS].count_documents({"listingId": listing_oid}) == 0

    # Save valid rows only after explicit confirmation
    _, summary = confirm_csv_import(db, listing_oid, bad_csv)
    assert summary is not None
    assert summary.inserted_count == 1
    assert db[COLLECTION_REVIEWS].count_documents({"listingId": listing_oid}) == 1
    saved = db[COLLECTION_REVIEWS].find_one({"externalReviewId": "R01"})
    assert saved is not None
    assert saved["rating"] is None


def test_import_synthetic_csv_twice_without_duplicates():
    db = InMemoryDatabase()
    ensure_indexes(db)
    product_oid, listing_oid = create_product_with_listing(
        db,
        name="RaayLens Buds",
        model="RL-100",
        variant="Black",
        store="csv",
    )

    csv_bytes = SAMPLE_CSV_PATH.read_bytes()

    preview1, summary1 = confirm_csv_import(db, str(listing_oid), csv_bytes, is_test_data=True)
    assert preview1.error_count == 0
    assert preview1.valid_count == 5
    assert summary1 is not None
    assert summary1.inserted_count == 5
    assert summary1.total_reviews_in_listing == 5

    # Second import of the exact same file: zero duplicates, zero reanalysis
    preview2, summary2 = confirm_csv_import(db, str(listing_oid), csv_bytes, is_test_data=True)
    assert preview2.error_count == 0
    assert summary2 is not None
    assert summary2.inserted_count == 0
    assert summary2.updated_text_count == 0
    assert summary2.updated_metadata_count == 0
    assert summary2.unchanged_count == 5
    assert summary2.reanalysis_required_count == 0
    assert summary2.recalculate_metrics is False
    assert summary2.total_reviews_in_listing == 5
    assert db[COLLECTION_REVIEWS].count_documents({"listingId": listing_oid}) == 5

    # Verify Hindi text and BSON types preserved
    r03 = db[COLLECTION_REVIEWS].find_one({"listingId": listing_oid, "externalReviewId": "R03"})
    assert r03 is not None
    assert r03["text"] == "आवाज़ बहुत अच्छी है।"
    assert r03["rating"] == 5
    assert r03["productId"] == product_oid
    assert r03["isTestData"] is True


def test_content_hash_controls_reanalysis_vs_metric_recalculation():
    db = InMemoryDatabase()
    ensure_indexes(db)
    _, listing_oid = create_product_with_listing(
        db,
        name="RaayLens Buds",
        model="RL-100",
        variant="Black",
        store="csv",
    )

    initial_csv = (
        "review_id,review_text,rating,review_date\n"
        "R01,\"Calls sound clear, but the battery lasts only two hours.\",3,2026-12-01\n"
    ).encode("utf-8")
    _, s1 = confirm_csv_import(db, listing_oid, initial_csv)
    assert s1 is not None and s1.reanalysis_required_count == 1

    # Simulate Day 5 analysis already completed
    db[COLLECTION_REVIEWS].update_one(
        {"listingId": listing_oid, "externalReviewId": "R01"},
        {
            "$set": {
                "analysisStatus": "completed",
                "labels": {"overallSentiment": "mixed", "features": [], "featureRequests": []},
                "modelVersion": "llama-3.3-70b-versatile",
            }
        },
    )

    # Change ONLY rating -> recalculate metrics, preserve labels, do NOT rerun Groq
    rating_only_csv = (
        "review_id,review_text,rating,review_date\n"
        "R01,\"Calls sound clear, but the battery lasts only two hours.\",4,2026-12-01\n"
    ).encode("utf-8")
    _, s2 = confirm_csv_import(db, listing_oid, rating_only_csv)
    assert s2 is not None
    assert s2.updated_metadata_count == 1
    assert s2.updated_text_count == 0
    assert s2.reanalysis_required_count == 0
    assert s2.recalculate_metrics is True

    after_rating = db[COLLECTION_REVIEWS].find_one({"listingId": listing_oid, "externalReviewId": "R01"})
    assert after_rating is not None
    assert after_rating["rating"] == 4
    assert after_rating["analysisStatus"] == "completed"
    assert after_rating["modelVersion"] == "llama-3.3-70b-versatile"

    # Change review text -> contentHash changes -> reset analysisStatus to pending
    edited_text_csv = (
        "review_id,review_text,rating,review_date\n"
        "R01,\"Calls sound clear, and battery improved after firmware update.\",4,2026-12-01\n"
    ).encode("utf-8")
    _, s3 = confirm_csv_import(db, listing_oid, edited_text_csv)
    assert s3 is not None
    assert s3.updated_text_count == 1
    assert s3.reanalysis_required_count == 1

    after_text = db[COLLECTION_REVIEWS].find_one({"listingId": listing_oid, "externalReviewId": "R01"})
    assert after_text is not None
    assert after_text["analysisStatus"] == "pending"
    assert after_text["labels"] is None
    assert after_text["modelVersion"] is None
    assert after_text["contentHash"] == compute_content_hash(
        "Calls sound clear, and battery improved after firmware update."
    )


def test_reviews_without_stable_id_are_never_collapsed_and_are_flagged():
    db = InMemoryDatabase()
    ensure_indexes(db)
    _, listing_oid = create_product_with_listing(
        db,
        name="RaayLens Buds",
        model="RL-100",
        variant="Black",
        store="flipkart",
    )

    buyer_one = normalize_review_record(
        {"review_id": None, "review_text": "Good product.", "rating": 5, "review_date": "2026-12-01"},
        source="scraper",
        require_external_id=False,
    )
    buyer_two = normalize_review_record(
        {"review_id": "", "review_text": "Good product.", "rating": 4, "review_date": "2026-12-02"},
        source="scraper",
        require_external_id=False,
    )

    summary = save_normalized_reviews(db, listing_oid, [buyer_one, buyer_two])
    assert summary.inserted_count == 2
    assert summary.uncertain_count == 2
    assert summary.total_reviews_in_listing == 2
    assert db[COLLECTION_REVIEWS].count_documents({"listingId": listing_oid}) == 2

    docs = [d for d in db[COLLECTION_REVIEWS].docs if d["listingId"] == listing_oid]
    assert all(d["externalReviewId"] is None for d in docs)
    assert all(d["uncertainMatch"] is True for d in docs)
    assert docs[0]["uncertaintyReason"] == "missing_stable_review_id"
    assert docs[1]["uncertaintyReason"] == "missing_stable_id_and_matching_text"


def test_object_id_and_serialization_helpers():
    oid = ObjectId()
    hex_id = to_id_str(oid)
    assert hex_id == str(oid)
    assert to_object_id(hex_id, "listingId") == oid

    with pytest.raises(ValueError):
        to_object_id("invalid-id", "listingId")

    serialized = serialize_doc({"_id": oid, "createdAt": datetime(2026, 12, 1, tzinfo=timezone.utc)})
    assert serialized == {"_id": str(oid), "createdAt": "2026-12-01T00:00:00+00:00"}
