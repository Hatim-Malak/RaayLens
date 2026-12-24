from __future__ import annotations

import csv
import io
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from typing import Any

from bson import ObjectId
from pymongo.database import Database

from db import COLLECTION_PRODUCTS, COLLECTION_REVIEWS, to_object_id
from .normalizer import (
    NormalizedReview,
    ReviewValidationError,
    normalize_review_record,
)

REQUIRED_COLUMNS = {"review_id", "review_text"}
SUPPORTED_COLUMNS = {"review_id", "review_text", "rating", "review_date"}


@dataclass(frozen=True)
class RowError:
    row_number: int
    line_number: int
    field: str
    message: str
    raw: dict[str, Any]


@dataclass(frozen=True)
class CsvPreviewResult:
    total_rows: int
    valid_count: int
    error_count: int
    valid_rows: list[NormalizedReview]
    errors: list[RowError]
    header_errors: list[str]

    def to_dict(self) -> dict[str, Any]:
        return {
            "totalRows": self.total_rows,
            "validCount": self.valid_count,
            "errorCount": self.error_count,
            "headerErrors": list(self.header_errors),
            "errors": [
                {
                    "rowNumber": e.row_number,
                    "lineNumber": e.line_number,
                    "field": e.field,
                    "message": e.message,
                    "raw": e.raw,
                }
                for e in self.errors
            ],
            "validRows": [
                {
                    "externalReviewId": r.external_review_id,
                    "text": r.text,
                    "rating": r.rating,
                    "reviewDate": r.review_date.strftime("%Y-%m-%d") if r.review_date else None,
                    "contentHash": r.content_hash,
                    "source": r.source,
                    "isTestData": r.is_test_data,
                }
                for r in self.valid_rows
            ],
        }


@dataclass(frozen=True)
class ImportSummary:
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


def preview_csv_bytes(content: bytes, *, is_test_data: bool = False) -> CsvPreviewResult:
    """
    Parse and validate CSV bytes without writing to MongoDB.
    Reports validation errors by row number so valid rows are saved only after confirmation.
    """
    try:
        decoded = content.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        return CsvPreviewResult(
            total_rows=0,
            valid_count=0,
            error_count=1,
            valid_rows=[],
            errors=[],
            header_errors=[f"CSV must be UTF-8 encoded: {exc}"],
        )

    if not decoded.strip():
        return CsvPreviewResult(
            total_rows=0,
            valid_count=0,
            error_count=0,
            valid_rows=[],
            errors=[],
            header_errors=["CSV file is empty."],
        )

    reader = csv.DictReader(io.StringIO(decoded, newline=""))
    if not reader.fieldnames:
        return CsvPreviewResult(
            total_rows=0,
            valid_count=0,
            error_count=0,
            valid_rows=[],
            errors=[],
            header_errors=["CSV header row is missing."],
        )

    normalized_headers = [h.strip().lower() for h in reader.fieldnames]
    header_map = dict(zip(reader.fieldnames, normalized_headers))
    missing_cols = sorted(REQUIRED_COLUMNS - set(normalized_headers))
    if missing_cols:
        return CsvPreviewResult(
            total_rows=0,
            valid_count=0,
            error_count=0,
            valid_rows=[],
            errors=[],
            header_errors=[f"Missing required CSV column(s): {', '.join(missing_cols)}"],
        )

    valid_rows: list[NormalizedReview] = []
    errors: list[RowError] = []
    seen_ids: dict[str, int] = {}
    total_rows = 0

    for row_number, raw_row in enumerate(reader, start=1):
        line_number = row_number + 1
        total_rows += 1

        if None in raw_row:
            errors.append(
                RowError(
                    row_number=row_number,
                    line_number=line_number,
                    field="csv",
                    message="Row has extra columns beyond the CSV header.",
                    raw={str(k): v for k, v in raw_row.items()},
                )
            )
            continue

        mapped_row = {
            header_map[k]: v for k, v in raw_row.items() if k in header_map and header_map[k] in SUPPORTED_COLUMNS
        }

        try:
            normalized = normalize_review_record(
                mapped_row,
                source="csv",
                require_external_id=True,
                is_test_data=is_test_data,
            )
        except ReviewValidationError as exc:
            errors.append(
                RowError(
                    row_number=row_number,
                    line_number=line_number,
                    field=exc.field,
                    message=exc.message,
                    raw=mapped_row,
                )
            )
            continue

        assert normalized.external_review_id is not None
        if normalized.external_review_id in seen_ids:
            first_row = seen_ids[normalized.external_review_id]
            errors.append(
                RowError(
                    row_number=row_number,
                    line_number=line_number,
                    field="review_id",
                    message=(
                        f"Duplicate review_id '{normalized.external_review_id}' in CSV "
                        f"(already seen at row {first_row})."
                    ),
                    raw=mapped_row,
                )
            )
            continue

        seen_ids[normalized.external_review_id] = row_number
        valid_rows.append(normalized)

    return CsvPreviewResult(
        total_rows=total_rows,
        valid_count=len(valid_rows),
        error_count=len(errors),
        valid_rows=valid_rows,
        errors=errors,
        header_errors=[],
    )


