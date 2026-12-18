# LIFELOG progress

Updated: 2026-12-18

## Verified locally

- Repository initialized and first commit pushed to `yashxd06/WinterHacks` (`30b405b`).
- GitHub public-events adapter fetched one real event from `yashxd06` during local verification. This does not prove yesterday had an event.
- Canonical event normalization, UTC timestamps, timezone-aware Yesterday and Monday-to-current-time windows, and idempotent write logic are implemented.
- Yesterday and current-week API routes, SAM template, and basic React views are implemented locally.
- Manual activity creation is implemented locally in the API and React form. Update and delete are pending.
- Latest local verification: 14 backend tests passed and `npm run build` passed on 2026-12-18. These routes have not been tested against a deployed API.

## Pending verification

- AWS profile `hackathon-project` authenticated through STS in the owner's account; AWS CLI is installed outside PATH. SAM CLI is not installed.
- Organization service control policy explicitly denies `cloudformation:DescribeStacks` in `us-east-1`. Administrator approval or an approved deployment path is needed before SAM deployment.
- AWS billing alert and least-privilege deployment identity.
- Deploy Cognito, API Gateway, Lambda, DynamoDB, and Amplify in `us-east-1` after the policy block is resolved.
- Verify sign-in, unauthorized rejection, real GitHub sync, DynamoDB persistence, authenticated Yesterday and week API responses, and the hosted frontend.
- Only then close the Phase 1 gate and describe the application as live.

## Temporary work order

1. Finish and test local week view and API correctness.
2. Continue small local source milestones. Manual creation is implemented; update/delete and LeetCode remain pending.
3. When an administrator-approved AWS deployment path is available, complete the open Phase 1 deployment gate and record evidence.
4. Continue remaining source, product, and submission work in the four-phase plan.

No AWS deployment or hosted frontend has been verified.
