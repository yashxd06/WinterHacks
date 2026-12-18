# LIFELOG — Agent Context and Build Contract

> Read this file before planning or modifying the project. This is the current product brief, not evidence that features already exist. Inspect the repository before making assumptions.

## 1. Mission

LIFELOG is a **personal-first data API and reflection app** for AWS Winter Hacks 2026. It consolidates activity from services a person already uses into an owned, unified API and a deliberately finite reflection experience.

**Pitch:** Stop scrolling through everyone else's life. Start seeing your own.

**Winter framing:** Long winter evenings can encourage passive scrolling. LIFELOG offers an alternative: review yesterday's real activity and this week's progress. This is a design hypothesis, **not a proven claim** that the app reduces doomscrolling. The winter connection should be visible in the narrative and experience, not only the color palette.

## 2. Decisions already made

- **Personal tool first:** one owner/test user for the hackathon; design event schemas for future multi-user support without building multi-user infrastructure now.
- **Core views:** (1) **Yesterday's activity feed** and (2) **current week's aggregate activity**. No infinite feed, monthly/yearly analytics, or AI coaching in MVP.
- **API is the product; UI demonstrates it.** A separate client should be able to consume the API with appropriate authentication.
- **Optional sources:** users can enable/disable integrations and feed visibility; not everyone uses every service. Distinguish connected, sync-enabled, and visible-in-feed states. Disabling visibility must not silently delete history.
- **Source priorities:** GitHub first; LeetCode second; manual reading/movie/custom activity logging as the reliable fallback. Android Health Connect replaces the earlier Strava plan for steps, calories, and distance, subject to a working Android companion app. Codeforces, Apple Health, other wearables, Goodreads/Letterboxd integrations are future work.
- **LeetCode over Codeforces.** Public GraphQL access is unofficial/unstable: isolate it behind an adapter, use only permitted public information, handle errors gracefully, never assume full submission history or streak data is accessible.
- **Fitness:** Use Android Health Connect only through an Android app with user-granted read permissions. The React website and Lambda cannot directly read the phone's Health Connect store. Do not promise health data until the Android client and authenticated upload path are tested.
- **Visual style:** polished, modern, winter-night aesthetic; React + TypeScript + Tailwind; GSAP for meaningful animations; optional Three.js/React Three Fiber for a lightweight data-driven constellation or ambient effect. Do not build the full 3D experience before the end-to-end product works. Anime.js is optional and likely redundant with GSAP.
- **Development:** AI-assisted/vibe-coded in small reviewable increments. Log AI tools used; understand, test, and commit generated changes.
- **Event:** AWS Winter Hacks 2026, project work started during hackathon, new public GitHub repository already created. Check current official rules/deadline before relying on specifics; do not fabricate compliance or verification status.

## 3. Target MVP user journey

1. Owner opens the app and sees **Yesterday** (calendar day in the configured user timezone, default `Asia/Kolkata` for the initial demo).
2. A chronological list shows real, normalized events from connected/visible sources, with timestamps and source labels.
3. Owner switches to **This Week** (Monday–Sunday in user timezone; current week to date) and sees per-source totals and activity by day.
4. Owner can connect/configure available sources, sync manually, and see per-source status, last sync, and errors.
5. Owner can manually add reading, movie, or custom activities and choose which sources appear in the feed.
6. Owner can call documented authenticated API endpoints to retrieve the same normalized data.

**Never imply mock data is live.** Seed/demo data must be clearly labeled and removable.

## 4. MVP scope and acceptance criteria

### Required core

- Real GitHub activity ingestion (define exactly what is counted; avoid misleading 'commit count' derived from GitHub event payloads).
- A canonical `LifeEvent` schema, source adapters, normalization, stable IDs, idempotent writes, and UTC timestamps.
- DynamoDB persistence and an authenticated read API on AWS Lambda + API Gateway.
- `GET /api/v1/feed/yesterday` and `GET /api/v1/stats/week` with timezone-aware date boundaries and pagination/limits where relevant.
- A minimal React frontend consuming **the deployed API**, with useful loading, empty, stale, and error states.
- Public GitHub repository, deployment, README, AWS architecture explanation, and concise demo.

### Next, in order

- LeetCode public-profile/activity adapter with fallback for unavailable fields.
- Health Connect daily steps, calories, and distance **only after** confirming an Android test device, app installation, permissions, and an authenticated upload path. Keep metric units and provenance explicit.
- Manual activity CRUD for reading/movies/custom activities.
- Integration enable/disable and feed visibility settings.
- API explorer, scheduled sync, daily recap, refined UI, GSAP/3D polish.

### Explicitly out of scope for hackathon MVP

- Multi-user onboarding, native health sources beyond the conditional Health Connect companion, social network, AI agent/coach, infinite scrolling, full media-platform sync, elaborate recommendation engine, or unbounded data backfills.

## 5. Proposed stack