def save_normalized_reviews(
    db: Database,
    listing_id: str | ObjectId,
    reviews: list[NormalizedReview],
    *,
    product_id: str | ObjectId | None = None,
    is_test_data: bool = False,
) -> ImportSummary:
    """
    Shared persistence path for both CSV imports and web scrapers.
    - Upserts by (listingId, externalReviewId) when a stable ID exists.
    - Compares contentHash to trigger re-analysis only when text changes.
    - Recalculates metrics without re-running AI when only rating/date changes.
    - Never collapses distinct buyers without stable IDs; flags them as uncertainMatch=True.
    """
    listing_oid = to_object_id(listing_id, "listingId")
    products_col = db[COLLECTION_PRODUCTS]
    reviews_col = db[COLLECTION_REVIEWS]

    product_doc = products_col.find_one({"listings._id": listing_oid})
    if product_doc is None:
        raise LookupError(f"Listing {listing_oid} was not found in products collection.")

    resolved_product_oid = product_doc["_id"]
    if product_id is not None:
        provided_product_oid = to_object_id(product_id, "productId")
        if provided_product_oid != resolved_product_oid:
            raise ValueError(
                f"Listing {listing_oid} belongs to product {resolved_product_oid}, not {provided_product_oid}."
            )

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

    target_listing = next(
        (lst for lst in product_doc.get("listings", []) if lst.get("_id") == listing_oid),
        None,
    )
    listing_updates: dict[str, Any] = {
        "listings.$.lastCollectedAt": now,
        "listings.$.lastSampleSize": total_reviews,
        "listings.$.updatedAt": now,
        "updatedAt": now,
    }
    if target_listing and target_listing.get("accessStatus") == "pending" and (reviews or total_reviews > 0):
        listing_updates["listings.$.accessStatus"] = "test_data" if is_test_data else "accessible"

    products_col.update_one({"listings._id": listing_oid}, {"$set": listing_updates})

    return ImportSummary(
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


def confirm_csv_import(
    db: Database,
    listing_id: str | ObjectId,
    content: bytes,
    *,
    product_id: str | ObjectId | None = None,
    is_test_data: bool = False,
) -> tuple[CsvPreviewResult, ImportSummary | None]:
    """
    Re-validate CSV bytes and save only valid rows after user confirmation.
    """
    preview = preview_csv_bytes(content, is_test_data=is_test_data)
    if preview.header_errors or not preview.valid_rows:
        return preview, None

    summary = save_normalized_reviews(
        db,
        listing_id,
        preview.valid_rows,
        product_id=product_id,
        is_test_data=is_test_data,
    )
    return preview, summary
