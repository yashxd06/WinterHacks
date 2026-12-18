# LIFELOG

**Your life, not their feed.**

LIFELOG is a personal-first data API and reflection app built for **AWS Winter Hacks 2026**. It gathers activity from the services you use and presents two deliberately finite views: **what you did yesterday** and **how your current week is going**.

Instead of passively scrolling through strangers' updates on winter evenings, revisit your own progress. This is the product's motivation, not a claim of clinically proven behavior change.

> **Status:** The API stack and [hosted app](https://main.d17pglftx3zvyo.amplifyapp.com/) are deployed in `ap-southeast-2`. GitHub sync works in the signed-in app. The Phase 2 LeetCode route and UI are deployed; an internal AWS sync reached the public `RitvikBinary` profile and returned zero recent accepted submissions. The Phase 1 real-event frontend check remains open. See [progress](docs/PROGRESS.md).

## Planned MVP

- **Yesterday feed:** chronological activities from enabled sources.
- **This week:** source-specific totals and daily activity, with clear metric definitions.
- **Personal API:** authenticated, versioned endpoints returning normalized events and stats.
- **Modular integrations:** GitHub first, LeetCode second, Strava if feasible, and manual entries for reading, movies, and other activities.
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
GET  /api/v1/feed/yesterday             # deployed; authenticated browser path pending verification
GET  /api/v1/stats/week                 # deployed; authenticated browser path pending verification
GET  /api/v1/integrations
POST /api/v1/integrations/github/sync  # deployed; internal Lambda sync verified
POST /api/v1/integrations/leetcode/sync # deployed; recent public accepted submissions only
PATCH /api/v1/integrations/{source}
POST /api/v1/events                    # deployed; authenticated browser path pending verification
```

The other endpoints are proposed. The live health endpoint returns `200`, while unauthenticated feed and week requests return `401`. Personal data routes require Cognito JWT authentication and an owner ID check in Lambda. The LeetCode adapter uses the public, unofficial GraphQL recent accepted submission list (up to 20); zero returned submissions does not mean zero lifetime solves. It does not provide full history, failed attempts, or streaks.

## Development approach

1. **Phase 1:** repo skeleton, event schema, GitHub adapter, AWS Lambda/API Gateway/DynamoDB, basic live feed.
2. **Phase 2:** LeetCode, conditional Strava, manual activities, integration settings.
3. **Phase 3:** correct yesterday and weekly aggregation, API explorer, edge-case tests.
4. **Phase 4:** accessible UI polish, restrained GSAP/3D effects, deployment verification, documentation, demo and submission.

The owner approved a temporary sequence change: continue locally tested work while AWS deployment is blocked, keep the Phase 1 cloud gate open, then deploy and verify through an approved path. Do not describe locally implemented routes as deployed.

## Architecture (target)

```text
GitHub / LeetCode / Strava / Manual entries
                   |
           Source adapters
                   |
         Canonical LifeEvents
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

See [deployment plan](docs/DEPLOYMENT_PLAN.md), [architecture](docs/ARCHITECTURE.md), and [progress](docs/PROGRESS.md) for the current verification status.

Before cloud deployment, configure AWS billing alerts, least-privilege permissions, secure authentication, and server-side token storage. Never commit `.env`, API keys, OAuth tokens, or personal health data.

## Demo and submission

The final demo should show real connected data in Yesterday, accurate weekly totals, a working authenticated API call, and the AWS architecture. Any mock data must be labeled. Include known limitations and disclose AI tools used in development.

## AI-assisted development

Coding agents should read **[AGENT_CONTEXT.md](AGENT_CONTEXT.md)** before modifying the project. Record AI tools and their uses in `docs/AI_USAGE.md` during development.

## License

To be decided by the repository owner.
