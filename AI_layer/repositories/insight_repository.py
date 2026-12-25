from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from bson import ObjectId
from pymongo.database import Database

from database import COLLECTION_INSIGHTS, COLLECTION_REVIEWS, to_object_id


def publish_insights_for_job(
    db: Database,
    *,
    product_id: str | ObjectId,
    listing_id: str | ObjectId | None,
    job_id: str | ObjectId,
) -> ObjectId:
    """
    Aggregate saved review labels in MongoDB into an `insights` document.
    Counts distinct reviews per feature so one review mentioning a feature twice counts once.
    """
    product_oid = to_object_id(product_id, "productId")
    listing_oid = to_object_id(listing_id, "listingId") if listing_id is not None else None
    job_oid = to_object_id(job_id, "jobId")

    query: dict[str, Any] = {"productId": product_oid}
    if listing_oid is not None:
        query["listingId"] = listing_oid

    all_reviews = list(db[COLLECTION_REVIEWS].find(query))
    analyzed_reviews = [r for r in all_reviews if r.get("analysisStatus") == "completed"]
    analyzed_ids = [r["_id"] for r in analyzed_reviews]

    feature_buckets: dict[str, dict[str, Any]] = {}
    supporting_union: list[ObjectId] = []
    supporting_seen: set[ObjectId] = set()

    for rev in analyzed_reviews:
        rev_oid: ObjectId = rev["_id"]
        labels = rev.get("labels") or {}
        features = labels.get("features") or []

        seen_feature_sentiment: set[tuple[str, str]] = set()
        for feat in features:
            fname = str(feat.get("name") or "other").strip()
            sentiment = str(feat.get("sentiment") or "neutral").strip()
            key = (fname, sentiment)
            if key in seen_feature_sentiment:
                continue
            seen_feature_sentiment.add(key)

            bucket = feature_buckets.setdefault(
                fname,
                {
                    "feature": fname,
                    "complaintCount": 0,
                    "praiseCount": 0,
                    "neutralCount": 0,
                    "supportingReviewIds": [],
                    "_seen_ids": set(),
                },
            )
            if sentiment == "negative":
                bucket["complaintCount"] += 1
            elif sentiment == "positive":
                bucket["praiseCount"] += 1
            else:
                bucket["neutralCount"] += 1

            if rev_oid not in bucket["_seen_ids"]:
                bucket["_seen_ids"].add(rev_oid)
                bucket["supportingReviewIds"].append(rev_oid)

            if sentiment == "negative" and rev_oid not in supporting_seen:
                supporting_seen.add(rev_oid)
                supporting_union.append(rev_oid)

    feature_counts = [
        {
            "feature": b["feature"],
            "complaintCount": b["complaintCount"],
            "praiseCount": b["praiseCount"],
            "neutralCount": b["neutralCount"],
            "supportingReviewIds": b["supportingReviewIds"],
        }
        for b in sorted(
            feature_buckets.values(),
            key=lambda item: (-item["complaintCount"], item["feature"]),
        )
    ]

    valid_ratings = [
        float(r["rating"])
        for r in all_reviews
        if isinstance(r.get("rating"), (int, float))
    ]
    avg_rating = round(sum(valid_ratings) / len(valid_ratings), 2) if valid_ratings else None

    now = datetime.now(timezone.utc)
    insight_doc = {
        "productId": product_oid,
        "listingId": listing_oid,
        "jobId": job_oid,
        "analyzedReviewIds": analyzed_ids,
        "featureCounts": feature_counts,
        "supportingIds": supporting_union,
        "summaryMetrics": {
            "totalSaved": len(all_reviews),
            "totalAnalyzed": len(analyzed_reviews),
            "averageRating": avg_rating,
            "ratingCount": len(valid_ratings),
        },
        "completedAt": now,
        "createdAt": now,
        "updatedAt": now,
    }
    res = db[COLLECTION_INSIGHTS].insert_one(insight_doc)
    return res.inserted_id
