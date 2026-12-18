# Phase 1 deployment plan

Status: corrected stack and Amplify app deployed; signed-in end-to-end verification pending. Active region: `ap-southeast-2`; profile: `hackathon-project`.

## Preconditions

1. Owner confirms an AWS Budget and notification alert are active. No Budget existed at the last read-only check.
2. Refresh the `hackathon-project` SSO session; it expired during an additional permission simulation.
3. Owner explicitly approves creating the resources below. No SCP change is proposed.
4. Use the reviewed SAM template and `infrastructure/samconfig.example.toml` values. The initial `OwnerSub` UUID is a placeholder that denies every user access to personal routes until replaced.

## Resource inventory

The initial SAM deployment creates one DynamoDB on-demand table with AWS-managed encryption and retention on stack deletion or replacement; one Python Lambda function with an execution role limited to table put/query/update and basic logging; one API Gateway HTTP API with a Cognito JWT authorizer and restricted CORS; one Cognito **Lite** user pool, public app client, and classic Hosted UI domain; and one CloudWatch log group with seven-day retention. SAM also creates or uses an S3 artifact bucket for Lambda packaging. The health route contains no personal data; all feed, week, sync, and manual-create routes require JWT authorization and the configured owner `sub`.

After the API stack is working, create one **manual-deploy Amplify Hosting app** and a branch for the static Vite build. This avoids a GitHub OAuth connection for the hackathon deployment. Build with only public `VITE_*` identifiers and URLs; upload the built `dist` files, not source `.env` files.

## Parameters for initial stack

| Parameter | Proposed value |
| --- | --- |
| Stack name | `lifelog-phase1` |
| Region | `ap-southeast-2` |
| GitHub username | `yashxd06` |
| Owner timezone | `Asia/Kolkata` |
| Initial owner `sub` | `00000000-0000-0000-0000-000000000000` (temporary deny-all placeholder) |
| Initial frontend origin | `http://localhost:5173` |
| Initial callback | `http://localhost:5173/` |
| Cognito domain prefix | `lifelog-yashxd06-2026` (read-only availability check returned unassigned) |

## Execution after approval

1. Copy the example to ignored root `samconfig.toml`, set `AWS_CA_BUNDLE` to a trusted CA bundle if this Windows environment still needs it, and run `sam deploy` from the local SAM build. Review the CloudFormation change set before execution.
2. Verify stack outputs, the public health route, and that personal routes reject unauthenticated requests.
3. Owner creates their Cognito user through the AWS console and sets their password there. Do not send a password, token, or email to the coding agent. Use the resulting user `sub` to update the stack's `OwnerSub` parameter.
4. Create the Amplify Hosting app and branch. Read its actual URL from AWS output, then update the SAM `FrontendOrigin` and `CallbackUrl` parameters to that exact URL.
5. Build the frontend with the API URL and public Cognito identifiers, manually deploy the static `dist` contents to Amplify, and verify the hosted page.
6. Owner signs in through Cognito. Verify authenticated GitHub sync, an idempotent repeat sync, DynamoDB persistence, Yesterday and week responses, manual entry, and the hosted frontend. A day with no real GitHub activity must show an empty state, never fabricated data.

## Costs and limits

The stack has usage-based charges for API Gateway requests, Lambda requests and duration, DynamoDB reads/writes/storage, CloudWatch logs, Cognito active users, Amplify Hosting, and SAM artifact storage. The small personal demo is expected to use little capacity, but a budget alert does not cap spending. GitHub sync has a 60-second cooldown, each sync reads at most 100 public events, and logs expire after seven days. Lambda uses the account's unreserved concurrency because this account's small concurrency quota rejects a reservation of two. No provisioned database throughput, NAT gateway, Cognito Essentials or Plus tier, or 3D hosting service is requested. Confirm current pricing and the account's plan before approval.

Pricing references: [API Gateway](https://aws.amazon.com/api-gateway/pricing/), [Lambda](https://aws.amazon.com/lambda/pricing/), [DynamoDB](https://aws.amazon.com/dynamodb/pricing/), [Cognito](https://aws.amazon.com/cognito/pricing/), [CloudWatch](https://aws.amazon.com/cloudwatch/pricing/), and [Amplify](https://aws.amazon.com/amplify/pricing/).

## Read-only preflight evidence

- STS authenticated the requested profile to the owner's account.
- CloudFormation `DescribeStacks` in `ap-southeast-2` reported no existing `lifelog-phase1` stack; `ValidateTemplate` accepted the template.
- Lambda, DynamoDB, Cognito, API Gateway, and Amplify list calls succeeded.
- IAM policy simulation with `aws:RequestedRegion=ap-southeast-2` reported the planned create actions as allowed. Simulation cannot guarantee the live operation will succeed.
- The proposed Cognito domain was unassigned at the time of the check.
- SAM CLI 1.175.0 validated and built the template locally; backend tests and frontend build passed.

No AWS resource creation is authorized by this document alone.

## First deployment attempt (2026-12-18)

The owner approved the listed resources and SAM began deployment. The managed artifact bucket was created. The app stack failed because the account could not reserve two Lambda concurrent executions while retaining the required minimum of ten unreserved. A read-only Lambda account settings call confirmed an account concurrency limit of ten, all unreserved. CloudFormation rolled back to `ROLLBACK_COMPLETE`; its Cognito and IAM resources were deleted. Its DynamoDB table was retained by policy and had zero items according to a consistent count scan. The owner explicitly approved deletion of the failed stack and empty table. The local template now omits reserved concurrency, and the corrected retry reached `CREATE_COMPLETE`.

## Verified deployment status

The approved Amplify app and `main` branch were created and manually deployed. The stack's CORS and Cognito callback were updated to the actual branch URL. The owner Cognito `sub` was verified in the pool and applied to Lambda without committing it to Git. The hosted page and health route return `200`; unauthenticated personal routes return `401`. A real GitHub event was stored through the deployed Lambda, and a repeat sync inserted zero duplicates. Authenticated browser verification remains pending.
