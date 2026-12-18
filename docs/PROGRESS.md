# LIFELOG progress

Updated: 2026-12-18

## Verified locally

- Repository initialized and first commit pushed to `yashxd06/WinterHacks` (`30b405b`).
- GitHub public-events adapter fetched one real event from `yashxd06` during local verification. This does not prove yesterday had an event.
- Canonical event normalization, UTC timestamps, timezone-aware Yesterday and Monday-to-current-time windows, and idempotent write logic are implemented.
- Yesterday and current-week API routes, SAM template, and basic React views are implemented locally.
- Manual activity creation is implemented locally in the API and React form. Update and delete are pending.
- Latest local verification: 16 backend tests, frontend production build, SAM lint, and SAM build passed on 2026-12-18. These routes have not been tested against a deployed API.

## Pending verification

- AWS profile `hackathon-project` authenticated through STS in the owner's account; AWS CLI and SAM CLI are installed outside this PowerShell session's PATH.
- `us-east-1` was blocked by an organization SCP. The owner selected `ap-southeast-2`; read-only CloudFormation validation and service checks passed there. The first approved SAM attempt in that region failed on Lambda reserved concurrency and rolled back. The empty DynamoDB table was retained; the SAM artifact bucket remains. See [deployment plan](DEPLOYMENT_PLAN.md).
- AWS billing alert: no Budget existed at the last read-only check; owner said they will configure one in the console. Least-privilege Lambda role is defined in the template; deployment uses the owner's approved SSO profile.
- The SSO token expired during an additional permission simulation. Refresh `hackathon-project` before any further AWS check or deployment.
- Obtain owner approval to remove the failed stack record and empty retained table, then retry Cognito, API Gateway, Lambda, DynamoDB, and Amplify in `ap-southeast-2` with the corrected template.
- Verify sign-in, unauthorized rejection, real GitHub sync, DynamoDB persistence, authenticated Yesterday and week API responses, and the hosted frontend.
- Only then close the Phase 1 gate and describe the application as live.

## Temporary work order

1. Finish and test local week view and API correctness.
2. Continue small local source milestones. Manual creation is implemented; update/delete and LeetCode remain pending.
3. After owner approval for resource creation, complete the open Phase 1 deployment gate in `ap-southeast-2` and record evidence.
4. Continue remaining source, product, and submission work in the four-phase plan.

The first AWS deployment failed and rolled back. No hosted frontend or live API has been verified.
