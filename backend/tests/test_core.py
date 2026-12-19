from datetime import datetime, timezone

import pytest

from lifelog.dates import today_window, week_window, yesterday_window
from lifelog.github import GitHubError, fetch_public_events, normalize
from lifelog.integrations import validate_patch
from lifelog.leetcode import LeetCodeError, fetch_public_profile, normalize as normalize_leetcode
from lifelog.manual import ManualNotFound, create_manual_event, manual_identity, validate_manual_patch
from lifelog.stats import leetcode_week, week_stats
from lifelog.sync import sync_github, sync_leetcode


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


def test_yesterday_rolls_over_at_owner_midnight():
    before = yesterday_window(datetime(2026, 12, 19, 18, 29, 59, tzinfo=timezone.utc))
    after = yesterday_window(datetime(2026, 12, 19, 18, 30, tzinfo=timezone.utc))
    assert before[0] != after[0]
    assert before[0] == "2026-12-18"
    assert after[0] == "2026-12-19"
    assert before[2] == after[1]


def test_today_window_starts_at_owner_midnight_and_ends_now():
    now = datetime(2026, 12, 19, 18, 45, tzinfo=timezone.utc)
    day, start, end = today_window(now)
    assert day == "2026-12-20"
    assert start == datetime(2026, 12, 19, 18, 30, tzinfo=timezone.utc)
    assert end == now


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


def test_week_rolls_over_at_owner_monday_midnight():
    sunday = week_window(datetime(2026, 12, 20, 18, 29, 59, tzinfo=timezone.utc))
    monday = week_window(datetime(2026, 12, 20, 18, 30, tzinfo=timezone.utc))
    assert sunday[0] == "2026-12-14"
    assert monday[0] == "2026-12-21"
    assert monday[1].isoformat() == "2026-12-20T18:30:00+00:00"


def test_week_counts_events_by_local_day_and_source():
    events = [
        {"timestamp": "2026-12-16T18:29:00Z", "source": "github", "category": "development"},
        {"timestamp": "2026-12-16T18:31:00Z", "source": "github", "category": "development"},
    ]
    result = week_stats(events, "Asia/Kolkata")
    assert result["eventCount"] == 2
    assert result["eventsBySource"] == {"github": 2}
    assert result["eventsByDay"] == {"2026-12-16": 1, "2026-12-17": 1}


def test_event_store_fills_visible_limit_across_hidden_pages():
    from lifelog.store import EventStore
    calls = []
    class Table:
        def query(self, **kwargs):
            calls.append(kwargs)
            if len(calls) == 1:
                return {"Items": [{"source": "manual", "timestamp": "2026-12-18T01:00:00Z"},
                                  {"source": "github", "timestamp": "2026-12-18T02:00:00Z"}],
                        "LastEvaluatedKey": {"PK": "owner", "SK": "page1"}}
            return {"Items": [{"source": "github", "timestamp": "2026-12-18T03:00:00Z"}]}
    events = EventStore(Table()).list_between(
        "owner", datetime(2026, 12, 18, tzinfo=timezone.utc),
        datetime(2026, 12, 19, tzinfo=timezone.utc), limit=2, visible_sources={"github"})
    assert [item["timestamp"] for item in events] == ["2026-12-18T02:00:00Z", "2026-12-18T03:00:00Z"]
    assert len(calls) == 2
    assert calls[1]["Limit"] == 1


def test_leetcode_week_keeps_calendar_submissions_separate_from_events():
    snapshot = {"totalSolved": 10, "syncedAt": "2026-12-19T12:00:00Z",
                "dailySubmissions": {"2026-12-14": 2, "2026-12-17": 1, "2026-12-20": 5}}
    result = leetcode_week(snapshot, "2026-12-14", "2026-12-19")
    assert result["calendarSubmissions"] == 3
    assert result["dailySubmissions"]["2026-12-19"] == 0
    assert "2026-12-20" not in result["dailySubmissions"]
    assert result["totalSolved"] == 10
    assert result["partialCalendar"] is False
    assert leetcode_week(snapshot, "2026-12-28", "2027-01-01")["partialCalendar"] is True
    covered = snapshot | {"calendarYears": [2026, 2027],
                          "dailySubmissions": {"2026-12-31": 1, "2027-01-01": 2}}
    assert leetcode_week(covered, "2026-12-28", "2027-01-01")["calendarSubmissions"] == 3
    assert leetcode_week(covered, "2026-12-28", "2027-01-01")["partialCalendar"] is False


