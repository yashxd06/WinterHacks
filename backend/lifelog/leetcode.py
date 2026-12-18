"""Public, limited LeetCode accepted-submission adapter."""

import json
from datetime import datetime, timezone
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from .models import LifeEvent


class LeetCodeError(Exception):
    pass


QUERY = "query recentAcSubmissions($username: String!, $limit: Int!) { recentAcSubmissionList(username: $username, limit: $limit) { id title titleSlug timestamp } }"


def fetch_recent_accepted(username: str, opener=urlopen) -> list[dict]:
    payload = json.dumps({"query": QUERY, "variables": {"username": username, "limit": 20}}).encode()
    request = Request("https://leetcode.com/graphql", payload, {
        "Content-Type": "application/json",
        "User-Agent": "LIFELOG-hackathon/1.0",
        "Referer": "https://leetcode.com/",
    })
    try:
        with opener(request, timeout=10) as response:
            result = json.load(response)
    except (HTTPError, URLError, TimeoutError, ValueError, OSError) as exc:
        raise LeetCodeError("LeetCode request failed") from exc
    if not isinstance(result, dict) or result.get("errors"):
        raise LeetCodeError("LeetCode returned an error")
    submissions = result.get("data", {}).get("recentAcSubmissionList")
    if not isinstance(submissions, list):
        raise LeetCodeError("LeetCode response did not include recent submissions")
    return submissions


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
