"""Owner-scoped source settings. Visibility never deletes stored data."""

SOURCES = ("github", "leetcode", "manual")


def settings_for(source: str, stored: dict | None) -> dict:
    if source not in SOURCES:
        raise ValueError("unsupported source")
    stored = stored or {}
    return {
        "source": source,
        "connected": True,  # Public profiles are configured; manual input is local.
        "enabled": stored.get("enabled", True),
        "visible": stored.get("visible", True),
        "lastSyncAt": stored.get("lastSuccessAt"),
        "lastAttemptAt": stored.get("lastAttemptAt"),
        "lastError": stored.get("lastError"),
    }


def validate_patch(payload: object) -> dict[str, bool]:
    if not isinstance(payload, dict) or not payload or set(payload) - {"enabled", "visible"}:
        raise ValueError("provide enabled and/or visible")
    if any(type(value) is not bool for value in payload.values()):
        raise ValueError("enabled and visible must be booleans")
    return payload