def test_week_route_keeps_source_metrics_out_of_event_count(monkeypatch):
    import importlib
    import json
    from datetime import timedelta
    from zoneinfo import ZoneInfo
    api = importlib.import_module("lifelog.handler")
    today = datetime.now(ZoneInfo("Asia/Kolkata")).date()
    monday = today - timedelta(days=today.weekday())
    class Resource:
        def Table(self, name): return object()
    class Store:
        def get_integration(self, owner_id, source): return {"lastSuccessAt": "2026-12-19T12:00:00Z"} if source == "health_connect" else {}
        def list_between(self, owner_id, start, end, limit, visible_sources):
            return [{"source": "manual", "category": "reading", "timestamp": "2026-12-19T12:00:00Z"}]
        def get_leetcode_snapshot(self, owner_id):
            return {"totalSolved": 10, "syncedAt": "2026-12-19T12:00:00Z",
                    "dailySubmissions": {today.isoformat(): 2}}
        def list_health_days(self, owner_id, first, last):
            assert (first, last) == (monday.isoformat(), today.isoformat())
            return [{"date": today.isoformat(), "timezone": "Asia/Kolkata", "steps": 100,
                     "distanceMeters": None, "activeCaloriesKcal": None, "syncedAt": "2026-12-19T12:00:00Z"}]
    monkeypatch.setenv("OWNER_SUB", "owner")
    monkeypatch.setenv("EVENTS_TABLE", "test-table")
    monkeypatch.setattr(api.boto3, "resource", lambda service: Resource())
    monkeypatch.setattr(api, "EventStore", lambda table: Store())
    request = {"routeKey": "GET /api/v1/stats/week",
               "requestContext": {"authorizer": {"jwt": {"claims": {"sub": "owner"}}}}}
    body = json.loads(api.handler(request, None)["body"])
    assert body["eventCount"] == 1
    assert body["leetcode"]["calendarSubmissions"] == 2
    assert len(body["healthConnectDays"]) == 1
    assert body["healthConnectDays"][0]["steps"] == 100


def test_manual_event_is_utc_and_owner_scoped():
    event = create_manual_event({"category": "reading", "title": "  Finished a chapter  ", "timestamp": "2020-01-01T12:00:00Z"}, "owner")
    assert event.id.startswith("manual:owner:")
    assert event.ownerId == "owner"
    assert event.title == "Finished a chapter"
    assert event.timestamp == "2020-01-01T12:00:00Z"


@pytest.mark.parametrize("payload", [
    {"category": "fitness", "title": "Run", "timestamp": "2020-01-01T12:00:00Z"},
    {"category": "reading", "title": "", "timestamp": "2020-01-01T12:00:00Z"},
    {"category": "reading", "title": "Book", "timestamp": "2020-01-01T12:00:00"},
    {"category": "reading", "title": "Book", "timestamp": "2099-01-01T12:00:00Z"},
])
def test_manual_event_rejects_invalid_input(payload):
    with pytest.raises(ValueError):
        create_manual_event(payload, "owner")


def test_manual_edit_validation_keeps_timestamp_and_owner_fixed():
    event = create_manual_event({"category": "reading", "title": "A book", "timestamp": "2020-01-01T12:00:00Z"}, "owner")
    assert manual_identity("owner", event.id, event.timestamp) == event.timestamp
    with pytest.raises(ValueError):
        manual_identity("other", event.id, event.timestamp)
    with pytest.raises(ValueError):
        manual_identity("owner", event.id, "2020-01-01T12:00:00+00:00")
    timestamp, changes = validate_manual_patch({"timestamp": event.timestamp, "title": "  Corrected  ",
                                                 "category": "other", "description": None})
    assert timestamp == event.timestamp
    assert changes == {"title": "Corrected", "category": "other", "description": None}
    for invalid in ({"timestamp": event.timestamp}, {"timestamp": event.timestamp, "title": ""},
                    {"timestamp": event.timestamp, "category": "fitness"},
                    {"timestamp": event.timestamp, "ownerId": "other"}):
        with pytest.raises(ValueError):
            validate_manual_patch(invalid)


def test_manual_store_requires_matching_id_and_source():
    from botocore.exceptions import ClientError
    from lifelog.store import EventStore
    calls = []
    class Table:
        def update_item(self, **kwargs):
            calls.append(kwargs)
            raise ClientError({"Error": {"Code": "ConditionalCheckFailedException", "Message": "missing"}}, "UpdateItem")
        def delete_item(self, **kwargs):
            calls.append(kwargs)
            raise ClientError({"Error": {"Code": "ConditionalCheckFailedException", "Message": "missing"}}, "DeleteItem")
    store = EventStore(Table())
    event_id = "manual:owner:00000000-0000-4000-8000-000000000001"
    with pytest.raises(ManualNotFound):
        store.update_manual_event("owner", event_id, "2020-01-01T12:00:00Z", {"title": "New"})
    with pytest.raises(ManualNotFound):
        store.delete_manual_event("owner", event_id, "2020-01-01T12:00:00Z")
    for call in calls:
        assert call["Key"]["PK"] == "OWNER#owner"
        assert call["Key"]["SK"].endswith(event_id)
        assert "#id = :id" in call["ConditionExpression"]
        assert "#source = :manual" in call["ConditionExpression"]


