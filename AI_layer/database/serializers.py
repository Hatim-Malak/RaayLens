from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from bson import ObjectId


def to_object_id(value: str | ObjectId, field_name: str = "id") -> ObjectId:
    """Convert an HTTP string ID or ObjectId into a BSON ObjectId."""
    if isinstance(value, ObjectId):
        return value
    if not isinstance(value, str) or not ObjectId.is_valid(value):
        raise ValueError(f"Invalid ObjectId for {field_name}: {value!r}")
    oid = ObjectId(value)
    if str(oid) != value:
        raise ValueError(f"Invalid ObjectId for {field_name}: {value!r}")
    return oid


def to_id_str(value: ObjectId | str | None) -> str | None:
    """Convert a BSON ObjectId to a string for HTTP/JSON responses."""
    if value is None:
        return None
    return str(value)


def serialize_doc(value: Any) -> Any:
    """Recursively convert MongoDB BSON values (ObjectId, datetime) into JSON-safe types."""
    if isinstance(value, ObjectId):
        return str(value)
    if isinstance(value, datetime):
        dt = value if value.tzinfo is not None else value.replace(tzinfo=timezone.utc)
        return dt.isoformat()
    if isinstance(value, list):
        return [serialize_doc(item) for item in value]
    if isinstance(value, dict):
        return {k: serialize_doc(v) for k, v in value.items()}
    return value
