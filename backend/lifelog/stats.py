from datetime import datetime
from zoneinfo import ZoneInfo


def week_stats(events: list[dict], timezone_name: str) -> dict:
    zone = ZoneInfo(timezone_name)
    sources: dict[str, int] = {}
    categories: dict[str, int] = {}
    days: dict[str, int] = {}
    for event in events:
        day = datetime.fromisoformat(event["timestamp"].replace("Z", "+00:00")).astimezone(zone).date().isoformat()
        source = event["source"]
        category = event["category"]
        sources[source] = sources.get(source, 0) + 1
        categories[category] = categories.get(category, 0) + 1
        days[day] = days.get(day, 0) + 1
    return {"eventCount": len(events), "eventsBySource": sources, "eventsByCategory": categories, "eventsByDay": dict(sorted(days.items()))}