def test_manual_store_edit_returns_public_item_and_can_remove_description():
    from lifelog.store import EventStore
    class Table:
        def update_item(self, **kwargs):
            assert "REMOVE #description" in kwargs["UpdateExpression"]
            assert "SET #title = :title" in kwargs["UpdateExpression"]
            return {"Attributes": {"PK": "OWNER#owner", "SK": "EVENT#key", "source": "manual",
                                   "title": "Updated"}}
    updated = EventStore(Table()).update_manual_event(
        "owner", "manual:owner:00000000-0000-4000-8000-000000000001",
        "2020-01-01T12:00:00Z", {"title": "Updated", "description": None})
    assert updated == {"source": "manual", "title": "Updated"}


def test_manual_edit_delete_routes_are_owner_only(monkeypatch):
    import importlib
    import json
    api = importlib.import_module("lifelog.handler")
    event_id = "manual:owner:00000000-0000-4000-8000-000000000001"
    timestamp = "2020-01-01T12:00:00Z"
    writes = []
    class Resource:
        def Table(self, name): return object()
    class Store:
        def update_manual_event(self, owner_id, incoming_id, incoming_timestamp, changes):
            writes.append(("update", owner_id, incoming_id, incoming_timestamp, changes))
            return {"id": incoming_id, "source": "manual", "timestamp": incoming_timestamp, **changes}
        def delete_manual_event(self, owner_id, incoming_id, incoming_timestamp):
            writes.append(("delete", owner_id, incoming_id, incoming_timestamp))
    monkeypatch.setenv("OWNER_SUB", "owner")
    monkeypatch.setenv("EVENTS_TABLE", "test-table")
    monkeypatch.setattr(api.boto3, "resource", lambda service: Resource())
    monkeypatch.setattr(api, "EventStore", lambda table: Store())
    request = {"routeKey": "PATCH /api/v1/events/manual/{id}", "pathParameters": {"id": event_id},
               "body": json.dumps({"timestamp": timestamp, "title": "Corrected"}),
               "requestContext": {"authorizer": {"jwt": {"claims": {"sub": "other"}}}}}
    assert api.handler(request, None)["statusCode"] == 403
    assert writes == []
    request["requestContext"]["authorizer"]["jwt"]["claims"]["sub"] = "owner"
    assert api.handler(request, None)["statusCode"] == 200
    assert writes[0][-1] == {"title": "Corrected"}
    request["routeKey"] = "DELETE /api/v1/events/manual/{id}"
    request["queryStringParameters"] = {"timestamp": timestamp}
    assert api.handler(request, None)["statusCode"] == 200
    assert writes[1][:2] == ("delete", "owner")
    request["pathParameters"]["id"] = "github:owner:123"
    assert api.handler(request, None)["statusCode"] == 400


def test_recent_manual_events_are_owner_only_even_when_source_hidden(monkeypatch):
    import importlib
    import json
    api = importlib.import_module("lifelog.handler")
    reads = []
    class Resource:
        def Table(self, name): return object()
    class Store:
        def list_between(self, owner_id, start, end, limit, visible_sources):
            reads.append((owner_id, limit, visible_sources))
            return [{"id": "manual:owner:one", "source": "manual"}]
    monkeypatch.setenv("OWNER_SUB", "owner")
    monkeypatch.setenv("EVENTS_TABLE", "test-table")
    monkeypatch.setattr(api.boto3, "resource", lambda service: Resource())
    monkeypatch.setattr(api, "EventStore", lambda table: Store())
    request = {"routeKey": "GET /api/v1/events/manual/recent",
               "requestContext": {"authorizer": {"jwt": {"claims": {"sub": "other"}}}}}
    assert api.handler(request, None)["statusCode"] == 403
    assert reads == []
    request["requestContext"]["authorizer"]["jwt"]["claims"]["sub"] = "owner"
    body = json.loads(api.handler(request, None)["body"])
    assert body["events"][0]["source"] == "manual"
    assert reads == [("owner", 101, {"manual"})]


def test_manual_api_creates_owner_event(monkeypatch):
    import importlib
    import json

    api = importlib.import_module("lifelog.handler")
    written = []

    class Store:
        def put_if_new(self, event):
            written.append(event)
            return True
        def get_integration(self, owner_id, source): return {}

    class Resource:
        def Table(self, name):
            return object()

    monkeypatch.setenv("OWNER_SUB", "owner")
    monkeypatch.setenv("EVENTS_TABLE", "test-table")
    monkeypatch.setattr(api.boto3, "resource", lambda service: Resource())
    monkeypatch.setattr(api, "EventStore", lambda table: Store())
    request = {
        "routeKey": "POST /api/v1/events",
        "requestContext": {"authorizer": {"jwt": {"claims": {"sub": "owner"}}}},
        "body": json.dumps({"category": "reading", "title": "A book", "timestamp": "2020-01-01T12:00:00Z"}),
    }
    result = api.handler(request, None)
    assert result["statusCode"] == 201
    assert written[0].ownerId == "owner"
    assert json.loads(result["body"])["event"]["source"] == "manual"


