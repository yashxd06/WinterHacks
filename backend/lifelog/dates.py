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


def today_window(now: datetime, timezone_name: str = "Asia/Kolkata") -> tuple[str, datetime, datetime]:
    if now.tzinfo is None:
        raise ValueError("now must include timezone")
    zone = ZoneInfo(timezone_name)
    day = now.astimezone(zone).date()
    start = datetime.combine(day, time.min, zone).astimezone(timezone.utc)
    return day.isoformat(), start, now.astimezone(timezone.utc)


def utc_iso(value: datetime) -> str:
    return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")


def week_window(now: datetime, timezone_name: str = "Asia/Kolkata") -> tuple[str, datetime, datetime]:
    if now.tzinfo is None:
        raise ValueError("now must include timezone")
    zone = ZoneInfo(timezone_name)
    local_now = now.astimezone(zone)
    monday = local_now.date() - timedelta(days=local_now.weekday())
    start = datetime.combine(monday, time.min, zone).astimezone(timezone.utc)
    return monday.isoformat(), start, now.astimezone(timezone.utc)
