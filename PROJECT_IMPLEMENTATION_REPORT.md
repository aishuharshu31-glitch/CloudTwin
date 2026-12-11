# CloudTwin AWS Preparation — Project Implementation Report

**Date:** 11 December 2026  
**Audience:** College project review / Cloud Computing viva  
**Deployment:** Not deployed; no AWS resources were created.

## Project overview

CloudTwin is a React/Vite and FastAPI application for exploring cloud architecture trade-offs through deterministic simulations. Students can compare architecture patterns, simulate traffic and auto-scaling behavior, estimate illustrative costs, run resilience scenarios, inspect migration recommendations, and save results to local SQLite history.

The simulations are application calculations, not measurements of live AWS compute. Any dashboard CPU, traffic, cost, latency, scaling, or resilience results shown from these features are simulated or derived from saved simulations unless explicitly connected to a verified production monitoring integration.

## Preparation completed

- Added `amplify.yml` for the frontend monorepo build: `npm ci`, `npm run build`, and `frontend/dist` output.
- Updated the frontend API client so `VITE_API_BASE_URL` can point to the future API Gateway endpoint. Its local default remains `/api`, served by the Vite development proxy.
- Added `frontend/.env.example`. It contains only a public URL placeholder and warns that frontend build variables are visible in the browser.
- Clarified the proposed architecture, database blocker, security gate, cost assumptions, and deployment steps across the AWS guides.
- Added `AWS_DEPLOYMENT_REPORT.md` with a resource/cost/permission review table and exact blockers.
- Updated `TEST_REPORT.md` with local build and backend regression evidence.

## Verification

- Frontend Vite production build: passed. JavaScript output is 764.55 kB minified / 203.91 kB gzip, with the existing Vite chunk-size advisory.
- Backend `test_audit.py`: all eight engineering regression groups passed.
- Backend `test_backend.py`: backend engine/database checks passed.
- Tests used disposable SQLite databases in the system temp directory; the project's database was not used as a test target.
- The prior UI completion run on 11 December recorded 38/38 browser smoke checks passing, no page exceptions or failed requests, and 16 screenshots under `screenshots/ui/`. That UI run predates these AWS preparation changes.
- No live AWS identity, service, endpoint, or billing data was verified in this execution environment. AWS CLI was unavailable.

See [TEST_REPORT.md](TEST_REPORT.md) for details and limits.

## Proposed architecture and current blockers

The proposed shape is Amplify Hosting (static frontend) → API Gateway HTTP API → Lambda (FastAPI through Mangum) → DynamoDB, with CloudWatch logs/metrics and Cognito/JWT authorization for public access.

The current backend persists all modules through SQLAlchemy/SQLite. Lambda's local filesystem is not durable across execution environments, so the existing history/dashboard behavior must not be presented as persistent if deployed as-is. A DynamoDB adapter and data migration are not implemented. The application also lacks production user authentication. These need to be solved and tested before the backend can be exposed.

Account-level prerequisite: the earlier preflight recorded root as the AWS CLI principal. The pasted task also confirms this root identity. Root must not be used for provisioning; the non-root IAM setup requires separate review and approval. The existing read-only IAM script is for manual owner use and was not executed here.

## Cost and account safety

The dated preflight's low-volume scenario estimated about $1.39/month gross at standard rates before account allowances/credits (or about $0.82 under one conditional DynamoDB storage assumption); the estimate is not a bill quote or zero-cost promise. It exceeds the existing USD 1 budget alert in gross usage assumptions, and that budget is not a hard cap. Recheck exact Free Plan eligibility, prices, quotas, credits and expiration before any deployment approval.

No plan upgrade, AWS Organization, budget change, purchase, IAM change, AWS resource creation, GitHub repository connection, or deployment occurred.

## Presentation explanation

“CloudTwin provides a local digital twin for teaching cloud design. A student configures a workload, and the FastAPI simulation engine calculates modeled throughput, utilization, latency, scaling recommendations, costs, and failure recovery. The React dashboard visualizes these results, while SQLite stores local history. The frontend build is prepared for Amplify and can be configured to call a future API Gateway endpoint. The AWS architecture remains proposed because production persistence, authentication, non-root IAM access, account-specific cost eligibility, and explicit deployment approval are still required. Simulated values are clearly different from real AWS CloudWatch metrics.”

## Deployment status

**Not deployed.** There are no verified hosting/API URLs or actual AWS metrics. No college evidence should label AWS services as deployed until a separately approved deployment is completed and independently verified.