def test_github_retries_transient_failure_only():
    import io
    from urllib.error import HTTPError

    attempts = []
    waits = []

    def opener(request, timeout):
        attempts.append(timeout)
        if len(attempts) == 1:
            raise HTTPError(request.full_url, 503, "unavailable", {}, None)
        return io.BytesIO(b"[]")

    assert fetch_public_events("yashxd06", opener=opener, sleeper=waits.append) == []
    assert len(attempts) == 2
    assert waits == [1]

    def rate_limited(request, timeout):
        raise HTTPError(request.full_url, 403, "rate limit", {}, None)

    with pytest.raises(GitHubError):
        fetch_public_events("yashxd06", opener=rate_limited, sleeper=waits.append)
    assert waits == [1]


def test_sync_route_enforces_cooldown(monkeypatch):
    import importlib

    api = importlib.import_module("lifelog.handler")

    class Resource:
        def Table(self, name):
            return object()

    class Store:
        def get_integration(self, owner_id, source): return {}
        def try_start_sync(self, owner_id, source, now_epoch):
            return False, 23

    monkeypatch.setenv("OWNER_SUB", "owner")
    monkeypatch.setenv("EVENTS_TABLE", "test-table")
    monkeypatch.setattr(api.boto3, "resource", lambda service: Resource())
    monkeypatch.setattr(api, "EventStore", lambda table: Store())
    monkeypatch.setattr(api, "sync_github", lambda *args: pytest.fail("GitHub should not be called during cooldown"))
    request = {"routeKey": "POST /api/v1/integrations/github/sync", "requestContext": {"authorizer": {"jwt": {"claims": {"sub": "owner"}}}}}
    result = api.handler(request, None)
    assert result["statusCode"] == 429
    assert __import__("json").loads(result["body"])["retryAfterSeconds"] == 23


def test_cooldown_returns_remaining_seconds():
    from botocore.exceptions import ClientError
    from lifelog.store import EventStore

    class Table:
        def update_item(self, **kwargs):
            raise ClientError({"Error": {"Code": "ConditionalCheckFailedException", "Message": "cooldown"}}, "UpdateItem")

        def get_item(self, **kwargs):
            return {"Item": {"nextAllowed": 130}}

    assert EventStore(Table()).try_start_sync("owner", "github", 110) == (False, 20)


def test_leetcode_normalizes_recent_accepted_submission():
    raw = {"id": "42", "title": "Two Sum", "titleSlug": "two-sum", "timestamp": "1760000000"}
    event = normalize_leetcode(raw, "owner", "RitvikBinary")
    assert event.id == "leetcode:RitvikBinary:42"
    assert event.source == "leetcode"
    assert event.category == "coding"
    assert event.type == "accepted_submission"
    assert event.timestamp == "2025-10-09T08:53:20Z"
    assert event.metadata == {"problemUrl": "https://leetcode.com/problems/two-sum/"}


def test_leetcode_sync_is_idempotent_and_empty_is_valid():
    class Store:
        def __init__(self): self.ids = set(); self.snapshot = None
        def put_if_new(self, event):
            before = len(self.ids)
            self.ids.add(event.id)
            return len(self.ids) > before
        def save_leetcode_snapshot(self, owner_id, total_solved, calendar, synced_at, years):
            self.snapshot = (owner_id, total_solved, calendar, synced_at, years)
    store = Store()
    raw = {"id": "42", "title": "Two Sum", "titleSlug": "two-sum", "timestamp": "1760000000"}
    now = datetime(2026, 12, 18, 12, tzinfo=timezone.utc)
    profile = {"recentAccepted": [raw], "totalSolved": 331, "dailySubmissions": {"2026-12-17": 1}}
    assert sync_leetcode(store, "owner", "RitvikBinary", lambda _user, _year: profile, now=now)["inserted"] == 1
    assert sync_leetcode(store, "owner", "RitvikBinary", lambda _user, _year: profile, now=now)["inserted"] == 0
    result = sync_leetcode(store, "owner", "RitvikBinary", lambda _user, _year: profile | {"recentAccepted": []}, now=now)
    assert result["yesterdaySubmissions"] == 1
    assert result["totalSolved"] == 331
    assert result["fetchedRecentAccepted"] == 0
    assert store.snapshot[:3] == ("owner", 331, {"2026-12-17": 1})


def test_leetcode_sync_fetches_both_calendar_years_at_new_year():
    calls = []
    class Store:
        def __init__(self): self.snapshot = None
        def put_if_new(self, event): return True
        def save_leetcode_snapshot(self, owner_id, total_solved, calendar, synced_at, years):
            self.snapshot = (calendar, years)
    def fetch(_username, year):
        calls.append(year)
        return {"recentAccepted": [], "totalSolved": 10,
                "dailySubmissions": {("2026-12-31" if year == 2026 else "2027-01-01"): 1}}
    store = Store()
    result = sync_leetcode(store, "owner", "sample", fetch,
                           now=datetime(2027, 1, 1, 12, tzinfo=timezone.utc))
    assert calls == [2027, 2026]
    assert result["yesterdaySubmissions"] == 1
    assert store.snapshot[1] == [2026, 2027]
    assert leetcode_week({"dailySubmissions": store.snapshot[0], "calendarYears": store.snapshot[1],
                          "totalSolved": 10, "syncedAt": "2027-01-01T12:00:00Z"},
                         "2026-12-28", "2027-01-01")["partialCalendar"] is False


