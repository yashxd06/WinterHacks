"""Validate a single Health Connect calendar-day aggregate."""

from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from zoneinfo import ZoneInfo


def validate_daily_aggregate(day: str, payload: object, timezone_name: str) -> dict:
    try:
        parsed = date.fromisoformat(day)
        if parsed.isoformat() != day:
            raise ValueError
    except (TypeError, ValueError):
        raise ValueError("invalid_day") from None
    today = datetime.now(ZoneInfo(timezone_name)).date()
    if parsed > today or (today - parsed).days > 30:
        raise ValueError("day_out_of_range")
    fields = {"steps", "distanceMeters", "activeCaloriesKcal"}
    if not isinstance(payload, dict) or set(payload) != fields:
        raise ValueError("invalid_metrics")
    result = {"date": day, "timezone": timezone_name}
    for field, maximum in (("steps", 100000), ("distanceMeters", 500000), ("activeCaloriesKcal", 20000)):
        value = payload[field]
        if value is None:
            result[field] = None
            continue
        if field == "steps":
            if type(value) is not int or not 0 <= value <= maximum:
                raise ValueError("invalid_metrics")
            result[field] = value
            continue
        if isinstance(value, bool) or not isinstance(value, (int, float, Decimal)):
            raise ValueError("invalid_metrics")
        try:
            numeric = Decimal(str(value))
        except InvalidOperation:
            raise ValueError("invalid_metrics") from None
        if not numeric.is_finite() or not 0 <= numeric <= maximum or numeric.as_tuple().exponent < -2:
            raise ValueError("invalid_metrics")
        result[field] = numeric
    if all(result[field] is None for field in fields):
        raise ValueError("no_metrics")
    return result


def public_aggregate(item: dict | None) -> dict | None:
    if not item:
        return None
    return {field: float(item[field]) if isinstance(item.get(field), Decimal) else item.get(field)
            for field in ("date", "timezone", "steps", "distanceMeters", "activeCaloriesKcal", "syncedAt")}


def health_settings(stored: dict | None) -> dict:
    stored = stored or {}
    connected = bool(stored.get("lastSuccessAt"))
    return {"source": "health_connect", "connected": connected,
            "enabled": stored.get("enabled", connected), "visible": stored.get("visible", connected),
            "status": "connected" if connected else "requires_android_app",
            "lastSyncAt": stored.get("lastSuccessAt"), "lastAttemptAt": stored.get("lastAttemptAt"),
            "lastError": stored.get("lastError")}
