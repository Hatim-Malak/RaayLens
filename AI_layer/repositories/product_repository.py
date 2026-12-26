from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from bson import ObjectId
from pymongo.database import Database

from database import COLLECTION_PRODUCTS, to_object_id

_UNSET = object()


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
    """Create a product document containing one embedded store listing."""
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


def find_listing_with_product(
    db: Database,
    listing_id: str | ObjectId,
) -> tuple[dict[str, Any], dict[str, Any]]:
    """Fetch the parent product and embedded listing subdocument by listing ID."""
    listing_oid = to_object_id(listing_id, "listingId")
    product_doc = db[COLLECTION_PRODUCTS].find_one({"listings._id": listing_oid})
    if product_doc is None:
        raise LookupError(f"Listing {listing_oid} was not found in products collection.")

    listing_doc = next(
        (lst for lst in product_doc.get("listings", []) if lst.get("_id") == listing_oid),
        None,
    )
    if listing_doc is None:
        raise LookupError(f"Listing {listing_oid} was not found in product {product_doc['_id']}.")
    return product_doc, listing_doc


def update_listing_collection_status(
    db: Database,
    listing_id: str | ObjectId,
    *,
    access_status: str,
    sample_size: int | None = None,
    collected_at: datetime | None = None,
    has_more_reviews: bool | None = None,
    next_page_url: Any = _UNSET,
) -> None:
    """
    Update a listing's accessStatus and metadata.
    When sample_size is None (e.g. parse error), preserve previous lastSampleSize and lastCollectedAt.
    """
    listing_oid = to_object_id(listing_id, "listingId")
    now = datetime.now(timezone.utc)
    updates: dict[str, Any] = {
        "listings.$.accessStatus": access_status,
        "listings.$.updatedAt": now,
        "updatedAt": now,
    }
    if sample_size is not None:
        updates["listings.$.lastSampleSize"] = sample_size
        updates["listings.$.lastCollectedAt"] = collected_at or now
    if has_more_reviews is not None:
        updates["listings.$.hasMoreReviews"] = has_more_reviews
    if next_page_url is not _UNSET:
        updates["listings.$.nextPageUrl"] = next_page_url

    db[COLLECTION_PRODUCTS].update_one({"listings._id": listing_oid}, {"$set": updates})


def maybe_update_product_title_from_scrape(
    db: Database,
    product_doc: dict[str, Any],
    scraped_title: str | None,
) -> None:
    """Replace auto-generated URL fallback titles with the real title scraped from the page."""
    if not scraped_title:
        return
    current_name = str(product_doc.get("name") or "").strip()
    if current_name.startswith(("Amazon Product", "Flipkart Product", "Meesho Product", "Myntra Product")):
        db[COLLECTION_PRODUCTS].update_one(
            {"_id": product_doc["_id"]},
            {"$set": {"name": scraped_title.strip(), "updatedAt": datetime.now(timezone.utc)}},
        )
