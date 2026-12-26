from __future__ import annotations

from ai import (
    BatchAnalysisResponse,
    FeatureLabel,
    GroqRateLimitError,
    ReviewAnalysisItem,
    resume_analysis_job,
    run_analysis_workflow,
)
from database import COLLECTION_INSIGHTS, COLLECTION_REVIEWS
from normalizers import normalize_review_record
from repositories import (
    create_product_with_listing,
    get_job,
    mark_abandoned_jobs_interrupted,
    save_normalized_reviews,
)


class DeterministicFakeGroqClient:
    model_name = "llama-3.3-70b-versatile"

    def __init__(self, *, fail_on_call_number: int | None = None):
        self.calls: list[list[str]] = []
        self.fail_on_call_number = fail_on_call_number

    def analyze_batch(self, batch_items: list[dict[str, str]]) -> BatchAnalysisResponse:
        self.calls.append([item["id"] for item in batch_items])
        if self.fail_on_call_number is not None and len(self.calls) == self.fail_on_call_number:
            raise GroqRateLimitError(
                "Rate limit reached, try again in 45s",
                retry_after_seconds=45,
                is_daily_quota=False,
            )

        results = []
        for item in batch_items:
            text = item["text"]
            lower = text.lower()
            features = []
            if "clear" in lower:
                features.append(FeatureLabel(name="call quality", sentiment="positive", excerpt="Calls sound clear"))
            if "battery" in lower:
                snippet = "battery drains fast" if "drains fast" in lower else "battery"
                features.append(FeatureLabel(name="battery life", sentiment="negative", excerpt=snippet))
            if "आवाज़" in text:
                features.append(FeatureLabel(name="sound", sentiment="positive", excerpt="आवाज़ बहुत अच्छी है।"))

            if any(f.sentiment == "positive" for f in features) and any(f.sentiment == "negative" for f in features):
                overall = "mixed"
            elif any(f.sentiment == "negative" for f in features):
                overall = "negative"
            elif any(f.sentiment == "positive" for f in features):
                overall = "positive"
            else:
                overall = "neutral"

            results.append(
                ReviewAnalysisItem(
                    review_id=item["id"],
                    overall_sentiment=overall,
                    features=features,
                    feature_requests=[],
                )
            )
        return BatchAnalysisResponse(results=results)


def _seed_reviews(db, count: int):
    product_oid, listing_oid = create_product_with_listing(
        db,
        name="RaayLens Buds",
        model="RL-100",
        variant="Matte Black",
        store="amazon",
        url="https://www.amazon.in/dp/B000TEST",
    )
    records = [
        normalize_review_record(
            {
                "externalReviewId": f"R{i:02d}",
                "text": f"Review {i}: battery drains fast on daily use.",
                "rating": 2,
                "reviewDate": "2026-12-01",
            }
        )
        for i in range(1, count + 1)
    ]
    save_normalized_reviews(db, listing_oid, records)
    return product_oid, listing_oid


def test_15_reviews_interrupted_after_2_batches_resumes_only_remaining_5(in_memory_db):
    _, listing_oid = _seed_reviews(in_memory_db, 15)
    client = DeterministicFakeGroqClient()

    # Run and interrupt after 2 batches (10 reviews saved)
    first_run = run_analysis_workflow(
        in_memory_db,
        listing_oid,
        client=client,
        max_batch_size=5,
        interrupt_after_batches=2,
    )
    assert first_run.status == "interrupted"
    assert first_run.batches_completed_this_run == 2
    assert first_run.analyzed_count == 10
    assert first_run.pending_count == 5
    assert len(client.calls) == 2

    # Resume -> processes ONLY the 5 remaining pending reviews (1 batch)
    resumed = resume_analysis_job(
        in_memory_db,
        first_run.job_id,
        client=client,
        max_batch_size=5,
    )
    assert resumed.status == "completed"
    assert resumed.batches_completed_this_run == 1
    assert resumed.total_completed_batches == 3
    assert resumed.analyzed_count == 15
    assert resumed.pending_count == 0
    assert resumed.insight_id is not None
    assert len(client.calls) == 3
    assert len(client.calls[-1]) == 5


def test_rate_limit_pauses_job_and_preserves_completed_batches(in_memory_db):
    _, listing_oid = _seed_reviews(in_memory_db, 15)
    rate_limited_client = DeterministicFakeGroqClient(fail_on_call_number=2)

    paused_run = run_analysis_workflow(
        in_memory_db,
        listing_oid,
        client=rate_limited_client,
        max_batch_size=5,
    )
    assert paused_run.status == "paused"
    assert paused_run.analyzed_count == 5
    assert paused_run.pending_count == 10

    job_doc = get_job(in_memory_db, paused_run.job_id)
    assert job_doc["stage"] == "paused"
    assert job_doc["retryAfter"] is not None

    # Resume with healthy client -> processes only remaining 10 pending reviews (2 batches)
    healthy_client = DeterministicFakeGroqClient()
    resumed = resume_analysis_job(
        in_memory_db,
        paused_run.job_id,
        client=healthy_client,
        max_batch_size=5,
    )
    assert resumed.status == "completed"
    assert resumed.batches_completed_this_run == 2
    assert resumed.analyzed_count == 15
    assert resumed.pending_count == 0


