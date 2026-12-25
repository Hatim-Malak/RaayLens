from __future__ import annotations

from fastapi.testclient import TestClient

from api.job_runner import release_worker, run_job_pipeline, try_acquire_worker
from main import create_app
from repositories import create_job, create_product_with_listing, get_job
from scrapers import ScrapeRunResult, ScrapeStatus


def test_health_endpoint_returns_ok(in_memory_db):
    app = create_app(db=in_memory_db)
    with TestClient(app) as client:
        res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok", "database": "connected"}


def test_internal_job_run_validation_and_single_worker_lock(in_memory_db, monkeypatch):
    app = create_app(db=in_memory_db)
    _, listing_a = create_product_with_listing(
        in_memory_db,
        name="Buds A",
        model="A1",
        variant="Black",
        store="amazon",
        url="https://www.amazon.in/dp/B000A",
    )
    _, listing_b = create_product_with_listing(
        in_memory_db,
        name="Buds B",
        model="B1",
        variant="White",
        store="flipkart",
        url="https://www.flipkart.com/p/b",
    )
    job_a = create_job(in_memory_db, listing_a)
    job_b = create_job(in_memory_db, listing_b)

    monkeypatch.setattr("api.routes.run_job_pipeline", lambda db, jid: release_worker(str(jid)))

    with TestClient(app) as client:
        bad_res = client.post("/internal/jobs/not-an-id/run")
        assert bad_res.status_code == 400

        # Simulate active lock on job_a while requesting job_b
        acquired, _ = try_acquire_worker(str(job_a), str(listing_a))
        assert acquired is True
        try:
            busy_res = client.post(f"/internal/jobs/{job_b}/run")
            assert busy_res.status_code == 409

            same_res = client.post(f"/internal/jobs/{job_a}/run")
            assert same_res.status_code == 202
        finally:
            release_worker(str(job_a))

        ok_res = client.post(f"/internal/jobs/{job_b}/run")
        assert ok_res.status_code == 202
        assert ok_res.json()["jobId"] == str(job_b)


def test_job_pipeline_stops_without_ai_when_site_blocks_scraping(in_memory_db):
    product_oid, listing_oid = create_product_with_listing(
        in_memory_db,
        name="RaayLens Buds",
        model="RL-100",
        variant="Black",
        store="amazon",
        url="https://www.amazon.in/dp/B000BLOCK",
    )
    job_oid = create_job(in_memory_db, listing_oid, product_id=product_oid)

    ai_called = False

    def blocked_scraper(_db, _lid):
        return ScrapeRunResult(
            status=ScrapeStatus.RESTRICTED,
            listing_id=str(listing_oid),
            store="amazon",
            collected_count=0,
            pages_visited=1,
            message="Access restricted: CAPTCHA detected.",
        )

    def fail_if_ai_called(*_args, **_kwargs):
        nonlocal ai_called
        ai_called = True

    run_job_pipeline(
        in_memory_db,
        job_oid,
        scraper_fn=blocked_scraper,
        workflow_fn=fail_if_ai_called,
    )

    assert ai_called is False
    job_doc = get_job(in_memory_db, job_oid)
    assert job_doc["status"] == "restricted"
    assert job_doc["stage"] == "restricted"
    assert "CAPTCHA" in job_doc["failureReason"]
