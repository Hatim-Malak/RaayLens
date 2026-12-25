from __future__ import annotations

from pymongo import ASCENDING, DESCENDING
from pymongo.database import Database

from .connection import (
    COLLECTION_INSIGHTS,
    COLLECTION_JOBS,
    COLLECTION_PRODUCTS,
    COLLECTION_REVIEWS,
)


def ensure_indexes(db: Database) -> None:
    """Create MongoDB indexes matching Backend Mongoose models."""
    db[COLLECTION_PRODUCTS].create_index(
        [("listings._id", ASCENDING)],
        name="idx_product_listing_id",
    )
    db[COLLECTION_PRODUCTS].create_index(
        [("name", ASCENDING), ("model", ASCENDING), ("variant", ASCENDING)],
        name="idx_product_identity",
    )

    db[COLLECTION_REVIEWS].create_index(
        [("listingId", ASCENDING), ("externalReviewId", ASCENDING)],
        unique=True,
        partialFilterExpression={"externalReviewId": {"$type": "string"}},
        name="uniq_listing_external_review_id",
    )
    db[COLLECTION_REVIEWS].create_index(
        [("listingId", ASCENDING), ("analysisStatus", ASCENDING)],
        name="idx_listing_analysis_status",
    )
    db[COLLECTION_REVIEWS].create_index(
        [("listingId", ASCENDING), ("contentHash", ASCENDING)],
        name="idx_listing_content_hash",
    )

    db[COLLECTION_JOBS].create_index(
        [("listingId", ASCENDING), ("status", ASCENDING)],
        name="idx_job_listing_status",
    )

    db[COLLECTION_INSIGHTS].create_index(
        [("productId", ASCENDING), ("completedAt", DESCENDING)],
        name="idx_insight_product_completed",
    )
