from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from pymongo.database import Database

from api import router as api_router
from database import ensure_indexes, get_database, get_mongo_client
from repositories import mark_abandoned_jobs_interrupted


def create_app(db: Database | None = None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        mongo_client = None
        if db is None:
            mongo_client = get_mongo_client()
            active_db = get_database(client=mongo_client)
        else:
            active_db = db

        app.state.db = active_db
        ensure_indexes(active_db)
        mark_abandoned_jobs_interrupted(active_db)

        try:
            yield
        finally:
            if mongo_client is not None:
                mongo_client.close()

    app = FastAPI(
        title="RaayLens AI & Scraper Service",
        version="0.1.0",
        lifespan=lifespan,
    )
    if db is not None:
        app.state.db = db
    app.include_router(api_router)
    return app


app = create_app()