def test_leetcode_sync_fetches_previous_year_for_yesterday_when_jan_first_is_monday():
    calls = []
    class Store:
        def put_if_new(self, event): return True
        def save_leetcode_snapshot(self, *args): pass
    def fetch(_username, year):
        calls.append(year)
        return {"recentAccepted": [], "totalSolved": 10,
                "dailySubmissions": {"2023-12-31": 2} if year == 2023 else {}}
    result = sync_leetcode(Store(), "owner", "sample", fetch,
                           now=datetime(2024, 1, 1, 12, tzinfo=timezone.utc))
    assert calls == [2024, 2023]
    assert result["yesterdaySubmissions"] == 2


def test_leetcode_provider_error_is_not_empty_success():
    import io
    from urllib.error import HTTPError
    with pytest.raises(LeetCodeError):
        fetch_public_profile("RitvikBinary", 2026, opener=lambda *_args, **_kwargs: io.BytesIO(b'{"errors":[{"message":"unavailable"}]}'))
    def fail(request, timeout):
        raise HTTPError(request.full_url, 429, "rate limited", {}, None)
    with pytest.raises(LeetCodeError):
        fetch_public_profile("RitvikBinary", 2026, opener=fail)


def test_leetcode_public_profile_parses_distinct_solved_and_daily_submissions():
    import io
    import json
    payload = {"data": {"matchedUser": {"username": "RitvikBinary",
        "submitStatsGlobal": {"acSubmissionNum": [{"difficulty": "All", "count": 331}]},
        "userCalendar": {"submissionCalendar": json.dumps({"1797465600": 1, "1797552000": 3})}},
        "recentAcSubmissionList": []}}
    profile = fetch_public_profile("RitvikBinary", 2026, opener=lambda *_args, **_kwargs: io.BytesIO(json.dumps(payload).encode()))
    assert profile["totalSolved"] == 331
    assert profile["dailySubmissions"]["2026-12-17"] == 1
    assert profile["recentAccepted"] == []


def test_leetcode_route_is_owner_only_and_failure_is_isolated(monkeypatch):
    import importlib
    import json
    api = importlib.import_module("lifelog.handler")

    class Resource:
        def Table(self, name): return object()
    class Store:
        def get_integration(self, owner_id, source): return {}
        def try_start_sync(self, owner_id, source, now_epoch):
            assert source == "leetcode"
            return True, 0
        def record_sync(self, owner_id, source, at, error=None): pass
    monkeypatch.setenv("OWNER_SUB", "owner")
    monkeypatch.setenv("EVENTS_TABLE", "test-table")
    monkeypatch.setenv("LEETCODE_USERNAME", "RitvikBinary")
    monkeypatch.setattr(api.boto3, "resource", lambda service: Resource())
    monkeypatch.setattr(api, "EventStore", lambda table: Store())
    request = {"routeKey": "POST /api/v1/integrations/leetcode/sync", "requestContext": {"authorizer": {"jwt": {"claims": {"sub": "other"}}}}}
    assert api.handler(request, None)["statusCode"] == 403
    request["requestContext"]["authorizer"]["jwt"]["claims"]["sub"] = "owner"
    def unavailable(*args, **kwargs): raise LeetCodeError("provider failed")
    monkeypatch.setattr(api, "sync_leetcode", unavailable)
    result = api.handler(request, None)
    assert result["statusCode"] == 502
    assert json.loads(result["body"]) == {"error": "leetcode_unavailable"}


def test_yesterday_summary_keeps_github_events_separate_from_leetcode_calendar(monkeypatch):
    import importlib
    import json
    api = importlib.import_module("lifelog.handler")
    class Resource:
        def Table(self, name): return object()
    class Store:
        def get_integration(self, owner_id, source): return {}
        def list_between(self, owner_id, start, end, limit, visible_sources):
            return [{"source": "github", "timestamp": "2026-12-17T12:00:00Z"},
                    {"source": "manual", "timestamp": "2026-12-17T13:00:00Z"}]
        def get_leetcode_snapshot(self, owner_id):
            return {"totalSolved": 331, "dailySubmissions": {"2026-12-17": 1}, "syncedAt": "2026-12-18T12:00:00Z"}
        def get_health_day(self, owner_id, day): return None
    monkeypatch.setenv("OWNER_SUB", "owner")
    monkeypatch.setenv("EVENTS_TABLE", "test-table")
    monkeypatch.setattr(api.boto3, "resource", lambda service: Resource())
    monkeypatch.setattr(api, "EventStore", lambda table: Store())
    monkeypatch.setattr(api, "yesterday_window", lambda now, zone: ("2026-12-17", None, None))
    request = {"routeKey": "GET /api/v1/feed/yesterday", "requestContext": {"authorizer": {"jwt": {"claims": {"sub": "owner"}}}}}
    summary = json.loads(api.handler(request, None)["body"])["summary"]
    assert summary["githubPublicEvents"] == 1
    assert summary["leetcode"]["calendarSubmissions"] == 1
    assert summary["leetcode"]["totalSolved"] == 331


