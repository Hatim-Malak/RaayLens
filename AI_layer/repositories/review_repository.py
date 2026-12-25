from __future__ import annotations

from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from typing import Any

from bson import ObjectId
from pymongo.database import Database

from database import COLLECTION_REVIEWS, to_object_id
from normalizers import NormalizedReview
from .product_repository import find_listing_with_product, update_listing_collection_status


@dataclass(frozen=True)
class SaveReviewsSummary:
    listing_id: str
    product_id: str
    inserted_count: int
    updated_text_count: int
    updated_metadata_count: int
    unchanged_count: int
    uncertain_count: int
    reanalysis_required_count: int
    recalculate_metrics: bool
    total_reviews_in_listing: int

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def _dates_equal(existing_dt: datetime | None, incoming_dt: datetime | None) -> bool:
    if existing_dt is None and incoming_dt is None:
        return True
    if existing_dt is None or incoming_dt is None:
        return False
    a = existing_dt if existing_dt.tzinfo is not None else existing_dt.replace(tzinfo=timezone.utc)
    b = incoming_dt if incoming_dt.tzinfo is not None else incoming_dt.replace(tzinfo=timezone.utc)
    return a.date() == b.date()


def save_normalized_reviews(
    db: Database,
    listing_id: str | ObjectId,
    reviews: list[NormalizedReview],
    *,
    product_id: str | ObjectId | None = None,
    is_test_data: bool = False,
    access_status_on_success: str = "accessible",
) -> SaveReviewsSummary:
    """
    Persist normalized scraped reviews into MongoDB without duplicates:
    - Upserts by (listingId, externalReviewId) when a stable ID is present.
    - Compares contentHash so AI re-runs only for new or edited review text.
    - Preserves AI labels when only rating or date changes.
    - Never collapses reviews lacking a stable ID; flags them with uncertainMatch=True.
    """
    listing_oid = to_object_id(listing_id, "listingId")
    product_doc, _ = find_listing_with_product(db, listing_oid)

    resolved_product_oid = product_doc["_id"]
    if product_id is not None:
        provided_product_oid = to_object_id(product_id, "productId")
        if provided_product_oid != resolved_product_oid:
            raise ValueError(
                f"Listing {listing_oid} belongs to product {resolved_product_oid}, not {provided_product_oid}."
            )

    reviews_col = db[COLLECTION_REVIEWS]
    now = datetime.now(timezone.utc)

    inserted_count = 0
    updated_text_count = 0
    updated_metadata_count = 0
    unchanged_count = 0
    uncertain_count = 0
    reanalysis_required_count = 0
    recalculate_metrics = False

    for rev in reviews:
        if rev.external_review_id is not None:
            existing = reviews_col.find_one(
                {"listingId": listing_oid, "externalReviewId": rev.external_review_id}
            )
            if existing is None:
                reviews_col.insert_one(
                    {
                        "listingId": listing_oid,
                        "productId": resolved_product_oid,
                        "externalReviewId": rev.external_review_id,
                        "text": rev.text,
                        "rating": rev.rating,
                        "reviewDate": rev.review_date,
                        "contentHash": rev.content_hash,
                        "source": rev.source,
                        "isTestData": rev.is_test_data or is_test_data,
                        "uncertainMatch": False,
                        "uncertaintyReason": None,
                        "analysisStatus": "pending",
                        "labels": None,
                        "modelVersion": None,
                        "createdAt": now,
                        "updatedAt": now,
                    }
                )
                inserted_count += 1
                reanalysis_required_count += 1
                recalculate_metrics = True
            elif existing.get("contentHash") != rev.content_hash:
                reviews_col.update_one(
                    {"_id": existing["_id"]},
                    {
                        "$set": {
                            "productId": resolved_product_oid,
                            "text": rev.text,
                            "rating": rev.rating,
                            "reviewDate": rev.review_date,
                            "contentHash": rev.content_hash,
                            "source": rev.source,
                            "isTestData": rev.is_test_data or is_test_data,
                            "analysisStatus": "pending",
                            "labels": None,
                            "modelVersion": None,
                            "updatedAt": now,
                        }
                    },
                )
                updated_text_count += 1
                reanalysis_required_count += 1
                recalculate_metrics = True
            else:
                rating_changed = existing.get("rating") != rev.rating
                date_changed = not _dates_equal(existing.get("reviewDate"), rev.review_date)
                if rating_changed or date_changed:
                    reviews_col.update_one(
                        {"_id": existing["_id"]},
                        {
                            "$set": {
                                "rating": rev.rating,
                                "reviewDate": rev.review_date,
                                "source": rev.source,
                                "isTestData": rev.is_test_data or is_test_data,
                                "updatedAt": now,
                            }
                        },
                    )
                    updated_metadata_count += 1
                    if rating_changed:
                        recalculate_metrics = True
                else:
                    unchanged_count += 1
        else:
            existing_same_text = reviews_col.find_one(
                {"listingId": listing_oid, "contentHash": rev.content_hash}
            )
            reason = (
                "missing_stable_id_and_matching_text"
                if existing_same_text is not None
                else "missing_stable_review_id"
            )
            reviews_col.insert_one(
                {
                    "listingId": listing_oid,
                    "productId": resolved_product_oid,
                    "externalReviewId": None,
                    "text": rev.text,
                    "rating": rev.rating,
                    "reviewDate": rev.review_date,
                    "contentHash": rev.content_hash,
                    "source": rev.source,
                    "isTestData": rev.is_test_data or is_test_data,
                    "uncertainMatch": True,
                    "uncertaintyReason": reason,
                    "analysisStatus": "pending",
                    "labels": None,
                    "modelVersion": None,
                    "createdAt": now,
                    "updatedAt": now,
                }
            )
            inserted_count += 1
            uncertain_count += 1
            reanalysis_required_count += 1
            recalculate_metrics = True

    total_reviews = reviews_col.count_documents({"listingId": listing_oid})
    update_listing_collection_status(
        db,
        listing_oid,
        access_status="test_data" if is_test_data else access_status_on_success,
        sample_size=total_reviews,
        collected_at=now,
    )

    return SaveReviewsSummary(
        listing_id=str(listing_oid),
        product_id=str(resolved_product_oid),
        inserted_count=inserted_count,
        updated_text_count=updated_text_count,
        updated_metadata_count=updated_metadata_count,
        unchanged_count=unchanged_count,
        uncertain_count=uncertain_count,
        reanalysis_required_count=reanalysis_required_count,
        recalculate_metrics=recalculate_metrics,
        total_reviews_in_listing=total_reviews,
    )


