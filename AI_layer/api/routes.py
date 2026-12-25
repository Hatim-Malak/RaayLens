from __future__ import annotations

from fastapi import APIRouter, BackgroundTasks, HTTPException, Request, status

from database import get_database, to_object_id
from repositories import get_job
from .job_runner import release_worker, run_job_pipeline, try_acquire_worker
from .schemas import HealthResponse, JobRunAcceptedResponse

router = APIRouter()


def _get_db(request: Request):
    db = getattr(request.app.state, "db", None)
    if db is not None:
        return db
    return get_database()


@router.get("/health", response_model=HealthResponse)
def health_check(request: Request) -> HealthResponse:
    db = _get_db(request)
    try:
        db.command("ping")
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database connection failed: {type(exc).__name__}",
        ) from exc
    return HealthResponse(status="ok", database="connected")


@router.post(
    "/internal/jobs/{job_id}/run",
    response_model=JobRunAcceptedResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
def run_internal_job(
    job_id: str,
    background_tasks: BackgroundTasks,
    request: Request,
) -> JobRunAcceptedResponse:
    try:
        job_oid = to_object_id(job_id, "jobId")
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    db = _get_db(request)
    try:
        job_doc = get_job(db, job_oid)
    except LookupError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc

    listing_id_str = str(job_doc["listingId"])
    acquired, reason = try_acquire_worker(str(job_oid), listing_id_str)
    if not acquired:
        if reason == "already_running":
            return JobRunAcceptedResponse(
                jobId=str(job_oid),
                listingId=listing_id_str,
                status=str(job_doc.get("status", "active")),
                stage=str(job_doc.get("stage", "queued")),
                message="Job is already running for this listing.",
            )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Another job is currently active. Wait until it finishes before starting another listing.",
        )

    try:
        background_tasks.add_task(run_job_pipeline, db, job_oid)
    except Exception:
        release_worker(str(job_oid))
        raise

    return JobRunAcceptedResponse(
        jobId=str(job_oid),
        listingId=listing_id_str,
        status=str(job_doc.get("status", "active")),
        stage=str(job_doc.get("stage", "queued")),
        message="Job accepted for background execution.",
    )
