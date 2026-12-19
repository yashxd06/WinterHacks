import json
import os
import time
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

import boto3

from .dates import today_window, week_window, yesterday_window
from .github import GitHubError
from .health_connect import health_settings, public_aggregate, validate_daily_aggregate
from .integrations import SOURCES, settings_for, validate_patch
from .leetcode import LeetCodeError
from .manual import ManualNotFound, create_manual_event, manual_identity, validate_manual_patch
from .store import EventStore
from .sync import sync_github, sync_leetcode
from .stats import leetcode_week, week_stats


def reply(status: int, body: dict) -> dict:
    return {"statusCode": status, "headers": {"Content-Type": "application/json"}, "body": json.dumps(body)}


def handler(event, context):
    route = event.get("routeKey", "")
    if route == "GET /api/v1/health":
        return reply(200, {"status": "ok"})
    claims = event.get("requestContext", {}).get("authorizer", {}).get("jwt", {}).get("claims", {})
    if claims.get("sub") != os.environ["OWNER_SUB"]:
        return reply(403, {"error": "forbidden"})
    store = EventStore(boto3.resource("dynamodb").Table(os.environ["EVENTS_TABLE"]))
    if route == "GET /api/v1/integrations":
        integrations = [settings_for(source, store.get_integration(claims["sub"], source)) for source in SOURCES]
        integrations.append(health_settings(store.get_integration(claims["sub"], "health_connect")))
        return reply(200, {"integrations": integrations})
    if route == "GET /api/v1/integrations/health-connect/today":
        zone = os.environ.get("OWNER_TIMEZONE", "Asia/Kolkata")
        day = datetime.now(ZoneInfo(zone)).date().isoformat()
        visible = health_settings(store.get_integration(claims["sub"], "health_connect"))["visible"]
        aggregate = public_aggregate(store.get_health_day(claims["sub"], day)) if visible else None
        return reply(200, {"date": day, "timezone": zone, "aggregate": aggregate})
    if route == "PUT /api/v1/integrations/health-connect/days/{day}":
        health_state = health_settings(store.get_integration(claims["sub"], "health_connect"))
        if health_state["connected"] and not health_state["enabled"]:
            return reply(409, {"error": "source_disabled"})
        day = (event.get("pathParameters") or {}).get("day", "")
        try:
            aggregate = validate_daily_aggregate(day, json.loads(event.get("body") or ""),
                                                 os.environ.get("OWNER_TIMEZONE", "Asia/Kolkata"))
        except (json.JSONDecodeError, ValueError) as exc:
            return reply(400, {"error": str(exc)})
        synced_at = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
        store.save_health_day(claims["sub"], aggregate, synced_at)
        if not health_state["connected"]:
            store.update_integration(claims["sub"], "health_connect", {"enabled": True, "visible": True})
        store.record_sync(claims["sub"], "health_connect", synced_at)
        return reply(200, {"aggregate": public_aggregate(aggregate | {"syncedAt": synced_at})})
    if route == "DELETE /api/v1/integrations/health-connect":
        store.delete_health_data(claims["sub"])
        return reply(200, {"deleted": True})
    if route == "PATCH /api/v1/integrations/{source}":
        source = (event.get("pathParameters") or {}).get("source", "")
        if source not in SOURCES and source != "health_connect":
            return reply(404, {"error": "unsupported_source"})
        if source == "health_connect" and not health_settings(store.get_integration(claims["sub"], source))["connected"]:
            return reply(409, {"error": "source_not_connected"})
        try:
            changes = validate_patch(json.loads(event.get("body") or ""))
        except (json.JSONDecodeError, ValueError) as exc:
            return reply(400, {"error": str(exc)})
        stored = store.update_integration(claims["sub"], source, changes)
        return reply(200, {"integration": health_settings(stored) if source == "health_connect" else settings_for(source, stored)})
    if route in ("GET /api/v1/feed/yesterday", "GET /api/v1/feed/today"):
        zone = os.environ.get("OWNER_TIMEZONE", "Asia/Kolkata")
        window = today_window if route.endswith("/today") else yesterday_window
        day, start, end = window(datetime.now(timezone.utc), zone)
        visible = {source for source in SOURCES
                   if settings_for(source, store.get_integration(claims["sub"], source))["visible"]}
        matching = store.list_between(claims["sub"], start, end, limit=101, visible_sources=visible)
        events = matching[:100]
        snapshot = store.get_leetcode_snapshot(claims["sub"]) if "leetcode" in visible else None
        leetcode = None if snapshot is None else {
            "calendarSubmissions": int(snapshot.get("dailySubmissions", {}).get(day, 0)),
            "totalSolved": int(snapshot["totalSolved"]), "syncedAt": snapshot["syncedAt"],
        }
        health_state = health_settings(store.get_integration(claims["sub"], "health_connect"))
        health = public_aggregate(store.get_health_day(claims["sub"], day)) if health_state["visible"] else None
        return reply(200, {"date": day, "timezone": zone,
                           "events": events, "limit": 100, "partial": len(matching) > 100,
                           "summary": {"githubPublicEvents": sum(item["source"] == "github" for item in events),
                                       "leetcode": leetcode, "healthConnect": health}})
    if route == "GET /api/v1/stats/week":
        zone = os.environ.get("OWNER_TIMEZONE", "Asia/Kolkata")
        now = datetime.now(timezone.utc)
        week_start, start, end = week_window(now, zone)
        today = now.astimezone(ZoneInfo(zone)).date().isoformat()
        visible = {source for source in SOURCES
                   if settings_for(source, store.get_integration(claims["sub"], source))["visible"]}
        events = store.list_between(claims["sub"], start, end, limit=1001, visible_sources=visible)
        leetcode = leetcode_week(store.get_leetcode_snapshot(claims["sub"]) if "leetcode" in visible else None,
                                 week_start, today)
        health_visible = health_settings(store.get_integration(claims["sub"], "health_connect"))["visible"]
        health_days = [public_aggregate(item) for item in store.list_health_days(claims["sub"], week_start, today)] if health_visible else []
        return reply(200, {"weekStart": week_start, "timezone": zone, "through": end.isoformat().replace("+00:00", "Z"),
                           **week_stats(events[:1000], zone), "limit": 1000, "partial": len(events) > 1000,
                           "leetcode": leetcode, "healthConnectDays": health_days})
    if route == "GET /api/v1/events/manual/recent":
        _, start, end = week_window(datetime.now(timezone.utc), os.environ.get("OWNER_TIMEZONE", "Asia/Kolkata"))
        matching = store.list_between(claims["sub"], start, end, limit=101, visible_sources={"manual"})
        return reply(200, {"events": matching[:100], "limit": 100, "partial": len(matching) > 100})
    if route == "PATCH /api/v1/events/manual/{id}":
        event_id = (event.get("pathParameters") or {}).get("id", "")
        try:
            timestamp, changes = validate_manual_patch(json.loads(event.get("body") or ""))
            manual_identity(claims["sub"], event_id, timestamp)
        except (json.JSONDecodeError, ValueError) as exc:
            return reply(400, {"error": str(exc)})
        try:
            updated = store.update_manual_event(claims["sub"], event_id, timestamp, changes)
        except ManualNotFound:
            return reply(404, {"error": "manual_event_not_found"})
        return reply(200, {"event": updated})
    if route == "DELETE /api/v1/events/manual/{id}":
        event_id = (event.get("pathParameters") or {}).get("id", "")
        timestamp = (event.get("queryStringParameters") or {}).get("timestamp", "")
        try:
            manual_identity(claims["sub"], event_id, timestamp)
        except ValueError as exc:
            return reply(400, {"error": str(exc)})
        try:
            store.delete_manual_event(claims["sub"], event_id, timestamp)
        except ManualNotFound:
            return reply(404, {"error": "manual_event_not_found"})
        return reply(200, {"deleted": True})
    if route == "POST /api/v1/integrations/github/sync":
        if not settings_for("github", store.get_integration(claims["sub"], "github"))["enabled"]:
            return reply(409, {"error": "source_disabled"})
        allowed, retry_after = store.try_start_sync(claims["sub"], "github", int(time.time()))
        if not allowed:
            return reply(429, {"error": "sync_cooldown", "retryAfterSeconds": retry_after})
        try:
            result = sync_github(store, claims["sub"], os.environ["GITHUB_USERNAME"])
        except GitHubError:
            store.record_sync(claims["sub"], "github", datetime.now(timezone.utc).isoformat(), "github_unavailable")
            return reply(502, {"error": "github_unavailable"})
        store.record_sync(claims["sub"], "github", datetime.now(timezone.utc).isoformat())
        return reply(200, result)
    if route == "POST /api/v1/integrations/leetcode/sync":
        if not settings_for("leetcode", store.get_integration(claims["sub"], "leetcode"))["enabled"]:
            return reply(409, {"error": "source_disabled"})
        allowed, retry_after = store.try_start_sync(claims["sub"], "leetcode", int(time.time()))
        if not allowed:
            return reply(429, {"error": "sync_cooldown", "retryAfterSeconds": retry_after})
        try:
            result = sync_leetcode(store, claims["sub"], os.environ["LEETCODE_USERNAME"],
                                   timezone_name=os.environ.get("OWNER_TIMEZONE", "Asia/Kolkata"))
        except LeetCodeError:
            store.record_sync(claims["sub"], "leetcode", datetime.now(timezone.utc).isoformat(), "leetcode_unavailable")
            return reply(502, {"error": "leetcode_unavailable"})
        store.record_sync(claims["sub"], "leetcode", datetime.now(timezone.utc).isoformat())
        return reply(200, result)
    if route == "POST /api/v1/events":
        if not settings_for("manual", store.get_integration(claims["sub"], "manual"))["enabled"]:
            return reply(409, {"error": "source_disabled"})
        try:
            payload = json.loads(event.get("body") or "")
            manual_event = create_manual_event(payload, claims["sub"])
        except (json.JSONDecodeError, ValueError) as exc:
            return reply(400, {"error": str(exc)})
        store.put_if_new(manual_event)
        return reply(201, {"event": manual_event.to_dict()})
    return reply(404, {"error": "not_found"})