def find_pending_reviews_for_listing(
    db: Database,
    listing_id: str | ObjectId,
) -> list[dict[str, Any]]:
    """Load only reviews that still have analysisStatus='pending'."""
    listing_oid = to_object_id(listing_id, "listingId")
    return list(
        db[COLLECTION_REVIEWS].find(
            {"listingId": listing_oid, "analysisStatus": "pending"}
        )
    )


def save_batch_analysis_results(
    db: Database,
    *,
    succeeded_labels_by_id: dict[str, dict[str, Any]],
    flagged_reasons_by_id: dict[str, str],
    model_version: str,
) -> None:
    """Persist validated AI labels or flag unresolved review records immediately after a batch."""
    reviews_col = db[COLLECTION_REVIEWS]
    now = datetime.now(timezone.utc)

    for review_id_str, labels in succeeded_labels_by_id.items():
        review_oid = to_object_id(review_id_str, "reviewId")
        reviews_col.update_one(
            {"_id": review_oid},
            {
                "$set": {
                    "analysisStatus": "completed",
                    "labels": labels,
                    "modelVersion": model_version,
                    "updatedAt": now,
                }
            },
        )

    for review_id_str in flagged_reasons_by_id:
        review_oid = to_object_id(review_id_str, "reviewId")
        reviews_col.update_one(
            {"_id": review_oid},
            {
                "$set": {
                    "analysisStatus": "flagged",
                    "labels": None,
                    "modelVersion": model_version,
                    "updatedAt": now,
                }
            },
        )


def count_listing_review_statuses(
    db: Database,
    listing_id: str | ObjectId,
) -> dict[str, int]:
    """Return live progress counts (saved, analyzed, pending, flagged) for a listing."""
    listing_oid = to_object_id(listing_id, "listingId")
    reviews_col = db[COLLECTION_REVIEWS]
    all_docs = list(reviews_col.find({"listingId": listing_oid}))

    analyzed = sum(1 for d in all_docs if d.get("analysisStatus") == "completed")
    pending = sum(1 for d in all_docs if d.get("analysisStatus") == "pending")
    flagged = sum(1 for d in all_docs if d.get("analysisStatus") == "flagged")

    return {
        "savedCount": len(all_docs),
        "analyzedCount": analyzed,
        "pendingCount": pending,
        "flaggedCount": flagged,
        "totalTarget": len(all_docs),
    }
