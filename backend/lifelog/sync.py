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
    yesterday = (now.astimezone(ZoneInfo(timezone_name)).date() - timedelta(days=1)).isoformat()
    profile = fetcher(username, int(yesterday[:4]))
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
    store.save_leetcode_snapshot(owner_id, profile["totalSolved"], profile["dailySubmissions"],
                                 now.isoformat().replace("+00:00", "Z"))
    return {"fetchedRecentAccepted": len(raw_events), "inserted": inserted,
            "skippedInvalid": skipped, "totalSolved": profile["totalSolved"],
            "yesterdaySubmissions": profile["dailySubmissions"].get(yesterday, 0),
            "calendarDate": yesterday}
