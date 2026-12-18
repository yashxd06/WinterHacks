import json
import os
import time
from datetime import datetime, timezone

import boto3

from .dates import week_window, yesterday_window
from .github import GitHubError
from .leetcode import LeetCodeError
from .manual import create_manual_event
from .store import EventStore
from .sync import sync_github, sync_leetcode
from .stats import week_stats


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
    if route == "GET /api/v1/feed/yesterday":
        day, start, end = yesterday_window(datetime.now(timezone.utc), os.environ.get("OWNER_TIMEZONE", "Asia/Kolkata"))
        events = store.list_between(claims["sub"], start, end)
        snapshot = store.get_leetcode_snapshot(claims["sub"])
        leetcode = None if snapshot is None else {
            "calendarSubmissions": int(snapshot.get("dailySubmissions", {}).get(day, 0)),
            "totalSolved": int(snapshot["totalSolved"]), "syncedAt": snapshot["syncedAt"],
        }
        return reply(200, {"date": day, "timezone": os.environ.get("OWNER_TIMEZONE", "Asia/Kolkata"),
                           "events": events, "limit": 100,
                           "summary": {"githubPublicEvents": sum(item["source"] == "github" for item in events),
                                       "leetcode": leetcode}})
    if route == "GET /api/v1/stats/week":
        zone = os.environ.get("OWNER_TIMEZONE", "Asia/Kolkata")
        week_start, start, end = week_window(datetime.now(timezone.utc), zone)
        events = store.list_between(claims["sub"], start, end, limit=1001)
        return reply(200, {"weekStart": week_start, "timezone": zone, "through": end.isoformat().replace("+00:00", "Z"), **week_stats(events[:1000], zone), "limit": 1000, "partial": len(events) > 1000})
    if route == "POST /api/v1/integrations/github/sync":
        allowed, retry_after = store.try_start_sync(claims["sub"], "github", int(time.time()))
        if not allowed:
            return reply(429, {"error": "sync_cooldown", "retryAfterSeconds": retry_after})
        try:
            result = sync_github(store, claims["sub"], os.environ["GITHUB_USERNAME"])
        except GitHubError:
            return reply(502, {"error": "github_unavailable"})
        return reply(200, result)
    if route == "POST /api/v1/integrations/leetcode/sync":
        allowed, retry_after = store.try_start_sync(claims["sub"], "leetcode", int(time.time()))
        if not allowed:
            return reply(429, {"error": "sync_cooldown", "retryAfterSeconds": retry_after})
        try:
            result = sync_leetcode(store, claims["sub"], os.environ["LEETCODE_USERNAME"],
                                   timezone_name=os.environ.get("OWNER_TIMEZONE", "Asia/Kolkata"))
        except LeetCodeError:
            return reply(502, {"error": "leetcode_unavailable"})
        return reply(200, result)
    if route == "POST /api/v1/events":
        try:
            payload = json.loads(event.get("body") or "")
            manual_event = create_manual_event(payload, claims["sub"])
        except (json.JSONDecodeError, ValueError) as exc:
            return reply(400, {"error": str(exc)})
        store.put_if_new(manual_event)
        return reply(201, {"event": manual_event.to_dict()})
    return reply(404, {"error": "not_found"})
