import json
import time
from datetime import datetime
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from .dates import utc_iso
from .models import LifeEvent


class GitHubError(Exception):
    pass


def fetch_public_events(username: str, opener=urlopen, sleeper=time.sleep) -> list[dict]:
    request = Request(
        f"https://api.github.com/users/{username}/events/public?per_page=100",
        headers={"Accept": "application/vnd.github+json", "User-Agent": "lifelog-winterhacks"},
    )
    for attempt in range(3):
        try:
            with opener(request, timeout=10) as response:
                payload = json.load(response)
                if not isinstance(payload, list):
                    raise ValueError("Unexpected GitHub response")
                return payload
        except HTTPError as exc:
            if exc.code not in {500, 502, 503, 504} or attempt == 2:
                raise GitHubError("GitHub public events could not be loaded") from exc
        except (URLError, TimeoutError) as exc:
            if attempt == 2:
                raise GitHubError("GitHub public events could not be loaded") from exc
        except ValueError as exc:
            raise GitHubError("GitHub public events could not be loaded") from exc
        sleeper(2 ** attempt)
    raise GitHubError("GitHub public events could not be loaded")


def normalize(raw: dict, owner_id: str, username: str) -> LifeEvent:
    event_id = str(raw["id"])
    event_type = raw["type"]
    repo = raw["repo"]["name"]
    timestamp = utc_iso(datetime.fromisoformat(raw["created_at"].replace("Z", "+00:00")))
    if event_type == "PushEvent":
        title = f"Pushed to {repo}"
    elif event_type == "PullRequestEvent":
        title = f"Pull request activity in {repo}"
    elif event_type == "IssuesEvent":
        title = f"Issue activity in {repo}"
    else:
        title = f"{event_type.removesuffix('Event')} in {repo}"
    return LifeEvent(
        id=f"github:{username}:{event_id}", ownerId=owner_id, source="github",
        category="development", type=event_type, title=title, timestamp=timestamp,
        metadata={"repository": repo, "githubEventId": event_id},
    )
