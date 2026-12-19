from .github import fetch_public_events, normalize
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from .leetcode import fetch_public_profile, normalize as normalize_leetcode


def sync_github(store, owner_id: str, username: str, fetcher=fetch_public_events) -> dict:
    raw_events = fetcher(username)
    inserted = 0
    skipped = 0
    for raw in raw_events:
        try:
            event = normalize(raw, owner_id, username)
        except (KeyError, TypeError, ValueError):
            skipped += 1
            continue
        inserted += int(store.put_if_new(event))
    return {"fetched": len(raw_events), "inserted": inserted, "skippedInvalid": skipped}


def sync_leetcode(store, owner_id: str, username: str, fetcher=fetch_public_profile,
                  timezone_name: str = "Asia/Kolkata", now: datetime | None = None) -> dict:
    now = now or datetime.now(timezone.utc)
    today = now.astimezone(ZoneInfo(timezone_name)).date()
    yesterday = (today - timedelta(days=1)).isoformat()
    monday = today - timedelta(days=today.weekday())
    profile = fetcher(username, today.year)
    years = {today.year}
    calendar = dict(profile["dailySubmissions"])
    for prior_year in sorted({monday.year, (today - timedelta(days=1)).year} - {today.year}):
        previous = fetcher(username, prior_year)
        calendar.update(previous["dailySubmissions"])
        years.add(prior_year)
    raw_events = profile["recentAccepted"]
    inserted = 0
    skipped = 0
    for raw in raw_events:
        try:
            event = normalize_leetcode(raw, owner_id, username)
        except (KeyError, TypeError, ValueError, OverflowError):
            skipped += 1
            continue
        inserted += int(store.put_if_new(event))
    store.save_leetcode_snapshot(owner_id, profile["totalSolved"], calendar,
                                 now.isoformat().replace("+00:00", "Z"), sorted(years))
    return {"fetchedRecentAccepted": len(raw_events), "inserted": inserted,
            "skippedInvalid": skipped, "totalSolved": profile["totalSolved"],
            "yesterdaySubmissions": calendar.get(yesterday, 0),
            "calendarDate": yesterday}
