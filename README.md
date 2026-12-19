# LIFELOG

**Your life, not their feed.**

LIFELOG is a personal-first data API and reflection app built for **AWS Winter Hacks 2026**. It gathers activity from the services you use and presents two deliberately finite views: **what you did yesterday** and **how your current week is going**.

Instead of passively scrolling through strangers' updates on winter evenings, revisit your own progress. This is the product's motivation, not a claim of clinically proven behavior change.

> **Status:** The API stack and [hosted app](https://main.d17pglftx3zvyo.amplifyapp.com/) are deployed in `ap-southeast-2`. GitHub and LeetCode syncs and source settings are live. The Samsung S25 companion uploaded a real current-day Health Connect aggregate, and the hosted Sources panel shows it connected. A Today panel now provides immediate feedback; Yesterday continues to show the prior calendar day. See [progress](docs/PROGRESS.md).

## Planned MVP

- **Yesterday feed:** chronological activities from enabled sources.
- **This week:** source-specific totals and daily activity, with clear metric definitions.
- **Personal API:** authenticated, versioned endpoints returning normalized events and stats.
- **Modular integrations:** GitHub, LeetCode, and manual entries for reading, movies, and other activities. Android Health Connect is the planned fitness source; it requires a companion Android app and explicit permissions before it can provide steps, calories, or distance.
- **User control:** enable/disable sources and hide/show their activities.

Later possibilities include Codeforces, additional fitness platforms, book/movie services, richer analytics, and multi-user accounts. These are **not** part of the initial build.

## Proposed stack

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite, TypeScript, Tailwind CSS |
| Motion | GSAP; optional Three.js / React Three Fiber |
| Backend | Python on AWS Lambda |
| API | Amazon API Gateway |
| Storage | Amazon DynamoDB |
| Hosting | AWS Amplify Hosting |
| Operations | Amazon CloudWatch; EventBridge later |

## API status

```http
GET  /api/v1/feed/yesterday             # deployed; real GitHub events shown in signed-in browser
GET  /api/v1/feed/today                 # deployed; signed-in Today tab verified
GET  /api/v1/stats/week                 # deployed; authenticated browser path pending verification
GET  /api/v1/integrations               # deployed; source status and settings
POST /api/v1/integrations/github/sync  # deployed; internal Lambda sync verified
POST /api/v1/integrations/leetcode/sync # deployed; recent public accepted submissions only
PATCH /api/v1/integrations/{source}     # deployed; enabled/visible for GitHub, LeetCode, manual
POST /api/v1/events                    # deployed; authenticated browser path pending verification
PUT  /api/v1/integrations/health-connect/days/{day} # deployed; real phone upload verified
DELETE /api/v1/integrations/health-connect           # deployed; deletes uploaded daily totals
GET  /api/v1/integrations/health-connect/today        # deployed; current-day saved totals
```

The live health endpoint returns `200`, while unauthenticated personal routes return `401`. Personal data routes require Cognito JWT authentication and an owner ID check in Lambda. LeetCode's public, unofficial GraphQL profile exposes a lifetime distinct-problems-solved total and a calendar of daily **submissions**. Daily submissions include accepted and other attempts; they are not daily distinct problems solved. Its recent accepted submission list currently returns empty for this profile despite calendar activity, so LIFELOG cannot show individual LeetCode submissions from that list.

Source settings separate **enabled** (allows new syncs or manual entries) from **visible** (included in the views). Hiding a source keeps its stored history. The current-week manual activity list lets the owner correct a title, category, or description, or delete an entry. The Health Connect APK reads three daily aggregates with the owner's permission, signs in through Cognito, and uploads only on a button press. Phone read and upload are verified. A current-day upload appears in the Today panel; it appears in Yesterday on the following day. Uploaded health totals can be deleted from the hosted source settings.

This week counts individual GitHub and manual events separately from LeetCode calendar submissions and uploaded Health Connect daily totals. Today's health values may be partial until uploaded again. A LeetCode sync near New Year fetches the two calendar years needed by the current week; an older snapshot may still be marked partial until synced again.
The app shows when views were last checked and when sources last synced. **Refresh data** rereads stored API data without triggering GitHub or LeetCode sync.
Yesterday shows at most 100 visible individual events and warns when more exist; This week shows at most 1,000. Their event counts cover only returned events when marked partial.
The authenticated site also provides a read-only API explorer for its core GET routes; the access token stays within the existing sign-in session and is not displayed.

## Development approach

1. **Phase 1:** repo skeleton, event schema, GitHub adapter, AWS Lambda/API Gateway/DynamoDB, basic live feed.
2. **Phase 2:** LeetCode, manual activities, integration settings, and a conditional Health Connect Android path.
3. **Phase 3:** correct yesterday and weekly aggregation, API explorer, edge-case tests.
4. **Phase 4:** accessible UI polish, restrained GSAP/3D effects, deployment verification, documentation, demo and submission.

The Phase 1, Phase 2, and Phase 3 product/API gates are verified: real GitHub and manual events appear in the hosted Yesterday and This week views, and the owner has checked the authenticated API explorer. LeetCode calendar counts and Health Connect uploads remain separate from individual event counts. An uploaded Health Connect day is covered by a midnight rollover test; its first live appearance in Yesterday awaits the following day.

## Architecture (target)

```text
GitHub / LeetCode / Manual entries (Health Connect requires Android)
                   |
           Source adapters
                   |
       LifeEvents and source snapshots
                   |
              DynamoDB
                   |
      AWS Lambda + API Gateway
                   |
         React application
        (Amplify Hosting)
```

## Repository structure (target)

```text
frontend/         React app
backend/          Python handlers, adapters, tests
infrastructure/   Reproducible AWS deployment definitions
docs/             Architecture, AI usage, screenshots
AGENT_CONTEXT.md  Full product brief and coding-agent rules
README.md         Project overview
.env.example      Placeholder configuration only
```

## Getting started

Phase 1 local tests: `python -m pytest backend/tests -c backend/pytest.ini`.

Frontend setup: copy `.env.example` to `frontend/.env.local`, fill in the deployed API and Cognito values, then run `npm install` and `npm run dev` from `frontend/`.

See the [API reference](docs/API.md), [deployment plan](docs/DEPLOYMENT_PLAN.md), [architecture](docs/ARCHITECTURE.md), [Health Connect companion plan](docs/HEALTH_CONNECT_PLAN.md), and [progress](docs/PROGRESS.md) for the current verification status.

Before cloud deployment, configure AWS billing alerts, least-privilege permissions, secure authentication, and server-side token storage. Never commit `.env`, API keys, OAuth tokens, or personal health data.

## Demo and submission

The final demo should show real connected data in Yesterday, accurate weekly totals, a working authenticated API call, and the AWS architecture. Any mock data must be labeled. Include known limitations and disclose AI tools used in development.

## AI-assisted development

Coding agents should read **[AGENT_CONTEXT.md](AGENT_CONTEXT.md)** before modifying the project. Record AI tools and their uses in `docs/AI_USAGE.md` during development.

## License

To be decided by the repository owner.
