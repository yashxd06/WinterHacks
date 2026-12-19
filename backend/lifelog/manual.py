from datetime import datetime, timezone
from uuid import uuid4
from uuid import UUID

from .dates import utc_iso
from .models import LifeEvent


ALLOWED_CATEGORIES = {"reading", "entertainment", "other"}


class ManualNotFound(Exception):
    """The addressed event is absent or is not a manual event."""


def manual_identity(owner_id: str, event_id: str, timestamp: str) -> str:
    prefix = f"manual:{owner_id}:"
    if not isinstance(event_id, str) or not event_id.startswith(prefix):
        raise ValueError("Invalid manual event ID")
    try:
        UUID(event_id[len(prefix):])
        parsed = datetime.fromisoformat(timestamp.replace("Z", "+00:00"))
    except (ValueError, AttributeError):
        raise ValueError("Invalid manual event identity") from None
    if parsed.tzinfo is None or utc_iso(parsed) != timestamp:
        raise ValueError("Timestamp must be canonical UTC")
    return timestamp


def validate_manual_patch(payload: object) -> tuple[str, dict]:
    if not isinstance(payload, dict) or "timestamp" not in payload or not set(payload) <= {
        "timestamp", "title", "category", "description"
    } or len(payload) < 2:
        raise ValueError("Provide timestamp and at least one editable field")
    timestamp = payload["timestamp"]
    if not isinstance(timestamp, str):
        raise ValueError("Timestamp is required")
    changes = {}
    if "title" in payload:
        title = payload["title"]
        if not isinstance(title, str) or not 1 <= len(title.strip()) <= 120:
            raise ValueError("Title must be 1 to 120 characters")
        changes["title"] = title.strip()
    if "category" in payload:
        category = payload["category"]
        if not isinstance(category, str) or category not in ALLOWED_CATEGORIES:
            raise ValueError("Invalid category")
        changes["category"] = category
    if "description" in payload:
        description = payload["description"]
        if description is not None and (not isinstance(description, str) or len(description) > 500):
            raise ValueError("Description must be at most 500 characters")
        changes["description"] = description.strip() if description else None
    return timestamp, changes


def create_manual_event(payload: dict, owner_id: str) -> LifeEvent:
    if not isinstance(payload, dict):
        raise ValueError("A JSON object is required")
    category = payload.get("category")
    title = payload.get("title")
    description = payload.get("description")
    timestamp = payload.get("timestamp")
    if not isinstance(category, str) or category not in ALLOWED_CATEGORIES:
        raise ValueError("Invalid category")
    if not isinstance(title, str) or not 1 <= len(title.strip()) <= 120:
        raise ValueError("Title must be 1 to 120 characters")
    if description is not None and (not isinstance(description, str) or len(description) > 500):
        raise ValueError("Description must be at most 500 characters")
    if not isinstance(timestamp, str):
        raise ValueError("Timestamp is required")
    try:
        parsed = datetime.fromisoformat(timestamp.replace("Z", "+00:00"))
    except ValueError as exc:
        raise ValueError("Invalid timestamp") from exc
    if parsed.tzinfo is None or parsed.utcoffset() != timezone.utc.utcoffset(parsed):
        raise ValueError("Timestamp must be UTC")
    if parsed > datetime.now(timezone.utc):
        raise ValueError("Timestamp cannot be in the future")
    return LifeEvent(
        id=f"manual:{owner_id}:{uuid4()}", ownerId=owner_id, source="manual",
        category=category, type="manual_activity", title=title.strip(),
        description=description.strip() if description else None,
        timestamp=utc_iso(parsed), metadata={},
    )
