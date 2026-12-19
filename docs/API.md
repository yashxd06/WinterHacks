# LIFELOG API v1

Base URL: `https://2w9zbqto91.execute-api.ap-southeast-2.amazonaws.com`

All routes below except `GET /api/v1/health` require a Cognito access token in `Authorization: Bearer <token>`. API Gateway verifies the JWT, and Lambda requires the configured owner's `sub`. An unauthenticated request returns `401`; a valid token for a different user returns `403`. The web and Android clients use authorization code with PKCE. Do not put tokens in source files, screenshots, or command history.

Responses are JSON. Date-only values use the owner's `Asia/Kolkata` calendar unless noted. Event timestamps and `syncedAt` values use UTC. `null` means unavailable or not uploaded; zero is a measured or reported count.

## Read routes

| Method and path | Response | Notes |
| --- | --- | --- |
| `GET /api/v1/health` | `{ "status": "ok" }` | Public service status; no personal data. |
| `GET /api/v1/feed/today` | `date`, `timezone`, `events`, `limit`, `partial`, `summary` | Current owner-calendar day through request time. Uses the same 100 visible-event cap and separate GitHub, LeetCode, and Health Connect summary semantics as Yesterday. Values reflect the last source sync or upload. |
| `GET /api/v1/integrations` | `{ "integrations": [...] }` | Each source has `connected`, `enabled`, `visible`, `lastSyncAt`, `lastAttemptAt`, and `lastError`. Health Connect stays unconnected until its first upload. |
| `GET /api/v1/feed/yesterday` | `date`, `timezone`, `events`, `limit`, `partial`, `summary` | Yesterday is the prior calendar day in the owner timezone. Events are chronological, up to 100 visible items. `partial` is true when more visible events exist; counts derived from `events`, including `summary.githubPublicEvents`, then cover only the returned items. `summary.leetcode` has `calendarSubmissions`, lifetime `totalSolved`, and `syncedAt`; `summary.healthConnect` has the uploaded daily aggregate or `null`. Hidden sources are omitted before the limit is applied. |
| `GET /api/v1/stats/week` | `weekStart`, `timezone`, `through`, `eventCount`, `eventsBySource`, `eventsByCategory`, `eventsByDay`, `limit`, `partial`, `leetcode`, `healthConnectDays` | Monday through the current instant. `eventCount` covers individual events only, capped at 1,000; `partial` signals the cap. LeetCode calendar submissions and Health Connect daily aggregates are separate. A New Year sync fetches both calendar years; `leetcode.partialCalendar` flags an older snapshot that still lacks a needed year. Today's health upload may be incomplete. |
| `GET /api/v1/integrations/health-connect/today` | `date`, `timezone`, `aggregate` | Returns the saved current-day aggregate, or `null` if absent or hidden. It does not read the phone directly. |
| `GET /api/v1/events/manual/recent` | `events`, `limit`, `partial` | Up to 100 of the owner's manual events from Monday through the current instant. Includes manual events even when that source is hidden, so they remain manageable. `partial` means more exist. |

An event includes `id`, `ownerId`, `source`, `category`, `type`, `title`, UTC `timestamp`, and minimal `metadata`; `description` is optional. GitHub push events are push events, not commit counts. LeetCode calendar submissions include all outcomes and are not distinct problems solved. Health Connect aggregates use steps, metres, and **active** kilocalories; they are not individual events.

## Write routes

| Method and path | Request | Success and limits |
| --- | --- | --- |
| `POST /api/v1/integrations/github/sync` | No body | `200` with `fetched`, `inserted`, `skippedInvalid`. Reads up to 100 recent public events; duplicate IDs are not inserted. |
| `POST /api/v1/integrations/leetcode/sync` | No body | `200` with recent accepted fetch/insert counts, `totalSolved`, `yesterdaySubmissions`, and `calendarDate`. The public recent accepted list may be empty while calendar counts exist. |
| `PATCH /api/v1/integrations/{source}` | JSON with `enabled` and/or `visible` booleans | `200` with updated integration. Supports GitHub, LeetCode, manual, and connected Health Connect. Hiding preserves stored data; disabling blocks new syncs or uploads. |
| `POST /api/v1/events` | JSON `title` (1–120 characters), `category` (`reading`, `entertainment`, or `other`), UTC `timestamp`; optional `description` (at most 500 characters) | `201` with created manual event. Future timestamps are rejected. |
| `PATCH /api/v1/events/manual/{id}` | JSON with the event's immutable canonical UTC `timestamp` and at least one of `title`, `category`, or `description` | `200` with updated event. Send `description: null` to clear it. Only the owner's manual event may be changed; missing or nonmanual events return `404`. Time changes require deleting and recreating the entry. |
| `DELETE /api/v1/events/manual/{id}` | Query parameter `timestamp` with the event's immutable canonical UTC timestamp | `200` with `{ "deleted": true }`. Only the owner's manual event may be removed; missing or nonmanual events return `404`. |
| `PUT /api/v1/integrations/health-connect/days/{day}` | JSON with **exactly** `steps`, `distanceMeters`, `activeCaloriesKcal`; each may be `null`, but at least one must have a value | `200` with saved aggregate. `day` is an ISO date from the last 30 owner-calendar days through today. Non-null steps are an integer 0–100,000; metres and active kcal are non-negative with at most two decimal places and caps of 500,000 and 20,000. Re-upload replaces that owner's day. The Android app reads Health Connect with permission and sends only these aggregates. |
| `DELETE /api/v1/integrations/health-connect` | No body | `200` with `{ "deleted": true }`. Deletes the owner's uploaded health-day records and Health Connect integration status. It does not revoke Android Health Connect permission; revoke that in Android settings. |

GitHub and LeetCode syncs have a 60-second cooldown. An early retry returns `429` with `retryAfterSeconds`. A disabled source returns `409` with `source_disabled`. Provider failures return `502` with a generic error code. Invalid JSON or values return `400`. The API does not expose credentials or provider tokens.

## Known limits

- GitHub public events can arrive late, and private activity is not available through this adapter.
- LeetCode public GraphQL is unofficial. Its calendar date may not align perfectly with the owner timezone, and its recent accepted list does not provide full submission history.
- The web app shows when it last checked the API and when each source last synced. Use **Refresh data** after a new upload or calendar-day change; this reads saved data and does not trigger provider sync.
- Health Connect data appears only after the Android app uploads it. An upload of Today appears in Yesterday on the following day. The API stores daily totals, not raw records or location.
- The current API is single-owner. The hosted app includes a read-only explorer for four GET routes after sign-in; it never displays the access token. This reference documents the full implemented route set.
- The Yesterday and week feeds currently expose a limit and partial flag rather than pagination. The UI warns when a count covers only returned events.
