from __future__ import annotations

from pymongo import MongoClient
from pymongo.database import Database

from config import get_settings

COLLECTION_PRODUCTS = "products"
COLLECTION_REVIEWS = "reviews"
COLLECTION_JOBS = "jobs"
COLLECTION_INSIGHTS = "insights"


def get_mongo_client(mongo_uri: str | None = None) -> MongoClient:
    uri = mongo_uri or get_settings().mongo_uri
    return MongoClient(uri)


def get_database(mongo_uri: str | None = None, client: MongoClient | None = None) -> Database:
    mongo_client = client or get_mongo_client(mongo_uri)
    return mongo_client.get_default_database(default="raaylens")
