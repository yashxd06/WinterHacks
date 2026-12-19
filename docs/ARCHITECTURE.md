# LIFELOG architecture

GitHub public events, LeetCode public profile data, and owner-created manual activities flow through Python Lambda into DynamoDB. The same Lambda serves Yesterday and This week through API Gateway to the React client on Amplify. A separate Android companion reads permitted Health Connect aggregates on device and manually uploads daily totals through the owner-authenticated API.

The client uses Cognito Hosted UI with authorization code and PKCE. API Gateway validates the JWT. The Lambda also checks the Cognito `sub` against `OWNER_SUB`; only the configured owner can read or sync. The user pool allows administrator-created users only. Personal routes require JWT authentication. Health returns service status only.

The DynamoDB partition is `OWNER#<sub>`. Event sort keys are `EVENT#<UTC timestamp>#<stable event ID>`. Conditional writes prevent the same GitHub or LeetCode event from being stored twice. Integration status, the LeetCode calendar snapshot, and Health Connect day aggregates have distinct sort-key prefixes. Timestamps and day windows are UTC internally; Yesterday and This week use the configured owner timezone for calendar boundaries.

## Metric semantics and limits

- A GitHub `PushEvent` is one push event. It is **not** a commit count.
- The adapter reads at most 100 recent public events per sync. GitHub's public event feed can be delayed or omit older activity. Private contributions are not included.
- Unknown GitHub event types remain labeled by their source type. Invalid records are skipped and counted in the sync response.
- LeetCode's public profile gives an all-time distinct-problems-solved total and a calendar keyed by LeetCode day with counts of submissions of any outcome. They are stored as an owner-scoped snapshot in the existing DynamoDB table. A sync around New Year fetches both calendar years needed for Yesterday and This week. These are separate metrics and are not fabricated as individual `LifeEvent` records. The recent accepted submission list can be empty even when the calendar has activity.
- Yesterday shows GitHub public event count from the returned event feed, LeetCode calendar submission count for the matching date, and the LeetCode lifetime solved total. LeetCode's calendar date may not match the configured owner timezone at day boundaries; the UI labels it as a calendar count.
- Manual creation accepts a short title, UTC timestamp, and `reading`, `entertainment`, or `other` category. The API creates an owner-scoped stable ID. The owner can edit the title, category, or description and delete an entry; the timestamp remains immutable.
- Yesterday and This week were verified in the signed-in hosted app with real GitHub and manual events. Weekly individual event counts remain separate from LeetCode calendar submissions and Health Connect uploaded day totals. A response marked `partial` stops after 1,000 individual events. Health Connect's current-day upload is shown in Today; it enters Yesterday on the following day.

## Deployment sequence

1. Use the verified non-root AWS profile `hackathon-project` in `ap-southeast-2`. Confirm a billing alert. Obtain the owner's approval before creating resources. Do not modify SCPs.
2. Copy `infrastructure/samconfig.example.toml` to ignored root `samconfig.toml` and review the exact parameters. Build with `sam build --template-file infrastructure/template.yaml`, then deploy with `sam deploy --config-file samconfig.toml`. For the initial stack, the example uses a placeholder UUID for `OwnerSub`, localhost CORS/callback, and a proposed Cognito domain prefix. The proposed domain was unassigned at the last read-only check.
3. Create the owner user through Cognito administration and obtain their `sub`. Update the stack's `OwnerSub` parameter to that exact value. Do not put a password in shell history or source files.
4. Set the five `VITE_*` values in `frontend/.env.local` from stack outputs and the Cognito issuer URL. The environment file is ignored by Git.
5. Install frontend packages, run `npm run build`, and test the authenticated sync and feed routes.
6. Create a manual-deploy Amplify Hosting app, take its actual URL from AWS output, then update the SAM `FrontendOrigin` and `CallbackUrl` parameters. Build with the public `VITE_*` values and deploy the static `dist` files. Verify sign-in, sync, feed, and unauthenticated rejection.

The first stack deployment is intentionally not usable for personal data until the owner `sub` is set. The stack update is part of the required setup, not an optional hardening step.

Read-only preflight on 2026-12-18: CloudFormation template validation passed in `ap-southeast-2`; the `lifelog-phase1` stack was absent; service list calls succeeded; and IAM simulation reported the planned create actions as allowed. These results do not substitute for a deployment test.

The exact resource inventory, parameters, sequence, and cost categories are in [DEPLOYMENT_PLAN.md](DEPLOYMENT_PLAN.md).

## Source settings and Health Connect direction

Each owner has an `INTEGRATION#<source>` item in the existing DynamoDB table. `enabled` blocks new syncs or manual input, while `visible` filters Yesterday and This Week. Hiding data does not delete stored records. Status stores last attempt, last successful sync, and a generic error code. GitHub and LeetCode use configured public profiles; Health Connect becomes connected after its first authenticated phone upload.

The owner selected Android Health Connect instead of Strava. [Android's setup guide](https://developer.android.com/health-and-fitness/health-connect/get-started) requires an Android app and user-granted read permissions; a hosted React page cannot read Health Connect directly. The companion aggregates granted steps, distance, and active calories on device and uploads only daily totals when the owner taps Upload. No raw location tracks or health records are stored. The owner verified a real phone upload and hosted Today display. Uploaded health days can be deleted through the API or web source settings.