def test_today_feed_uses_owner_day_and_separate_leetcode_count(monkeypatch):
    import importlib
    import json
    api = importlib.import_module("lifelog.handler")
    class Resource:
        def Table(self, name): return object()
    class Store:
        def get_integration(self, owner_id, source): return {}
        def list_between(self, owner_id, start, end, limit, visible_sources):
            assert (start, end, limit) == ("start", "now", 101)
            return [{"source": "github", "id": "github-1"}]
        def get_leetcode_snapshot(self, owner_id):
            return {"totalSolved": 332, "dailySubmissions": {"2026-12-20": 2}, "syncedAt": "2026-12-20T01:00:00Z"}
        def get_health_day(self, owner_id, day): return None
    monkeypatch.setenv("OWNER_SUB", "owner")
    monkeypatch.setenv("EVENTS_TABLE", "test-table")
    monkeypatch.setattr(api.boto3, "resource", lambda service: Resource())
    monkeypatch.setattr(api, "EventStore", lambda table: Store())
    monkeypatch.setattr(api, "today_window", lambda now, zone: ("2026-12-20", "start", "now"))
    request = {"routeKey": "GET /api/v1/feed/today", "requestContext": {"authorizer": {"jwt": {"claims": {"sub": "owner"}}}}}
    body = json.loads(api.handler(request, None)["body"])
    assert body["date"] == "2026-12-20"
    assert body["summary"]["githubPublicEvents"] == 1
    assert body["summary"]["leetcode"]["calendarSubmissions"] == 2


def test_yesterday_reports_when_visible_event_limit_is_reached(monkeypatch):
    import importlib
    import json
    api = importlib.import_module("lifelog.handler")
    class Resource:
        def Table(self, name): return object()
    class Store:
        def get_integration(self, owner_id, source): return {}
        def list_between(self, owner_id, start, end, limit, visible_sources):
            assert limit == 101
            assert "github" in visible_sources
            return [{"source": "github", "category": "development", "timestamp": "2026-12-18T12:00:00Z", "id": str(i)}
                    for i in range(101)]
        def get_leetcode_snapshot(self, owner_id): return None
        def get_health_day(self, owner_id, day): return None
    monkeypatch.setenv("OWNER_SUB", "owner")
    monkeypatch.setenv("EVENTS_TABLE", "test-table")
    monkeypatch.setattr(api.boto3, "resource", lambda service: Resource())
    monkeypatch.setattr(api, "EventStore", lambda table: Store())
    monkeypatch.setattr(api, "yesterday_window", lambda now, zone: ("2026-12-18", None, None))
    request = {"routeKey": "GET /api/v1/feed/yesterday",
               "requestContext": {"authorizer": {"jwt": {"claims": {"sub": "owner"}}}}}
    body = json.loads(api.handler(request, None)["body"])
    assert len(body["events"]) == 100
    assert body["partial"] is True
    assert body["summary"]["githubPublicEvents"] == 100


@pytest.mark.parametrize("payload", [{}, {"visible": 1}, {"enabled": "false"}, {"other": True}, []])
def test_integration_patch_rejects_invalid_settings(payload):
    with pytest.raises(ValueError):
        validate_patch(payload)


def test_source_visibility_preserves_history_and_disabled_sync_is_blocked(monkeypatch):
    import importlib
    import json
    api = importlib.import_module("lifelog.handler")
    state = {"github": {}, "leetcode": {}, "manual": {}, "health_connect": {}}
    saved = [{"source": "github", "timestamp": "2026-12-17T12:00:00Z"}]
    class Resource:
        def Table(self, name): return object()
    class Store:
        def get_integration(self, owner_id, source): return state[source]
        def update_integration(self, owner_id, source, changes):
            state[source].update(changes)
            return state[source]
        def list_between(self, owner_id, start, end, limit, visible_sources):
            return [item for item in saved if item["source"] in visible_sources][:limit]
        def get_leetcode_snapshot(self, owner_id): return None
        def get_health_day(self, owner_id, day): return None
        def try_start_sync(self, *args): pytest.fail("disabled source must not sync")
    monkeypatch.setenv("OWNER_SUB", "owner")
    monkeypatch.setenv("EVENTS_TABLE", "test-table")
    monkeypatch.setattr(api.boto3, "resource", lambda service: Resource())
    monkeypatch.setattr(api, "EventStore", lambda table: Store())
    monkeypatch.setattr(api, "yesterday_window", lambda now, zone: ("2026-12-17", None, None))
    request = {"routeKey": "PATCH /api/v1/integrations/{source}", "pathParameters": {"source": "github"},
               "body": json.dumps({"visible": False, "enabled": False}),
               "requestContext": {"authorizer": {"jwt": {"claims": {"sub": "owner"}}}}}
    assert api.handler(request, None)["statusCode"] == 200
    request["routeKey"] = "POST /api/v1/integrations/github/sync"
    assert api.handler(request, None)["statusCode"] == 409
    request["routeKey"] = "GET /api/v1/feed/yesterday"
    body = json.loads(api.handler(request, None)["body"])
    assert body["events"] == []
    assert body["summary"]["githubPublicEvents"] == 0
    assert len(saved) == 1
    state["github"]["visible"] = True
    assert len(json.loads(api.handler(request, None)["body"])["events"]) == 1