def test_five_sample_reviews_produce_expected_insights_and_abandoned_job_recovery(in_memory_db):
    product_oid, listing_oid = create_product_with_listing(
        in_memory_db,
        name="RaayLens Buds",
        model="RL-100",
        variant="Matte Black",
        store="amazon",
        url="https://www.amazon.in/dp/B000FIVE",
    )
    sample_inputs = [
        ("R01", "Calls sound clear, but the battery lasts only two hours.", 3, "2026-12-01"),
        ("R02", "Battery bahut jaldi khatam hoti hai.", 2, "2026-12-02"),
        ("R03", "आवाज़ बहुत अच्छी है।", 5, "2026-12-03"),
        ("R04", "The box contains two ear tips.", 3, "2026-12-04"),
        ("R05", "The battery drains fast. I have to charge the battery twice a day.", 2, "2026-12-05"),
    ]
    records = [
        normalize_review_record(
            {"externalReviewId": rid, "text": txt, "rating": r, "reviewDate": dt}
        )
        for rid, txt, r, dt in sample_inputs
    ]
    save_normalized_reviews(in_memory_db, listing_oid, records)

    client = DeterministicFakeGroqClient()
    run = run_analysis_workflow(in_memory_db, listing_oid, client=client, max_batch_size=5)
    assert run.status == "completed"
    assert run.analyzed_count == 5
    assert run.insight_id is not None

    completed_job = get_job(in_memory_db, run.job_id)
    assert completed_job["progress"]["percentComplete"] == 100
    assert completed_job["progress"]["estimatedRemainingSeconds"] == 0

    insight = in_memory_db[COLLECTION_INSIGHTS].find_one({"productId": product_oid})
    assert insight is not None
    assert insight["summaryMetrics"]["totalSaved"] == 5
    assert insight["summaryMetrics"]["totalAnalyzed"] == 5
    assert insight["summaryMetrics"]["averageRating"] == 3.0

    battery_bucket = next(
        b for b in insight["featureCounts"] if b["feature"] == "battery life"
    )
    assert battery_bucket["complaintCount"] == 3
    supporting_ext_ids = {
        in_memory_db[COLLECTION_REVIEWS].find_one({"_id": oid})["externalReviewId"]
        for oid in battery_bucket["supportingReviewIds"]
    }
    assert supporting_ext_ids == {"R01", "R02", "R05"}

    # Verify abandoned-job recovery helper
    in_memory_db["jobs"].insert_one(
        {
            "listingId": listing_oid,
            "productId": product_oid,
            "stage": "analyzing",
            "status": "active",
            "completedBatchIds": [],
        }
    )
    assert mark_abandoned_jobs_interrupted(in_memory_db, listing_id=listing_oid) == 1


def test_workflow_respects_max_reviews_per_run_cap(in_memory_db):
    _, listing_oid = _seed_reviews(in_memory_db, 12)
    client = DeterministicFakeGroqClient()

    batch1 = run_analysis_workflow(
        in_memory_db,
        listing_oid,
        client=client,
        max_batch_size=5,
        max_reviews_per_run=5,
    )
    assert batch1.status == "completed"
    assert batch1.analyzed_count == 5
    assert batch1.pending_count == 7

    batch2 = run_analysis_workflow(
        in_memory_db,
        listing_oid,
        client=client,
        max_batch_size=5,
        max_reviews_per_run=5,
    )
    assert batch2.status == "completed"
    assert batch2.analyzed_count == 10
    assert batch2.pending_count == 2


def test_transient_rate_limit_auto_waits_and_completes_without_pausing(in_memory_db):
    _, listing_oid = _seed_reviews(in_memory_db, 15)
    rate_limited_once = DeterministicFakeGroqClient(fail_on_call_number=2)
    sleeps: list[float] = []

    result = run_analysis_workflow(
        in_memory_db,
        listing_oid,
        client=rate_limited_once,
        max_batch_size=5,
        auto_wait_max_seconds=75,
        inter_batch_delay_seconds=1.5,
        sleep_fn=sleeps.append,
    )
    assert result.status == "completed"
    assert result.analyzed_count == 15
    assert result.pending_count == 0
    # 2 inter-batch delays (batch 2, batch 3) + 1 rate-limit wait (45 + 1 = 46s)
    assert 46 in sleeps
    assert sleeps.count(1.5) == 2

    final_job = get_job(in_memory_db, result.job_id)
    assert final_job["status"] == "completed"
    assert final_job["failureReason"] is None
    assert final_job["retryAfter"] is None


