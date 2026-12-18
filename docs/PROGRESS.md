# LIFELOG progress

Updated: 2026-12-18

## Verified locally

- Repository initialized and first commit pushed to `yashxd06/WinterHacks` (`30b405b`).
- GitHub public-events adapter fetched one real event from `yashxd06` during local verification. This does not prove yesterday had an event.
- Canonical event normalization, UTC timestamps, timezone-aware Yesterday and Monday-to-current-time windows, and idempotent write logic are implemented.
- Yesterday and current-week API routes, SAM template, and basic React views are implemented locally.
- Manual activity creation is implemented locally in the API and React form. Update and delete are pending.
- Latest local verification: 16 backend tests, frontend production build, SAM lint, and SAM build passed on 2026-12-18.

## Verified on AWS

- A $20 monthly Budget with 50%, 80%, and 100% notifications was confirmed before deployment.
- The corrected `lifelog-phase1` CloudFormation stack reached `CREATE_COMPLETE` in `ap-southeast-2`; Cognito uses Lite, the HTTP API has a JWT authorizer, and logs retain seven days.
- The [Amplify app](https://main.d17pglftx3zvyo.amplifyapp.com/) returned `200` after a successful manual static deployment. API CORS preflight accepted that exact origin.
- `GET /api/v1/health` returned `200`; unauthenticated Yesterday and week requests returned `401`.
- An internal Lambda sync fetched and stored one real public GitHub event. After the cooldown, a repeat sync inserted zero duplicates. The event is dated 2026-08-07, so the current Yesterday and week handlers accurately return zero events.

## Pending verification

- Verify Cognito sign-in and authenticated Yesterday, week, sync, and manual-create calls through API Gateway from the hosted frontend. Browser automation was unavailable on this Windows session; the owner is checking the signed-in flow directly.
- No current GitHub event exists for yesterday or this week. Do not fabricate one to satisfy the demo; use a real later event or clearly labeled manual activity to demonstrate the views.
- Only then close the Phase 1 gate and describe the application as live.

## Temporary work order

1. Finish signed-in verification and record any browser errors.
2. Close the Phase 1 gate only after authenticated data reaches the hosted frontend.
3. Continue small source milestones. Manual update/delete and LeetCode remain pending.
4. Continue product and submission work in the four-phase plan.

The API and frontend are deployed. The full signed-in Phase 1 gate remains open.
