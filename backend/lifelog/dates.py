from datetime import datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo


def yesterday_window(now: datetime, timezone_name: str = "Asia/Kolkata") -> tuple[str, datetime, datetime]:
    if now.tzinfo is None:
        raise ValueError("now must include timezone")
    zone = ZoneInfo(timezone_name)
    day = now.astimezone(zone).date() - timedelta(days=1)
    start = datetime.combine(day, time.min, zone).astimezone(timezone.utc)
    end = datetime.combine(day + timedelta(days=1), time.min, zone).astimezone(timezone.utc)
    return day.isoformat(), start, end


def utc_iso(value: datetime) -> str:
    return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")
