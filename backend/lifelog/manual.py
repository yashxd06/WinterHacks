from datetime import datetime, timezone
from uuid import uuid4

from .dates import utc_iso
from .models import LifeEvent


ALLOWED_CATEGORIES = {"reading", "entertainment", "other"}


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
