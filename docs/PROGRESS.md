# LIFELOG progress

Updated: 2026-12-20

## Phase 4 winter dashboard

Amplify job 33 matched Add activity, This week, and the Sources/manual dialogs to the Feed card surface. Manual entries now show their category before the title in the Feed and manual manager. The add form uses the current submission timestamp automatically and no longer exposes a date/time input. The production build and local synthetic signed-in browser checks passed across ten viewport widths. The hosted frontend bundle matched the tested build. Live account data was not used.

Amplify job 32 improved the Feed transition into This week. Add activity, Other activities and lifelog retain their DOM identity while moving and resizing, with readable counter-scaled text. Weekly content reveals in sequence, and reverse scrolling interrupts and reverses the same motion. Cached contour lines and batched snow drawing remove repeated tracing and per-particle glow work. Chrome synthetic signed-in checks covered controls and ten viewport sizes. A scroll timing run with snow and contours enabled reached a 14 ms 95th percentile frame interval with no layout passes during scrolling. The result was measured on desktop Chrome, so 60 fps on a specific phone remains unverified.

Amplify job 31 replaced the Feed's GitHub and LeetCode illustrations with an iced snowflake cookie and a campfire. Both use the existing 480 × 480 transparent WebP format. Codex verified the production build, hosted script and both image responses. Local Chrome checks used synthetic signed-in data at ten viewport widths.

Amplify job 30 updated the Feed cards with glass highlights, one-pixel gradient borders and a pointer-following light. The Three.js snowflake now has an open hexagonal center, also reflected in the weekly card and static fallback. Codex checked the production build, hosted script, glass CSS, and center transparency in the live WebGL renderer and fallback. Local synthetic signed-in Chrome checks covered ten viewport sizes, card opacity over contours, hover tracking, reduced motion and weekly transitions. Live account data was not used.

Amplify job 29 unified Home and Feed navigation, Manrope typography and interactive contours. The Feed card surfaces stay opaque during hover and the transition to This week. Codex verified the production build and hosted bundle. Live Chrome checks at 390 and 1440 px confirmed matching navigation bounds and heading styles. Local signed-in fixtures covered ten viewport widths, controls, reduced motion, hover response and identical pixels inside all seven cards with contours visible or hidden. The live signed-in Feed was not tested.

Amplify job 28 updated the Home tree and fallback. Codex reduced the branch and twig count from 1,335 to 623, modeled a flared root base, and added warm brown bark, snow on upper surfaces and small snow caps. The frontend build, local Chrome interaction checks and hosted bundle check passed. During the hosted moving brush test at 1440 × 860, the 95th percentile WebGL particle draw interval was 9.3 ms on one machine.

Amplify job 27 added the winter lake to the Feed hero with a darker overlay and a portrait crop. Home now has a broader, smoother trunk, stripe-free shading and a refreshed fallback and reflection. Codex checked responsive layouts, particle interactions, reduced motion and fallback rendering locally. The frontend build passed and the hosted bundle and assets were verified.

Amplify job 26 updated the Home tree with fewer, thicker branches and a new static fallback. The dissolve now uses 16,000 larger particles on desktop and 8,000 on compact screens. Lighting, depth and picking use one cached surface. Home snowfall uses two animated tiles. Feed retains its existing canvas. Codex verified the production build and hosted script. In Chrome at 1440 × 860, the hosted WebGL particle draw intervals measured 8.7 ms at the 95th percentile on stationary hover and 8.2 ms during a moving brush. These timings reflect one test device and measure draw submissions, not screen presentation.

Amplify job 25 published the Home landing page at #home. The default route stays on Feed. Home uses an original generated mountain lake background, a procedural Three.js frost tree with a surface particle brush, two interactive source illustrations, and a contour map behind the winter story. Codex used MengTo’s Hover Particle Dissolve, 3D Feature Objects and Interactive Topography skills. The project’s existing API and authentication flows are unchanged.

The production build passed. Local and hosted signed-out Chrome checks covered hovering over a gap, holding over the tree, reassembly, keyboard preview, touch emulation, feature rotation, story navigation, returning to Feed, seven viewport sizes, reduced motion and the static WebGL fallback. The hosted bundle matched the build. Chrome reported a missing favicon. The live signed-in counts were not verified.

Amplify job 24 deployed the redesigned Feed. Codex added shared navigation with the existing Cognito session, an empty Home route, a responsive 12-column grid, and a smoother six-arm snowflake. The GitHub, LeetCode, Health Connect and weekly card illustrations are pre-rendered WebP images. Three.js loads separately for the interactive hero. The weekly card appears in normal flow on smaller screens, when the board needs more room, or with reduced motion. No backend changes.

