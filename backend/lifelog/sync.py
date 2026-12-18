from .github import fetch_public_events, normalize
from .leetcode import fetch_recent_accepted, normalize as normalize_leetcode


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


def sync_leetcode(store, owner_id: str, username: str, fetcher=fetch_recent_accepted) -> dict:
    raw_events = fetcher(username)
    inserted = 0
    skipped = 0
    for raw in raw_events:
        try:
            event = normalize_leetcode(raw, owner_id, username)
        except (KeyError, TypeError, ValueError, OverflowError):
            skipped += 1
            continue
        inserted += int(store.put_if_new(event))
    return {"fetched": len(raw_events), "inserted": inserted, "skippedInvalid": skipped, "scope": "recent_accepted_only"}
