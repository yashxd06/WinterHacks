# LIFELOG progress

Updated: 2026-12-19

## Verified locally

- Repository initialized and first commit pushed to `yashxd06/WinterHacks` (`30b405b`).
- GitHub public-events adapter fetched one real event from `yashxd06` during local verification. This does not prove yesterday had an event.
- Canonical event normalization, UTC timestamps, timezone-aware Yesterday and Monday-to-current-time windows, and idempotent write logic are implemented.
- Yesterday and current-week API routes, SAM template, and basic React views are implemented locally.
- Manual activity creation is implemented locally in the API and React form. Update and delete are pending.
- Phase 2 LeetCode adapter, authenticated sync route, and separate frontend control are implemented locally. A real public request confirmed `RitvikBinary` exists and currently returns zero recent accepted submissions without API errors. The adapter does not infer full history or streaks.
- Phase 1 local verification: 17 backend tests, frontend production build, SAM lint, and SAM build passed on 2026-12-18. Phase 2 verification is recorded below.
- Phase 2 local verification: 21 backend tests, frontend production build, SAM lint, and SAM build passed on 2026-12-18.
- Phase 2 source settings API and UI are implemented locally: owner-scoped enabled/visible flags, source status, hidden-history preservation, disabled-sync checks, and an explicit unconnected Health Connect state. The owner replaced Strava with Health Connect; an Android companion and data upload are not implemented.
- Source settings local gate: 30 backend tests, frontend production build, SAM lint, and SAM build passed on 2026-12-19.

## Verified on AWS

- A $20 monthly Budget with 50%, 80%, and 100% notifications was confirmed before deployment.
- The corrected `lifelog-phase1` CloudFormation stack reached `CREATE_COMPLETE` in `ap-southeast-2`; Cognito uses Lite, the HTTP API has a JWT authorizer, and logs retain seven days.
- The [Amplify app](https://main.d17pglftx3zvyo.amplifyapp.com/) returned `200` after a successful manual static deployment. API CORS preflight accepted that exact origin.
- `GET /api/v1/health` returned `200`; unauthenticated Yesterday and week requests returned `401`.
- An internal Lambda sync fetched and stored one real public GitHub event. After the cooldown, a repeat sync inserted zero duplicates. The event is dated 2026-08-07, so the current Yesterday and week handlers accurately return zero events.
- The owner reached the signed-in app and reported Yesterday and This week looked fine, but Sync GitHub showed a generic `429`. The deployed backend now returns the remaining cooldown seconds (54 seconds observed on an immediate retry), and the hosted frontend now serves a countdown message. Owner retest of that UI is pending.
- The owner subsequently confirmed GitHub sync works in the hosted app.
- Phase 2 stack update reached `UPDATE_COMPLETE`. Internal Lambda LeetCode sync returned `200` with `fetched: 0` and no provider errors for `RitvikBinary`; an unauthenticated request to the new API route returned `401`. Amplify job succeeded, and the hosted bundle contains the LeetCode sync control. A zero result describes only the public recent accepted submission window.
- Follow-up investigation found the recent accepted and recent all-submission lists both empty while the same public profile returned 331 distinct problems solved and one calendar submission on 2026-12-17. The first LeetCode UI therefore understated activity. The adapter now stores a calendar/solved snapshot and the Yesterday API returns the distinct source summaries.
- The corrected Lambda sync returned `totalSolved: 331` and `yesterdaySubmissions: 1` for `2026-12-17`, and the deployed Yesterday handler read those stored values alongside `githubPublicEvents: 0`. Daily calendar submissions are not daily distinct problems solved. The public recent accepted list remains empty, so no individual LeetCode event is claimed.
- Source settings stack update reached `UPDATE_COMPLETE`. An internal owner-scoped read returned GitHub, LeetCode, and manual enabled/visible and Health Connect unconnected. Unauthenticated `GET /api/v1/integrations` returned `401`; PATCH CORS preflight from the hosted origin returned `204` with PATCH allowed. Amplify deployment succeeded and the hosted bundle includes source settings and the Health Connect unavailable message.
- A deployed internal PATCH of manual visibility to its existing `true` value returned `200` with manual still enabled and visible. This verified the write route without changing the owner's current behavior.

## Pending verification

- The owner confirmed the Android Today diagnostic returns real steps, distance, and active calories. Earlier Health Connect days remain empty because Samsung Health began sharing only afterward. Android version 0.2.0 now builds with Cognito authorization code and PKCE, manual upload of Today or Yesterday, and in-memory tokens. The owner must install and test this APK; no phone upload has been verified yet.
- The existing stack reached `UPDATE_COMPLETE` after adding the Android callback to the existing public Cognito client and adding owner-scoped health upload/delete routes to the existing API and table. The Amplify manual deployment succeeded. Unauthenticated PUT and DELETE returned `401`; the health route and hosted page returned `200`. No health data was uploaded during deployment checks. The new routes' authenticated device behavior remains unverified.
- Local gate for this slice: 32 backend tests, frontend production build, Android debug APK build, and SAM lint/build passed. The APK manifest requests the three Health Connect read permissions and internet access.

- Install version 0.2.0 on the Samsung S25, sign in through Cognito, upload a day with real Health Connect records, repeat the upload, and verify the hosted source status and Yesterday totals on the following day. The device upload and deletion path have not been tested end to end.
- Verify the corrected LeetCode counts and manual activity creation in an authenticated browser session. The owner already confirmed source settings work in the browser.
- No current GitHub event exists for yesterday or this week. Do not fabricate one to satisfy the demo; use a real later event or clearly labeled manual activity to demonstrate the views.
- Only then close the Phase 1 gate and describe the application as live.

## Temporary work order

1. Finish signed-in verification and record any browser errors.
2. Close the Phase 1 gate only after authenticated data reaches the hosted frontend.
3. Continue small source milestones. Manual update/delete and LeetCode remain pending.
4. Continue product and submission work in the four-phase plan.

The API and frontend are deployed. The full signed-in Phase 1 gate remains open.