The production build passed. Vite flagged the lazy Three.js chunk at 550 kB minified (140 kB gzipped). Local Chrome checks used synthetic auth and API responses to exercise navigation, sign-in and sign-out, Sources, Today and Yesterday, refresh, manual creation, sync, week details, API explorer and reduced motion. Ten widths from 320 to 1920 px passed overflow checks. The live site served the expected bundle and four images. A clean Chrome session verified navigation, WebGL and the Cognito PKCE redirect. Live account data and the completed sign-in still need owner verification for this release.

Update: Falling snow particles, a frost layer on the hero lettering, and uneven snow caps on the daily and weekly cards are deployed in Amplify job 23. Local browser checks at 1280px and 390px passed without horizontal overflow. The particle canvas is passive and stops animating for reduced-motion users. The hosted page serves the new bundle; signed-in production interaction remains unverified.

Update: Amplify job 20 shipped a rounded, lightly translucent six-arm snowflake. Its idle turn now rotates around the horizontal axis, while pointer and keyboard controls still work. The dashboard card image was regenerated from this model. The frontend build and local 1280px/390px browser layouts passed, and Amplify served the new bundle. Signed-in production interaction remains to be checked.

Update: Amplify job 17 replaced the globe with a rotating Three.js snowflake, split headline and dark blue dashboard. Codex checked desktop and mobile layouts using local fixtures, built the frontend and verified the deployed script and crystal image returned 200. Signed-in live interactions remain unverified for job 17.

Codex built a Three.js snow globe and responsive daily and weekly cards. Local Chrome checks with synthetic responses covered 1280px and 390px layouts, switching to Yesterday and opening manual entry. Production build passed with a bundle size warning. Amplify job 16 succeeded and the hosted HTML referenced the new JavaScript bundle (HTTP 200). Signed-in production interactions remain unverified for this release.

## Today feed deployment

- Added a Today feed route and tab for stored GitHub public events and LeetCode calendar submissions. It applies the same source visibility and event cap as Yesterday and uses the owner timezone from midnight through request time.
- Local gate: 49 backend tests passed, frontend production build passed, and SAM validate/build passed. The existing stack reached `UPDATE_COMPLETE`, Amplify manual deployment job 15 succeeded, the new route returned `401` without authentication, and the hosted site returned `200`.
- The existing signed-in Chrome session loaded the new Today tab on 2026-12-20 just after midnight in Asia/Kolkata. It displayed the current date, zero GitHub public events, zero LeetCode calendar submissions, and the saved lifetime solved total without an error. A nonzero Today activity has not yet been observed live.

## Verified locally

- Repository initialized and first commit pushed to `yashxd06/WinterHacks` (`30b405b`).
- GitHub public-events adapter fetched one real event from `yashxd06` during local verification. This does not prove yesterday had an event.
- Canonical event normalization, UTC timestamps, timezone-aware Yesterday and Monday-to-current-time windows, and idempotent write logic are implemented.
- Yesterday and current-week API routes, SAM template, and basic React views are implemented locally.
- Manual activity creation, owner-only edit/delete, and a current-week management list are implemented in the API and React app.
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
- The owner reached the signed-in app and reported Yesterday and This week looked fine. The GitHub cooldown message was corrected and later verified by the owner.
- The owner subsequently confirmed GitHub sync works in the hosted app.
- Phase 2 stack update reached `UPDATE_COMPLETE`. Internal Lambda LeetCode sync returned `200` with `fetched: 0` and no provider errors for `RitvikBinary`; an unauthenticated request to the new API route returned `401`. Amplify job succeeded, and the hosted bundle contains the LeetCode sync control. A zero result describes only the public recent accepted submission window.
- Follow-up investigation found the recent accepted and recent all-submission lists both empty while the same public profile returned 331 distinct problems solved and one calendar submission on 2026-12-17. The first LeetCode UI therefore understated activity. The adapter now stores a calendar/solved snapshot and the Yesterday API returns the distinct source summaries.
- The corrected Lambda sync returned `totalSolved: 331` and `yesterdaySubmissions: 1` for `2026-12-17`, and the deployed Yesterday handler read those stored values alongside `githubPublicEvents: 0`. Daily calendar submissions are not daily distinct problems solved. The public recent accepted list remains empty, so no individual LeetCode event is claimed.
- Source settings stack update reached `UPDATE_COMPLETE`. An internal owner-scoped read returned GitHub, LeetCode, and manual enabled/visible and Health Connect unconnected. Unauthenticated `GET /api/v1/integrations` returned `401`; PATCH CORS preflight from the hosted origin returned `204` with PATCH allowed. Amplify deployment succeeded and the hosted bundle includes source settings and the Health Connect unavailable message.
- A deployed internal PATCH of manual visibility to its existing `true` value returned `200` with manual still enabled and visible. This verified the write route without changing the owner's current behavior.
- The owner supplied a signed-in browser screenshot showing four real GitHub public events in Yesterday after sync. This closes the Phase 1 end-to-end gate: real GitHub events reached the deployed frontend through AWS storage and API.
- The owner confirmed the hosted Today panel displays the Health Connect upload from the Samsung S25.
- The owner supplied signed-in screenshots showing two real manual reading activities: one on the previous day in Yesterday and both in This week's totals. The week shows four GitHub and two manual events, with the two manual events assigned to their respective local dates. This closes the Phase 2 two-source event gate.
- The first Phase 3 weekly source update reached `UPDATE_COMPLETE`, and Amplify job 8 succeeded. An internal owner-scoped Lambda read returned the new LeetCode and Health Connect sections alongside individual events; no metric values were printed during the check. Owner screenshots confirm the hosted This week view shows the separate LeetCode calendar and dated Health Connect panels, alongside GitHub and manual event counts.
- The owner supplied screenshots showing Refresh data updates the view's last-checked time after a successful request, while Yesterday and This week continue to render their source summaries.
- The owner tested the hosted read-only API explorer. The Yesterday GET returned HTTP 200 with real owner-scoped GitHub and manual events and the separate LeetCode summary. The prior day's Health Connect aggregate was correctly `null` because that day had no phone data.