def test_integrations_endpoint_marks_health_connect_unavailable(monkeypatch):
    import importlib
    import json
    api = importlib.import_module("lifelog.handler")
    class Resource:
        def Table(self, name): return object()
    class Store:
        def get_integration(self, owner_id, source): return {"lastSuccessAt": "2026-12-18T12:00:00Z"} if source == "github" else {}
    monkeypatch.setenv("OWNER_SUB", "owner")
    monkeypatch.setenv("EVENTS_TABLE", "test-table")
    monkeypatch.setattr(api.boto3, "resource", lambda service: Resource())
    monkeypatch.setattr(api, "EventStore", lambda table: Store())
    request = {"routeKey": "GET /api/v1/integrations", "requestContext": {"authorizer": {"jwt": {"claims": {"sub": "owner"}}}}}
    result = json.loads(api.handler(request, None)["body"])["integrations"]
    assert [item["source"] for item in result] == ["github", "leetcode", "manual", "health_connect"]
    assert result[0]["lastSyncAt"] == "2026-12-18T12:00:00Z"
    assert result[-1]["connected"] is False
    assert result[-1]["enabled"] is False


def test_health_day_validation_and_owner_scoped_upsert(monkeypatch):
    import importlib
    import json
    from lifelog.health_connect import validate_daily_aggregate
    api = importlib.import_module("lifelog.handler")
    day = datetime.now().astimezone().date().isoformat()
    payload = {"steps": 100, "distanceMeters": 50.25, "activeCaloriesKcal": None}
    assert validate_daily_aggregate(day, payload, "Asia/Kolkata")["steps"] == 100
    for invalid in (payload | {"steps": -1}, payload | {"steps": True},
                    payload | {"distanceMeters": -1}, payload | {"unexpected": 1},
                    {"steps": None, "distanceMeters": None, "activeCaloriesKcal": None}):
        with pytest.raises(ValueError):
            validate_daily_aggregate(day, invalid, "Asia/Kolkata")
    writes = {}
    class Resource:
        def Table(self, name): return object()
    class Store:
        def save_health_day(self, owner_id, aggregate, synced_at):
            writes[(owner_id, aggregate["date"])] = aggregate | {"syncedAt": synced_at}
        def get_health_day(self, owner_id, date): return writes.get((owner_id, date))
        def get_integration(self, owner_id, source): return {}
        def update_integration(self, owner_id, source, changes): return changes
        def record_sync(self, owner_id, source, synced_at): pass
    monkeypatch.setenv("OWNER_SUB", "owner")
    monkeypatch.setenv("EVENTS_TABLE", "test-table")
    monkeypatch.setattr(api.boto3, "resource", lambda service: Resource())
    monkeypatch.setattr(api, "EventStore", lambda table: Store())
    request = {"routeKey": "PUT /api/v1/integrations/health-connect/days/{day}",
               "pathParameters": {"day": day}, "body": json.dumps(payload),
               "requestContext": {"authorizer": {"jwt": {"claims": {"sub": "other"}}}}}
    assert api.handler(request, None)["statusCode"] == 403
    request["requestContext"]["authorizer"]["jwt"]["claims"]["sub"] = "owner"
    assert api.handler(request, None)["statusCode"] == 200
    request["body"] = json.dumps(payload | {"steps": 125})
    assert api.handler(request, None)["statusCode"] == 200
    assert len(writes) == 1
    assert writes[("owner", day)]["steps"] == 125


