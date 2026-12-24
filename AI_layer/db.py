from __future__ import annotations

import os
from datetime import datetime, timezone
from typing import Any

from bson import ObjectId
from dotenv import load_dotenv
from pymongo import ASCENDING, DESCENDING, MongoClient
from pymongo.database import Database

load_dotenv()

COLLECTION_PRODUCTS = "products"
COLLECTION_REVIEWS = "reviews"
COLLECTION_JOBS = "jobs"
COLLECTION_INSIGHTS = "insights"

DEFAULT_MONGO_URI = "mongodb://127.0.0.1:27017/raaylens"


def to_object_id(value: str | ObjectId, field_name: str = "id") -> ObjectId:
    """Convert a string ID or ObjectId into a BSON ObjectId."""
    if isinstance(value, ObjectId):
        return value
    if not isinstance(value, str) or not ObjectId.is_valid(value):
        raise ValueError(f"Invalid ObjectId for {field_name}: {value!r}")
    oid = ObjectId(value)
    if str(oid) != value:
        raise ValueError(f"Invalid ObjectId for {field_name}: {value!r}")
    return oid


def to_id_str(value: ObjectId | str | None) -> str | None:
    """Convert a BSON ObjectId to string for HTTP/JSON responses."""
    if value is None:
        return None
    return str(value)


def serialize_doc(value: Any) -> Any:
    """Recursively convert MongoDB BSON types (ObjectId, datetime) into JSON-safe values."""
    if isinstance(value, ObjectId):
        return str(value)
    if isinstance(value, datetime):
        dt = value if value.tzinfo is not None else value.replace(tzinfo=timezone.utc)
        return dt.isoformat()
    if isinstance(value, list):
        return [serialize_doc(item) for item in value]
    if isinstance(value, dict):
        return {k: serialize_doc(v) for k, v in value.items()}
    return value


def get_mongo_uri(mongo_uri: str | None = None) -> str:
    return mongo_uri or os.getenv("MONGO_URI") or DEFAULT_MONGO_URI


def get_mongo_client(mongo_uri: str | None = None) -> MongoClient:
    return MongoClient(get_mongo_uri(mongo_uri))


def get_database(mongo_uri: str | None = None, client: MongoClient | None = None) -> Database:
    mongo_client = client or get_mongo_client(mongo_uri)
    db = mongo_client.get_default_database(default="raaylens")
    return db


def ensure_indexes(db: Database) -> None:
    """Ensure PyMongo indexes match Mongoose schemas across all collections."""
    products = db[COLLECTION_PRODUCTS]
    reviews = db[COLLECTION_REVIEWS]
    jobs = db[COLLECTION_JOBS]
    insights = db[COLLECTION_INSIGHTS]

    products.create_index([("listings._id", ASCENDING)], name="idx_product_listing_id")
    products.create_index(
        [("name", ASCENDING), ("model", ASCENDING), ("variant", ASCENDING)],
        name="idx_product_identity",
    )

    reviews.create_index(
        [("listingId", ASCENDING), ("externalReviewId", ASCENDING)],
        unique=True,
        partialFilterExpression={"externalReviewId": {"$type": "string"}},
        name="uniq_listing_external_review_id",
    )
    reviews.create_index(
        [("listingId", ASCENDING), ("analysisStatus", ASCENDING)],
        name="idx_listing_analysis_status",
    )
    reviews.create_index(
        [("listingId", ASCENDING), ("contentHash", ASCENDING)],
        name="idx_listing_content_hash",
    )

    jobs.create_index(
        [("listingId", ASCENDING), ("status", ASCENDING)],
        name="idx_job_listing_status",
    )

    insights.create_index(
        [("productId", ASCENDING), ("completedAt", DESCENDING)],
        name="idx_insight_product_completed",
    )


def create_product_with_listing(
    db: Database,
    *,
    name: str,
    model: str,
    variant: str,
    store: str,
    url: str | None = None,
    external_listing_id: str | None = None,
    access_status: str = "pending",
) -> tuple[ObjectId, ObjectId]:
    """Create a product with one embedded listing using BSON types matching Mongoose."""
    now = datetime.now(timezone.utc)
    listing_oid = ObjectId()
    product_doc = {
        "name": name.strip(),
        "model": model.strip(),
        "variant": variant.strip(),
        "listings": [
            {
                "_id": listing_oid,
                "store": store.strip().lower(),
                "url": url.strip() if isinstance(url, str) and url.strip() else None,
                "externalListingId": (
                    external_listing_id.strip()
                    if isinstance(external_listing_id, str) and external_listing_id.strip()
                    else None
                ),
                "accessStatus": access_status,
                "lastCollectedAt": None,
                "lastSampleSize": 0,
                "createdAt": now,
                "updatedAt": now,
            }
        ],
        "createdAt": now,
        "updatedAt": now,
    }
    res = db[COLLECTION_PRODUCTS].insert_one(product_doc)
    return res.inserted_id, listing_oid
