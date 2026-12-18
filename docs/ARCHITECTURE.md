# Phase 1 architecture

GitHub recent public events or owner-created manual activities → Python Lambda routes → DynamoDB → Python Lambda feed and week routes → API Gateway HTTP API → React client.

The client uses Cognito Hosted UI with authorization code and PKCE. API Gateway validates the JWT. The Lambda also checks the Cognito `sub` against `OWNER_SUB`; only the configured owner can read or sync. The user pool allows administrator-created users only. Personal routes require JWT authentication. Health returns service status only.

The DynamoDB partition is `OWNER#<sub>`. Event sort keys are `EVENT#<UTC timestamp>#<stable event ID>`. Conditional writes prevent the same GitHub event from being stored twice. Timestamps and day windows are UTC internally; the Yesterday window uses the configured user timezone.

## Metric semantics and limits

- A GitHub `PushEvent` is one push event. It is **not** a commit count.
- The adapter reads at most 100 recent public events per sync. GitHub's public event feed can be delayed or omit older activity. Private contributions are not included.
- Unknown GitHub event types remain labeled by their source type. Invalid records are skipped and counted in the sync response.
- Manual creation accepts a short title, UTC timestamp, and `reading`, `entertainment`, or `other` category. The API creates an owner-scoped stable ID. Update and delete are pending.
- Yesterday's feed and current-week event counts are implemented locally. Neither route has been verified on AWS. Weekly counts are event counts by source/category/day, not commit counts. A response marked `partial` stops after 1,000 events.

## Deployment sequence

1. Use the verified non-root AWS profile `hackathon-project` in `us-east-1`. Confirm a billing alert and install SAM CLI. CloudFormation is currently denied by an organization service control policy; deployment must wait for an administrator-approved path.
2. Once permitted, deploy `infrastructure/template.yaml` with `sam build --template-file infrastructure/template.yaml`, then `sam deploy --guided --profile hackathon-project --region us-east-1`. For the initial stack, use a placeholder UUID for `OwnerSub`, the exact localhost origin and callback URL, and a unique Cognito domain prefix.
3. Create the owner user through Cognito administration and obtain their `sub`. Update the stack's `OwnerSub` parameter to that exact value. Do not put a password in shell history or source files.
4. Set the five `VITE_*` values in `frontend/.env.local` from stack outputs and the Cognito issuer URL. The environment file is ignored by Git.
5. Install frontend packages, run `npm run build`, and test the authenticated sync and feed routes.
6. Connect Amplify Hosting to the repository with `frontend` as its app root. Set the build environment variables in Amplify, deploy the app, then update the SAM `FrontendOrigin` and `CallbackUrl` parameters to the exact Amplify URL. Redeploy and verify sign-in, sync, feed, and unauthenticated rejection.

The first stack deployment is intentionally not usable for personal data until the owner `sub` is set. The stack update is part of the required setup, not an optional hardening step.