## Pending verification

- Manual activity edit/delete and current-week management passed 46 local backend tests, a frontend production build, and SAM lint/build. The existing stack reached `UPDATE_COMPLETE`, Amplify job 12 succeeded, and unauthenticated GET/PATCH/DELETE manual routes each returned `401`. The owner confirmed signed-in edit and delete work in the hosted app.

- The owner signed in through the Android companion and uploaded current-day Health Connect totals. The phone reported success, and the hosted Sources panel now shows Health Connect enabled, visible, and last synced. The website's Yesterday section correctly displayed the prior date, which had no Health Connect data. A consistent DynamoDB key-only check confirmed the uploaded day exists without reading its metrics.
- A same-day Today health endpoint and hosted panel were deployed. The stack reached `UPDATE_COMPLETE`, Amplify job 7 succeeded, the route returned `401` without a token, and the owner confirmed the hosted panel displays the upload. Local gate: 33 backend tests, frontend production build, SAM lint/build.

- Android version 0.2.0 uses Cognito authorization code with PKCE, manual upload, and in-memory tokens. Its manifest requests the three Health Connect read permissions and internet access. The Android build and phone upload succeeded. Repeat upload and deletion remain to be tested.
- Verify Yesterday after a full day with uploaded Health Connect records. The source status and Today panel are confirmed working.
- Phase 3 first slice is deployed and verified in the signed-in browser: This week includes LeetCode calendar submissions and dated Health Connect aggregates separately from individual event counts. The cross-year LeetCode calendar limitation is explicit. Local gate: 35 backend tests, frontend production build, and SAM build passed.
- The next Phase 3 slice fixes New Year LeetCode snapshots by fetching the needed current and prior-year calendars, tests local midnight and Monday rollovers, and adds a Refresh data control with last-checked and stale-source labels. Local gate: 39 backend tests, frontend production build, and SAM build passed. The stack update reached `UPDATE_COMPLETE`, Amplify job 9 succeeded, and owner screenshots verify refresh. The New Year path is verified by synthetic boundary tests because the live date has not reached New Year.
- A small read-only API explorer for the authenticated Yesterday, week, source status, and current-day health GET routes is deployed. It uses the existing session and does not display the access token. Amplify job 10 succeeded, and the owner verified a signed-in Yesterday GET returned HTTP 200.
- A feed-limit correction now filters hidden sources before counting visible events toward the limit. Yesterday returns `partial` when more than 100 visible events exist, and the UI labels the returned-event count as partial. Local gate: 41 backend tests, frontend production build, and SAM build passed. The stack reached `UPDATE_COMPLETE`, Amplify job 11 succeeded, and the hosted bundle contains the warning. The live account's current feed is below the cap, so the warning case is verified with synthetic tests rather than personal data.
- The owner-provided browser screenshot shows the corrected LeetCode Yesterday calendar count and lifetime solved total. Source settings also work in the browser.
- Phase 3 boundary verification: 47 backend tests pass, including a fixed-instant test showing an uploaded Health Connect day moving from Today to Yesterday at Asia/Kolkata midnight. A repeat-upload test confirms the second value replaces the first for the same owner/day. The owner has confirmed the hosted Yesterday and This week views, API explorer, refresh, and manual edit/delete. This meets the Phase 3 product/API gate. The live phone rollover awaits the next day with an uploaded day; do not claim it has been observed yet.

## Temporary work order

1. Observe a real uploaded Health Connect day in Yesterday after the next local midnight. The boundary behavior is covered by a fixed-instant test, but live phone rollover has not yet been observed.
2. Verify Health Connect repeat upload and delete on the device only when convenient; the API repeat and owner-scoped delete paths have automated coverage. Avoid deleting real health history solely for a test.
3. Begin Phase 4 only after reporting Phase 3 closure to the owner.

The API and frontend are deployed. Phase 1, Phase 2, and Phase 3 product/API gates are verified. The live Health Connect date rollover remains an operational follow-up.
