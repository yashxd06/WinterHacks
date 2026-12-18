from datetime import datetime, timezone

import pytest

from lifelog.dates import week_window, yesterday_window
from lifelog.github import normalize
from lifelog.stats import week_stats
from lifelog.sync import sync_github


def sample():
    return {"id": "123", "type": "PushEvent", "repo": {"name": "yashxd06/WinterHacks"}, "created_at": "2026-12-16T12:00:00Z"}


def test_github_push_is_event_not_commit_count():
    event = normalize(sample(), "owner", "yashxd06")
    assert event.id == "github:yashxd06:123"
    assert event.timestamp == "2026-12-16T12:00:00Z"
    assert "commits" not in event.metadata


def test_yesterday_uses_local_calendar_day():
    day, start, end = yesterday_window(datetime(2026, 12, 17, 1, tzinfo=timezone.utc))
    assert day == "2026-12-16"
    assert start.isoformat() == "2026-12-15T18:30:00+00:00"
    assert end.isoformat() == "2026-12-16T18:30:00+00:00"


def test_timezone_boundary_handles_dst():
    _, start, end = yesterday_window(datetime(2026, 3, 9, 12, tzinfo=timezone.utc), "America/New_York")
    assert (end - start).total_seconds() == 23 * 3600


def test_sync_is_repeatable():
    class Store:
        def __init__(self):
            self.ids = set()

        def put_if_new(self, event):
            old_size = len(self.ids)
            self.ids.add(event.id)
            return len(self.ids) > old_size

    store = Store()
    fetch = lambda username: [sample()]
    assert sync_github(store, "owner", "yashxd06", fetch)["inserted"] == 1
    assert sync_github(store, "owner", "yashxd06", fetch)["inserted"] == 0


def test_invalid_event_is_skipped():
    class Store:
        def put_if_new(self, event):
            pytest.fail("invalid event should not reach storage")

    assert sync_github(Store(), "owner", "yashxd06", lambda _: [{"id": "broken"}])["skippedInvalid"] == 1


def test_personal_route_rejects_other_cognito_user(monkeypatch):
    from lifelog.handler import handler

    monkeypatch.setenv("OWNER_SUB", "approved-owner")
    result = handler({"routeKey": "GET /api/v1/feed/yesterday", "requestContext": {"authorizer": {"jwt": {"claims": {"sub": "someone-else"}}}}}, None)
    assert result["statusCode"] == 403


def test_week_starts_monday_in_owner_timezone():
    start_day, start, end = week_window(datetime(2026, 12, 17, 1, tzinfo=timezone.utc))
    assert start_day == "2026-12-14"
    assert start.isoformat() == "2026-12-13T18:30:00+00:00"
    assert end.isoformat() == "2026-12-17T01:00:00+00:00"


def test_week_counts_events_by_local_day_and_source():
    events = [
        {"timestamp": "2026-12-16T18:29:00Z", "source": "github", "category": "development"},
        {"timestamp": "2026-12-16T18:31:00Z", "source": "github", "category": "development"},
    ]
    result = week_stats(events, "Asia/Kolkata")
    assert result["eventCount"] == 2
    assert result["eventsBySource"] == {"github": 2}
    assert result["eventsByDay"] == {"2026-12-16": 1, "2026-12-17": 1}