def test_uploaded_health_day_rolls_from_today_to_yesterday_at_owner_midnight(monkeypatch):
    import importlib
    import json
    from datetime import timedelta
    api = importlib.import_module("lifelog.handler")
    uploaded_day = "2026-12-19"
    saved = {"date": uploaded_day, "timezone": "Asia/Kolkata", "steps": 125,
             "distanceMeters": None, "activeCaloriesKcal": None, "syncedAt": "2026-12-19T12:00:00Z"}
    requested = []
    class Resource:
        def Table(self, name): return object()
    class Store:
        def get_integration(self, owner_id, source):
            return {"lastSuccessAt": "2026-12-19T12:00:00Z", "visible": True} if source == "health_connect" else {}
        def get_health_day(self, owner_id, day):
            requested.append((owner_id, day))
            return saved if day == uploaded_day else None
        def list_between(self, owner_id, start, end, limit, visible_sources): return []
        def get_leetcode_snapshot(self, owner_id): return None
    class Clock:
        instant = datetime(2026, 12, 19, 18, 29, 59, tzinfo=timezone.utc)
        @classmethod
        def now(cls, tz): return cls.instant.astimezone(tz)
    monkeypatch.setenv("OWNER_SUB", "owner")
    monkeypatch.setenv("EVENTS_TABLE", "test-table")
    monkeypatch.setattr(api.boto3, "resource", lambda service: Resource())
    monkeypatch.setattr(api, "EventStore", lambda table: Store())
    monkeypatch.setattr(api, "datetime", Clock)
    request = {"routeKey": "GET /api/v1/feed/yesterday",
               "requestContext": {"authorizer": {"jwt": {"claims": {"sub": "owner"}}}}}
    before = json.loads(api.handler(request, None)["body"])
    assert before["date"] == "2026-12-18"
    assert before["summary"]["healthConnect"] is None
    Clock.instant += timedelta(seconds=1)
    after = json.loads(api.handler(request, None)["body"])
    assert after["date"] == uploaded_day
    assert after["summary"]["healthConnect"]["steps"] == 125
    assert requested == [("owner", "2026-12-18"), ("owner", uploaded_day)]


def test_health_visibility_and_delete_are_owner_scoped(monkeypatch):
    import importlib
    import json
    api = importlib.import_module("lifelog.handler")
    state = {"lastSuccessAt": "2026-12-18T12:00:00Z", "enabled": True, "visible": False}
    deleted = []
    class Resource:
        def Table(self, name): return object()
    class Store:
        def get_integration(self, owner_id, source): return state if source == "health_connect" else {}
        def get_health_day(self, owner_id, day):
            return {"date": day, "timezone": "Asia/Kolkata", "steps": 100,
                    "distanceMeters": 50, "activeCaloriesKcal": 10, "syncedAt": "2026-12-18T12:00:00Z"}
        def list_between(self, owner_id, start, end, limit, visible_sources): return []
        def get_leetcode_snapshot(self, owner_id): return None
        def delete_health_data(self, owner_id): deleted.append(owner_id)
    monkeypatch.setenv("OWNER_SUB", "owner")
    monkeypatch.setenv("EVENTS_TABLE", "test-table")
    monkeypatch.setattr(api.boto3, "resource", lambda service: Resource())
    monkeypatch.setattr(api, "EventStore", lambda table: Store())
    monkeypatch.setattr(api, "yesterday_window", lambda now, zone: ("2026-12-18", None, None))
    request = {"routeKey": "GET /api/v1/feed/yesterday",
               "requestContext": {"authorizer": {"jwt": {"claims": {"sub": "owner"}}}}}
    assert json.loads(api.handler(request, None)["body"])["summary"]["healthConnect"] is None
    state["visible"] = True
    assert json.loads(api.handler(request, None)["body"])["summary"]["healthConnect"]["steps"] == 100
    request["routeKey"] = "DELETE /api/v1/integrations/health-connect"
    request["requestContext"]["authorizer"]["jwt"]["claims"]["sub"] = "other"
    assert api.handler(request, None)["statusCode"] == 403
    assert deleted == []
    request["requestContext"]["authorizer"]["jwt"]["claims"]["sub"] = "owner"
    assert api.handler(request, None)["statusCode"] == 200
    assert deleted == ["owner"]


def test_today_health_reads_only_owner_day_and_respects_visibility(monkeypatch):
    import importlib
    import json
    from zoneinfo import ZoneInfo
    api = importlib.import_module("lifelog.handler")
    today = datetime.now(ZoneInfo("Asia/Kolkata")).date().isoformat()
    state = {"lastSuccessAt": "2026-12-19T12:00:00Z", "visible": True}
    reads = []
    class Resource:
        def Table(self, name): return object()
    class Store:
        def get_integration(self, owner_id, source): return state
        def get_health_day(self, owner_id, day):
            reads.append((owner_id, day))
            return {"date": day, "timezone": "Asia/Kolkata", "steps": 100,
                    "distanceMeters": None, "activeCaloriesKcal": None, "syncedAt": "2026-12-19T12:00:00Z"}
    monkeypatch.setenv("OWNER_SUB", "owner")
    monkeypatch.setenv("EVENTS_TABLE", "test-table")
    monkeypatch.setattr(api.boto3, "resource", lambda service: Resource())
    monkeypatch.setattr(api, "EventStore", lambda table: Store())
    request = {"routeKey": "GET /api/v1/integrations/health-connect/today",
               "requestContext": {"authorizer": {"jwt": {"claims": {"sub": "other"}}}}}
    assert api.handler(request, None)["statusCode"] == 403
    assert reads == []
    request["requestContext"]["authorizer"]["jwt"]["claims"]["sub"] = "owner"
    body = json.loads(api.handler(request, None)["body"])
    assert body["date"] == today
    assert body["aggregate"]["steps"] == 100
    assert reads == [("owner", today)]
    state["visible"] = False
    assert json.loads(api.handler(request, None)["body"])["aggregate"] is None
    assert len(reads) == 1
