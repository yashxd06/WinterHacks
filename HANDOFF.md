# LIFELOG handoff

Updated: 2026-12-19. Read `AGENT_CONTEXT.md` first; it is the product source of truth. Use `docs/PROGRESS.md` for the detailed evidence ledger, `docs/API.md` for the implemented API, and `docs/ARCHITECTURE.md` for the AWS design. Historical notes in those files may describe earlier blocked or incomplete states; use the latest dated progress and live checks for current status.

## Current state

- Phases 1, 2, and 3 product/API gates are complete. Phase 4 has **not** started. The latest pushed commit when this handoff was written is `31c3468` (`Close Phase 3 product verification`); the working tree was clean before adding this file.
- The deployed app is [LIFELOG on Amplify](https://main.d17pglftx3zvyo.amplifyapp.com/). The API base URL is `https://2w9zbqto91.execute-api.ap-southeast-2.amazonaws.com`. The existing SAM stack is `lifelog-phase1`, in AWS account `993499103878`, region `ap-southeast-2`; the Amplify app ID is `d17pglftx3zvyo`.
- The owner verified real GitHub events and manual activities in Yesterday and This week; GitHub and LeetCode sync, source settings, refresh, the read-only authenticated API explorer, Today Health Connect totals, and manual activity edit/delete work in the hosted app. The phone is a Samsung S25 on Android 17 / One UI 9.0. The Android companion reads Health Connect with permission and manually uploads daily steps, distance, and active calories after Cognito sign-in.
- The last local gate was **47 backend tests passed**. The frontend production build and SAM lint/build passed for the manual edit/delete deployment. The latest backend test addition verifies a fixed-instant Asia/Kolkata midnight rollover and same-day Health Connect upload replacement; it changes tests/docs only and needs no cloud deployment.
- GitHub means recent **public events**, including `PushEvent`, not commit counts. LeetCode provides a lifetime distinct problems solved total and daily calendar **submission** counts of any outcome; its public recent accepted list can be empty despite calendar activity. Health Connect stores one aggregate per owner/calendar day, not individual events or raw health records. Keep these metrics separate in API and UI.

## Decisions and constraints

- This is a single-owner personal API and finite reflection app: Yesterday and Monday-to-current-time This week, using `Asia/Kolkata`. No infinite feed, invented events, or unsupported provider claims.
- Stack: React/Vite/TypeScript/Tailwind frontend; simple Python Lambda; API Gateway HTTP API, DynamoDB, Cognito Lite, CloudWatch, Amplify Hosting; AWS SAM. Avoid extra frameworks and resources. Health Connect replaces Strava and requires the Android app; the browser cannot read phone data directly.
- Cognito JWT protects personal routes, and Lambda also checks the configured owner's `sub`. Never put passwords, tokens, AWS keys, personal events, or health values in source, logs, screenshots, or this handoff. `samconfig.toml` and `frontend/.env.local` are ignored local configuration files. Public `GET /api/v1/health` contains no personal data.
- AWS profile is `hackathon-project`, authenticated with `aws login --profile hackathon-project` when needed, **not** `aws sso login`. Verify with `aws sts get-caller-identity --profile hackathon-project`. The owner approved the existing deployment plan and public Amplify app; ask before adding resources outside that plan. Do not modify SCPs. A $20 monthly budget with 50/80/100% alerts is configured.
- The owner asked to use globally installed Taste Skill (`design-taste-frontend`) for frontend design, Motion Skills for animation/interaction, and Impeccable for UI/UX, accessibility, and refinement. They were installed in the user's global Codex skill folders and their main scripts smoke-tested. Start a **new Codex session** to load them. The Impeccable optional design hook was not installed. User instructions and `AGENT_CONTEXT.md` take precedence over skill suggestions.

## Remaining checks

1. **Live Health Connect rollover:** A fixed-instant test proves an uploaded day enters Yesterday at Asia/Kolkata midnight. The owner has not yet confirmed that a real uploaded day appeared in the hosted Yesterday view on the next local day. Ask them to refresh and check after such a day exists; do not label it observed until confirmed.
2. **Phone repeat/delete:** API repeat replacement and owner-scoped delete have automated coverage. A second phone upload and real-device delete are unverified. Do not delete actual health history solely for a test.
3. **Phase 4:** Improve responsive layout and accessibility, use restrained purposeful motion with reduced-motion support, then verify production auth/CORS/mobile/errors/budget/logs. Update README, architecture/known limits, AI usage disclosure, and demo evidence. Verify current official hackathon rules and deadline before making submission claims. Work in small tested milestones; keep functionality and AWS integration ahead of visual effects.

## Useful commands and deployment notes

- Backend tests: `python -m pytest backend/tests -c backend/pytest.ini -q` from repo root.
- Frontend build: `npm run build` from `frontend/` (uses ignored `frontend/.env.local` for public deployment identifiers).
- SAM: `sam validate --template-file infrastructure/template.yaml --lint`, then `sam build --template-file infrastructure/template.yaml`. The root ignored `samconfig.toml` holds deployment parameters. Check the change set and deploy only within prior authorization.
- On this Windows PC, AWS CLI is under `C:\Users\elite\AppData\Local\Programs\Amazon\AWSCLIV2\aws.exe` and SAM under `C:\Program Files\Amazon\AWSSAMCLI\bin\sam.cmd`. A local CA bundle has been needed for AWS CLI calls; locate the existing ignored/temp file rather than committing it.
- Amplify is a **manual static deployment** of `frontend/dist` to the existing `main` branch, not a Git-connected pipeline. Verify its job succeeds and the hosted site loads. The API docs identify the live routes and their limits.
- Commit/push only tested milestones. Record what was locally tested, cloud verified, and owner confirmed separately in `docs/PROGRESS.md`.
