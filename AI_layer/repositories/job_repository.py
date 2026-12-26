from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from bson import ObjectId
from pymongo.database import Database

from database import COLLECTION_JOBS, to_object_id


def create_job(
    db: Database,
    listing_id: str | ObjectId,
    *,
    product_id: str | ObjectId | None = None,
    total_target: int = 0,
    stage: str = "queued",
    status: str = "active",
) -> ObjectId:
    """Create a job document in MongoDB matching Backend Job schema."""
    listing_oid = to_object_id(listing_id, "listingId")
    product_oid = to_object_id(product_id, "productId") if product_id is not None else None
    now = datetime.now(timezone.utc)

    job_doc = {
        "listingId": listing_oid,
        "productId": product_oid,
        "stage": stage,
        "status": status,
        "progress": {
            "savedCount": total_target,
            "analyzedCount": 0,
            "pendingCount": total_target,
            "flaggedCount": 0,
            "totalTarget": total_target,
            "pagesVisited": 0,
            "maxPages": 0,
            "scrapedCount": 0,
            "percentComplete": 5,
            "estimatedRemainingSeconds": None,
        },
        "completedBatchIds": [],
        "startedAt": now,
        "completedAt": None,
        "retryAfter": None,
        "failureReason": None,
        "createdAt": now,
        "updatedAt": now,
    }
    res = db[COLLECTION_JOBS].insert_one(job_doc)
    return res.inserted_id


def get_job(db: Database, job_id: str | ObjectId) -> dict[str, Any]:
    job_oid = to_object_id(job_id, "jobId")
    doc = db[COLLECTION_JOBS].find_one({"_id": job_oid})
    if doc is None:
        raise LookupError(f"Job {job_oid} not found.")
    return doc


def update_job_state(
    db: Database,
    job_id: str | ObjectId,
    *,
    stage: str,
    status: str,
    progress: dict[str, Any] | None = None,
    completed_batch_ids: list[str] | None = None,
    retry_after: datetime | None = None,
    failure_reason: str | None = None,
    completed_at: datetime | None = None,
) -> None:
    job_oid = to_object_id(job_id, "jobId")
    now = datetime.now(timezone.utc)

    updates: dict[str, Any] = {
        "stage": stage,
        "status": status,
        "retryAfter": retry_after,
        "failureReason": failure_reason,
        "updatedAt": now,
    }
    if progress is not None:
        existing_job = db[COLLECTION_JOBS].find_one({"_id": job_oid})
        existing_progress = (existing_job or {}).get("progress") or {}
        merged_progress = {**existing_progress, **progress}
        updates["progress"] = merged_progress
    if completed_batch_ids is not None:
        updates["completedBatchIds"] = completed_batch_ids
    if completed_at is not None:
        updates["completedAt"] = completed_at

    db[COLLECTION_JOBS].update_one({"_id": job_oid}, {"$set": updates})


def mark_abandoned_jobs_interrupted(
    db: Database,
    *,
    listing_id: str | ObjectId | None = None,
    reason: str = "Background worker restarted before completion.",
) -> int:
    """
    Mark active jobs left behind after a process restart as interrupted
    so they can be manually resumed from MongoDB without re-running completed batches.
    """
    query: dict[str, Any] = {"status": "active"}
    if listing_id is not None:
        query["listingId"] = to_object_id(listing_id, "listingId")

    active_jobs = list(db[COLLECTION_JOBS].find(query))
    now = datetime.now(timezone.utc)
    count = 0
    for job in active_jobs:
        db[COLLECTION_JOBS].update_one(
            {"_id": job["_id"]},
            {
                "$set": {
                    "stage": "interrupted",
                    "status": "interrupted",
                    "failureReason": reason,
                    "updatedAt": now,
                }
            },
        )
        count += 1
    return count
