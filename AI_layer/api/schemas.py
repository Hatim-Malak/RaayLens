from __future__ import annotations

from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: str
    database: str


class JobRunAcceptedResponse(BaseModel):
    jobId: str
    listingId: str
    status: str
    stage: str
    message: str
