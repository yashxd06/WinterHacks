# AI usage

Codex assisted with the Phase 1 architecture, backend, infrastructure template, frontend, tests, and documentation. All generated code requires local test and live deployment verification before being described as working in production.

Codex also assisted with the locally tested week view, manual activity creation, and progress tracking. No AWS deployment has been verified.

Codex prepared the `ap-southeast-2` deployment plan, performed read-only AWS permission checks, and validated the SAM package locally. The first approved SAM deployment rolled back after a Lambda concurrency quota error. After explicit cleanup approval, the corrected stack and Amplify app deployed. Internal Lambda and unauthenticated API checks passed; signed-in browser verification is pending.
