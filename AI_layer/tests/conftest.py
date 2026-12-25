from __future__ import annotations

from copy import deepcopy
from typing import Any

import pytest
from bson import ObjectId
from pymongo.errors import DuplicateKeyError

from database import (
    COLLECTION_INSIGHTS,
    COLLECTION_JOBS,
    COLLECTION_PRODUCTS,
    COLLECTION_REVIEWS,
    ensure_indexes,
)


class _InsertOneResult:
    def __init__(self, inserted_id: ObjectId):
        self.inserted_id = inserted_id


class InMemoryCollection:
    """In-memory PyMongo-compatible collection enforcing RaayLens partial unique indexes."""

    def __init__(self, name: str):
        self.name = name
        self.docs: list[dict[str, Any]] = []
        self.indexes: list[dict[str, Any]] = []

    def create_index(self, keys, **kwargs):
        self.indexes.append({"keys": list(keys), **kwargs})
        return kwargs.get("name") or "_".join(k for k, _ in keys)

    def _matches_query(self, doc: dict[str, Any], query: dict[str, Any]) -> bool:
        for key, expected in query.items():
            if key == "listings._id":
                listings = doc.get("listings", [])
                if not any(lst.get("_id") == expected for lst in listings):
                    return False
            elif doc.get(key) != expected:
                return False
        return True

    def find_one(self, query: dict[str, Any]) -> dict[str, Any] | None:
        for doc in self.docs:
            if self._matches_query(doc, query):
                return deepcopy(doc)
        return None

    def find(self, query: dict[str, Any] | None = None) -> list[dict[str, Any]]:
        if not query:
            return [deepcopy(doc) for doc in self.docs]
        return [deepcopy(doc) for doc in self.docs if self._matches_query(doc, query)]

    def count_documents(self, query: dict[str, Any]) -> int:
        return sum(1 for doc in self.docs if self._matches_query(doc, query))

    def insert_one(self, doc: dict[str, Any]) -> _InsertOneResult:
        stored = deepcopy(doc)
        if "_id" not in stored:
            stored["_id"] = ObjectId()

        if self.name == COLLECTION_REVIEWS and isinstance(stored.get("externalReviewId"), str):
            for existing in self.docs:
                if (
                    existing.get("listingId") == stored.get("listingId")
                    and existing.get("externalReviewId") == stored.get("externalReviewId")
                ):
                    raise DuplicateKeyError("duplicate key error on (listingId, externalReviewId)")

        self.docs.append(stored)
        return _InsertOneResult(stored["_id"])

    def update_one(self, query: dict[str, Any], update: dict[str, Any]) -> None:
        for doc in self.docs:
            if self._matches_query(doc, query):
                set_fields = update.get("$set", {})
                for key, value in set_fields.items():
                    if key.startswith("listings.$."):
                        field = key.split("listings.$.", 1)[1]
                        target_listing_id = query.get("listings._id")
                        for lst in doc.get("listings", []):
                            if lst.get("_id") == target_listing_id:
                                lst[field] = deepcopy(value)
                    else:
                        doc[key] = deepcopy(value)
                return


class InMemoryDatabase:
    def __init__(self):
        self.collections: dict[str, InMemoryCollection] = {
            COLLECTION_PRODUCTS: InMemoryCollection(COLLECTION_PRODUCTS),
            COLLECTION_REVIEWS: InMemoryCollection(COLLECTION_REVIEWS),
            COLLECTION_JOBS: InMemoryCollection(COLLECTION_JOBS),
            COLLECTION_INSIGHTS: InMemoryCollection(COLLECTION_INSIGHTS),
        }

    def __getitem__(self, name: str) -> InMemoryCollection:
        if name not in self.collections:
            self.collections[name] = InMemoryCollection(name)
        return self.collections[name]

    def command(self, name: str) -> dict[str, int]:
        if name == "ping":
            return {"ok": 1}
        raise NotImplementedError(f"Command {name!r} not mocked")


@pytest.fixture()
def in_memory_db() -> InMemoryDatabase:
    db = InMemoryDatabase()
    ensure_indexes(db)
    return db
