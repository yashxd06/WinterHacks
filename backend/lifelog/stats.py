from datetime import date, datetime, timedelta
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


def leetcode_week(snapshot: dict | None, monday: str, today: str) -> dict | None:
    if snapshot is None:
        return None
    start, end = date.fromisoformat(monday), date.fromisoformat(today)
    calendar = snapshot.get("dailySubmissions", {})
    daily = {}
    day = start
    while day <= end:
        daily[day.isoformat()] = int(calendar.get(day.isoformat(), 0))
        day += timedelta(days=1)
    return {"calendarSubmissions": sum(daily.values()), "dailySubmissions": daily,
            "totalSolved": int(snapshot["totalSolved"]), "syncedAt": snapshot["syncedAt"],
            "partialCalendar": start.year != end.year and not {start.year, end.year}.issubset(
                set(int(year) for year in snapshot.get("calendarYears", [])))}
