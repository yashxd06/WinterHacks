from .github import fetch_public_events, normalize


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