- Frontend: React, Vite, TypeScript, Tailwind CSS.
- Animation: GSAP; React Three Fiber/Three.js **only after functionality**.
- Backend: Python Lambda handlers (keep simple; no FastAPI unless justified).
- AWS: API Gateway HTTP API, Lambda, DynamoDB, CloudWatch; Amplify Hosting for frontend; EventBridge Scheduler later if needed. S3 optional for exports/raw snapshots. Cognito optional for future multi-user; personal MVP **still requires secure access**.
- Infrastructure as code: prefer AWS SAM or another small reproducible IaC setup; avoid click-only undocumented deployments.
- Local development: mock/test adapters and local API invocation; never require cloud access for unit tests.

### Security baseline (non-negotiable)

- No public unauthenticated personal data endpoints, even for a single-user app. Choose a simple, supported auth mechanism and document it before deploying.
- Never put provider access/refresh tokens, AWS keys, or private user data in client-side code, Git, prompts, or logs.
- Keep provider secrets server-side, use least-privilege IAM, encrypt sensitive credentials, and provide a disconnect/delete path where feasible.
- Do not use root AWS credentials for development. Set budgets/alerts (alerts do not enforce spending caps).
- Use safe, limited API polling and retries with backoff. Respect provider rate limits and terms.
- For Health Connect, request only steps, distance, and calorie read permissions the user enables. Store daily aggregates, not GPS tracks or raw sensitive records, and provide a disconnect/delete path.
- Restrict CORS to intended frontend origins; validate input and enforce API authorization server-side.

## 6. Canonical data contract

Illustrative TypeScript representation (backend may use Python equivalents):

```ts
type LifeEvent = {
  id: string;               // stable: source + sourceAccount + sourceEventId
  ownerId: string;          // fixed owner now; supports future multi-user isolation
  source: 'github' | 'leetcode' | 'health_connect' | 'manual';
  category: 'development' | 'coding' | 'fitness' | 'reading' | 'entertainment' | 'other';
  type: string;
  title: string;
  description?: string;
  timestamp: string;        // ISO-8601 UTC event time
  metadata: Record<string, unknown>; // only minimal non-sensitive source-specific fields
};
```

Suggested DynamoDB design: partition key `PK = OWNER#<ownerId>` and sort key `SK = EVENT#<ISO-UTC-timestamp>#<eventId>` for chronological range queries; ensure stable deduplication via a separate unique-key record or conditional write strategy. Document the chosen approach and avoid duplicating events on repeated sync. Store integration state separately. Compute yesterday and week boundaries in user timezone, convert boundaries to UTC for queries; don't assume `yesterday = last 24 hours`. Use Monday as week start unless settings specify otherwise.

**Metric semantics:** Define each statistic precisely (e.g. LeetCode calendar submissions vs distinct problems solved; GitHub commits vs push events; Health Connect steps vs distance vs active or total calories). Never mix unlike units or double-count across syncs.

## 7. Initial API contract (proposed)

- `GET /api/v1/feed/yesterday` — date, timezone, sorted events, summary, last-sync freshness.
- `GET /api/v1/stats/week` — week start/end, totals by source/category, daily buckets.
- `GET /api/v1/integrations` — connected/enabled/visible, lastSync, error state (never tokens).
- `POST /api/v1/integrations/{source}/sync` — authenticated manual sync with throttling.
- `PATCH /api/v1/integrations/{source}` — enable/disable/visibility.
- `POST /api/v1/events` — create a manual activity (future update/delete endpoints as needed).
- `GET /api/v1/health` — minimal service status; no secrets.

Keep endpoints and response schemas versioned, documented, and tested. Add a read-only API explorer if time permits.

## 8. Four build phases — order matters

### Phase 1: Skeleton + GitHub vertical slice

1. Inspect repo; initialize frontend/backend/IaC only if absent.
2. Define data contract and date utilities with tests.
3. Implement GitHub adapter, normalize, store in DynamoDB.
4. Deploy Lambda + API Gateway with authentication.
5. Render yesterday's real GitHub events in a deliberately basic UI.

**Gate:** a real GitHub event travels through AWS storage/API to the deployed frontend. Commit working milestone.

### Phase 2: Additional sources + manual entry

1. Add LeetCode adapter and graceful unavailable-data behavior.
2. Evaluate a small Health Connect Android companion only after confirming the test device, permissions, and secure upload path; keep manual activity entry as the reliable fallback.
3. Add source configuration/visibility, idempotent sync, sync timestamps and failure isolation.

**Gate:** at least two reliable sources (GitHub + LeetCode or manual) produce correct unified events; broken sources do not break feed.

### Phase 3: Yesterday + weekly product experience

1. Implement timezone-correct yesterday and Monday-to-today weekly aggregations.
2. Add clear counts/units, daily buckets, empty states, refresh state, and API docs/explorer.
3. Validate data correctness with edge-case tests (midnight, week boundary, duplicates, source errors).

**Gate:** yesterday and this week are accurate, usable, and retrievable independently through API.

### Phase 4: Polish + deployment + submission

1. Improve responsive layout and accessibility; add GSAP transitions and optional lightweight 3D scene **without sacrificing performance**.
2. Verify production deployment, auth, CORS, mobile layout, errors, budget, and logs.
3. Write README, architecture diagram, known limitations, setup instructions, AI-tool disclosure, and evidence of AWS usage.
4. Record a concise demo: problem → real integrations → yesterday feed → weekly stats → live API → AWS architecture.
5. Submit ahead of the official deadline after verifying current rules.

