"""Public LeetCode profile adapter with distinct calendar and solved metrics."""

import json
from datetime import datetime, timezone
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from .models import LifeEvent


class LeetCodeError(Exception):
    pass


QUERY = """query publicActivity($username: String!, $year: Int!, $limit: Int!) {
  matchedUser(username: $username) {
    username
    submitStatsGlobal { acSubmissionNum { difficulty count } }
    userCalendar(year: $year) { submissionCalendar }
  }
  recentAcSubmissionList(username: $username, limit: $limit) {
    id title titleSlug timestamp
  }
}"""


def fetch_public_profile(username: str, year: int, opener=urlopen) -> dict:
    payload = json.dumps({"query": QUERY, "variables": {"username": username, "year": year, "limit": 20}}).encode()
    request = Request("https://leetcode.com/graphql", payload, {
        "Content-Type": "application/json",
        "User-Agent": "LIFELOG-hackathon/1.0",
        "Referer": "https://leetcode.com/",
    })
    try:
        with opener(request, timeout=10) as response:
            result = json.load(response)
        if not isinstance(result, dict) or result.get("errors"):
            raise ValueError("GraphQL error")
        data = result["data"]
        user = data["matchedUser"]
        if not isinstance(user, dict) or user["username"].lower() != username.lower():
            raise ValueError("profile unavailable")
        totals = user["submitStatsGlobal"]["acSubmissionNum"]
        solved = next(int(item["count"]) for item in totals if item["difficulty"] == "All")
        raw_calendar = json.loads(user["userCalendar"]["submissionCalendar"])
        if not isinstance(raw_calendar, dict) or solved < 0:
            raise ValueError("invalid profile values")
        calendar = {}
        for epoch_day, count in raw_calendar.items():
            day = datetime.fromtimestamp(int(epoch_day), timezone.utc).date().isoformat()
            daily_count = int(count)
            if daily_count < 0:
                raise ValueError("invalid calendar count")
            calendar[day] = daily_count
        recent = data["recentAcSubmissionList"]
        if not isinstance(recent, list):
            raise ValueError("recent list unavailable")
        return {"totalSolved": solved, "dailySubmissions": calendar, "recentAccepted": recent}
    except (HTTPError, URLError, TimeoutError, ValueError, KeyError, TypeError, StopIteration, OSError, OverflowError) as exc:
        raise LeetCodeError("LeetCode public profile unavailable") from exc


def normalize(raw: dict, owner_id: str, username: str) -> LifeEvent:
    submission_id = str(raw["id"])
    title = raw["title"]
    slug = raw["titleSlug"]
    if not submission_id or not isinstance(title, str) or not title.strip() or not isinstance(slug, str) or not slug:
        raise ValueError("invalid submission")
    timestamp = datetime.fromtimestamp(int(raw["timestamp"]), timezone.utc).isoformat().replace("+00:00", "Z")
    return LifeEvent(
        id=f"leetcode:{username}:{submission_id}", ownerId=owner_id,
        source="leetcode", category="coding", type="accepted_submission",
        title=f"Accepted {title.strip()}", timestamp=timestamp,
        metadata={"problemUrl": f"https://leetcode.com/problems/{slug}/"},
    )