**Do not defer all deployment until Phase 4.** AWS must work in Phase 1; Phase 4 is production verification.

### Current execution adjustment (2026-12-18)

The owner approved continuing local development while non-root AWS SSO access is being configured. The Phase 1 AWS gate remains open: no deployment or end-to-end claim is valid until a real GitHub event is verified through DynamoDB, the authenticated API, and the hosted frontend. In the meantime, work may proceed in small, locally tested increments on the week view, API correctness, and other source adapters. Do not treat local completion as cloud completion. Resume the Phase 1 deployment gate as soon as the AWS profile is available, before submission or claims that the MVP is live. Track exact status in `docs/PROGRESS.md`.

### AWS access update (2026-12-18)

The owner's approved profile is `hackathon-project` in `us-east-1`. STS identity was verified. An organization service control policy explicitly denies `cloudformation:DescribeStacks` in this account, so SAM deployment is blocked until the administrator changes the policy or supplies an approved path. Do not work around the organization policy. No LIFELOG AWS resources have been created or verified. Keep local development separate from deployment claims.

### Approved regional path (2026-12-18)

The owner selected `ap-southeast-2` as the deployment region after verifying CloudFormation access there. Read-only checks confirmed that CloudFormation accepts the current template, that the `lifelog-phase1` stack does not exist, and that list operations for the planned services succeed. IAM simulation reports the planned create actions as allowed, but it does not prove a live deployment will succeed. **Ask the owner for approval before creating any AWS resource.** Do not modify organization service control policies. The `us-east-1` note above records the earlier blocked attempt and is not the active deployment region.

### Current AWS deployment status (2026-12-18)

The owner approved the resources in `docs/DEPLOYMENT_PLAN.md`. The first stack attempt rolled back on the account's Lambda reserved-concurrency quota; the owner explicitly approved cleanup of the failed stack and its empty retained table. The corrected stack, Cognito Lite pool, authenticated HTTP API, DynamoDB table, and Amplify Hosting app are now deployed in `ap-southeast-2`. Health returns `200`, unauthenticated personal routes return `401`, and CORS accepts the exact hosted origin. An internal Lambda invocation fetched one real public GitHub event and stored it; a repeat sync inserted zero duplicates. That event is from August 2026, so current Yesterday and This week views correctly have no GitHub events. Signed-in browser verification through API Gateway remains pending; do not mark the Phase 1 gate complete until that succeeds. The historical preflight statements above describe their original dates, not the current resource state.

### Phase 2 update (2026-12-19)

The owner confirmed GitHub and LeetCode syncs and the source settings browser check. LeetCode calendar submissions and lifetime distinct solves are now separate metrics. Source settings routes and UI are deployed; Health Connect is explicitly unconnected. The owner selected a Samsung S25 running One UI 9.0 and Android 17 and can install an APK for a future Android companion. The data and implementation plan is in `docs/HEALTH_CONNECT_PLAN.md`. Do not claim Health Connect data is available until that client, permissions, upload, and real device data have been verified. The earlier AWS and browser notes above are historical status records; see `docs/PROGRESS.md` for the current state.

## 9. Instructions to coding agents

1. Read this document and inspect repository state before proposing changes.
2. Implement **only the next agreed milestone**, not the whole application in one prompt.
3. Before coding, state a short plan, touched files, assumptions, and acceptance tests.
4. Prefer minimal dependencies and maintainable code over elaborate abstractions.
5. Write tests for normalization, date boundaries, and aggregation; test failure paths.
6. Never claim an integration works without running or showing evidence of a real request/test.
7. Never claim AWS resources are deployed without verifying the deployed endpoint.
8. Avoid destructive cloud changes or paid services without explicit approval; report expected costs.
9. Keep secrets out of code, Git, output, and frontend bundles; use `.env.example` with placeholders.
10. Preserve source-specific uncertainty and do not invent events, statistics, or API capabilities.
11. Prioritize working data/API, then UX, then visual effects. Animations must respect reduced-motion preferences.
12. At each milestone report: what changed, commands/tests run, remaining risks, and the next smallest task.

## 10. Definition of success

A judge can open a deployed LIFELOG app, see **real yesterday activity** and **this week's meaningful totals**, understand how at least two sources are normalized, and see the same data returned by an **authenticated personal API** running on AWS. The demo clearly explains the winter reflection use case and demonstrates functioning software rather than a mockup.

## 11. Open questions (do not silently decide)

- Which GitHub and LeetCode profiles can be used for live testing?
- Which Android device/version is available for Health Connect testing, and can the owner install a companion APK?
- Which auth approach will secure the single-owner API and app?
- Which exact GitHub and LeetCode metrics are reliably obtainable?
- Which AWS account/region will be used, and are billing alerts configured?
- Does the owner want Monday–Sunday weeks and `Asia/Kolkata` timezone as initial defaults?

Until answered, use documented placeholders and avoid building irreversible assumptions.
