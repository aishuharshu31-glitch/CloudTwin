# CloudTwin AWS Deployment Readiness Report

**Prepared:** 11 December 2026  
**Status:** Preparation complete where possible; **not deployed**. This is not AWS deployment approval.  
**Target region:** `ap-south-1` (Mumbai)

## Amplify frontend deployment checkpoint — 11 December 2026

**Result: blocked before provisioning.**

| Check | Verified result |
|---|---|
| Amplify build config | `amplify.yml` is present and specifies `frontend`, `npm ci`, `npm run build`, and `dist`. |
| Local branch/commit | Local branch is `main`, commit `89c04b558a0c860b6ec802019cbf9b60b558852b`. |
| GitHub `origin/main` | Read-only `git ls-remote` returned the same commit. This check did not push or change GitHub. |
| AWS CLI | `aws` is not available on this machine's PATH; version could not be read. No AWS CLI command was run. |
| AWS profile/caller/region | Not verified. No STS or config query was possible. User-provided profile `cloudtwin-operator`, IAM user ARN and region remain unverified in this environment. The earlier preflight reported root, so do not provision until the named operator profile is live-verified. |
| Frontend Vite configuration | No `VITE_*` process variables were present; only `frontend/.env.example` exists among frontend `.env*` files. No API URL or Cognito values were invented. |
| Local build | `npm.cmd run build` passed with Vite 5.4.21; 2,194 modules built. The 769.67 kB minified JS bundle triggers Vite's 500 kB advisory. |
| Amplify/GitHub connection or AWS resources | None. No console authorization, app creation, branch creation, deployment, or backend deployment occurred. |

AWS currently publishes an Amplify Basic plan at **$0/month** with bounded usage; its page says Basic content delivery pauses at the allowance rather than incurring an Amplify overage. The listed Basic allowances include 1 million CDN requests, 100 GB data transfer, and 5 vCPU-hours of compute. This is a public price-page estimate for Amplify only, not verification that this AWS account's Free Plan can use it. The account plan, feature eligibility, and spend controls remain unverified. Do not select Pro ($20/month) or Pro Plus ($45/month), enable paid services, or proceed if the console presents any charge or plan change. See [AWS Amplify pricing](https://aws.amazon.com/amplify/pricing/).

The browser connection should use the AWS Amplify GitHub App and be restricted to **Only select repositories**, selecting CloudTwin only. This GitHub authorization was not started. AWS's documented Console flow redirects to GitHub for the account owner to authorize the app and repository installation: [Amplify GitHub access setup](https://docs.aws.amazon.com/amplify/hosting/userguide/setting-up-GitHub-access.html).

The proposed Amplify IAM permissions are in [IAM_AMPLIFY_FRONTEND_POLICY_DRAFT.md](IAM_AMPLIFY_FRONTEND_POLICY_DRAFT.md). This is review-only, not attached, and has placeholders for the account and newly created Amplify app. It omits delete, IAM mutation, backend provisioning, custom domains, and `iam:PassRole`. Exact effective requirements and the tag-on-create behavior cannot be checked until an authorized operator session and the intended console flow are available. AWS's authorization reference identifies `CreateApp` and `ListApps` as actions without resource-level scoping; subsequent actions can be limited to app/branch/job ARNs and a CloudTwin project tag. No policy change was made.

**Required before the next deployment step:** install/configure AWS CLI as needed, then verify `aws --profile cloudtwin-operator sts get-caller-identity` reports the approved non-root operator and verify `ap-south-1`; review current Amplify plan/Free Plan eligibility in the Billing/Amplify console; review and approve the narrowly scoped IAM draft (if not already authorized); explicitly approve creation of the Amplify app at the Basic $0 plan with spend controls; then complete the GitHub App installation for only this repository when prompted. Stop if any check returns AccessDenied or any plan/charge prompt differs from this approval. No administrator grant is appropriate.

## Decision

Do not provision CloudTwin yet. The earlier preflight reported root, while the user now identifies a non-root operator profile; the profile could not be verified because the current execution environment has no AWS CLI. The identity, IAM permissions, account eligibility, resources, and quotas therefore remain unverified. No AWS command was executed in this deployment-preparation pass.

The frontend build is prepared for Amplify. Local backend preparation now includes a repository abstraction with a tested SQLite adapter, additive owner-scoping schema migration, and read-only JSONL export. A local Cognito PKCE frontend flow and JWT access-token validation are also implemented and tested with locally generated tokens. These changes do **not** make the backend ready for Lambda: no durable production adapter or migration exists, and no actual Cognito/API Gateway configuration was created or verified. Production startup deliberately rejects SQLite and disabled authentication.

## Prepared local changes

- Added root `amplify.yml` for the `frontend/` Vite monorepo app, `npm ci`, `npm run build`, and `dist` artifacts.
- Updated the API client to read `VITE_API_BASE_URL`, retaining `/api` as the local Vite proxy default, with clearer network/HTTP error messages.
- Added `frontend/.env.example` with a public API URL placeholder and explicit warning that Vite variables cannot contain secrets.
- Updated deployment, architecture, cost-safety, and README documentation to distinguish current code from proposed AWS services.
- Added a repository protocol, SQLite adapter, owner-subject isolation for authenticated records, and an additive SQLite schema update that retains existing records.
- Added a read-only SQLite JSONL export/count tool. It does not write to the source or import into DynamoDB.
- Added optional browser authorization-code/PKCE sign-in and backend Cognito access-token verification, plus route protection, explicit production CORS validation, request-size limits, and fail-closed startup checks.
- Added local RSA-signed test tokens and repository/schema migration tests. See [TEST_REPORT.md](TEST_REPORT.md).
- No credentials, account ID, deployment output, or local IAM audit report is included in the Git repository. Audit reports and the PowerShell inventory script are ignored by `.gitignore`.

## Proposed deployment resource and cost table

The following planning scenario is inherited from the 11 December 2026 [AWS_PREFLIGHT_REPORT.md](AWS_PREFLIGHT_REPORT.md), which reports using AWS Price List API data for `ap-south-1`. It is an illustrative **gross standard-rate estimate**, before any account credits or Free Tier allowances. It is not a quote, current account eligibility result, or maximum bill. Price pages and Free Plan eligibility must be reviewed again immediately before approval.

| Resource | Purpose | Illustrative monthly cost | Expected permission category (not a final IAM policy) |
|---|---|---:|---|
| AWS Amplify Hosting | Static React/Vite frontend; omit custom domain initially | $0 within the cited Basic allowances; build/CDN storage, bandwidth or plan changes can add charges | Scoped Amplify app/branch create, get/update and job actions; GitHub connection through the supported authorization flow; any service-role pass permission must be derived from the selected hosting workflow |
| API Gateway HTTP API | HTTPS API routes to Lambda | About $0.11 per 100,000 requests at the preflight's cited Mumbai rate, before applicable allowances and data transfer | Scoped API Gateway v2 path actions for the API, routes, integrations, authorizer, stage and deployment; exact verb/resource ARNs depend on template |
| AWS Lambda | FastAPI via Mangum | About $0.19 for 100,000 invocations at 512 MB and 250 ms average, using the preflight assumptions | Function create/get/update/code, API Gateway invoke permission and tags; pass only the exact Lambda execution role with `iam:PassedToService=lambda.amazonaws.com` |
| Amazon DynamoDB | Persistent application/history data, only after adapter and migration exist | About $0.09 for the preflight's 100,000 1-KB writes and 200,000 eventual 4-KB reads; 2-GB storage may be about $0.57 if no relevant allowance applies | Scoped table create/describe/update/tag for deployment; runtime role limited to actually used `GetItem`, `PutItem`, `UpdateItem`, `DeleteItem`, `Query`, and any explicitly justified batch actions on one table/index set |
| CloudWatch Logs and metrics | Bounded Lambda logs and native service metrics | About $0.35 for 0.5 GB log ingestion plus 0.5 GB-month storage before any allowance, under preflight assumptions | Create/tag/retention actions for the named log group during deployment; runtime `CreateLogStream` and `PutLogEvents` for that function's log group; native service metrics need no Lambda CloudWatch API permission |
| Cognito (security prerequisite if public) | User sign-in and API Gateway JWT authorizer | May be $0 for a small MAU count only if the applicable tier/offer covers this account; SMS/custom delivery and higher tiers can cost extra | Scoped user-pool/client create, describe/update/tag and only required domain configuration; user administration actions excluded from deploy role |

The preflight totals approximately **$1.39/month gross** under its low-volume scenario, or about **$0.82** if its DynamoDB storage allowance applies, before other allowances. The scenario includes 1 GB outbound transfer and excludes SMS, custom domains, backup/PITR, provisioned concurrency, NAT, paid support, and unexpected traffic/log growth. A higher illustrative scenario in the preflight was about $6.64/month. The existing USD 1 budget is an alarm threshold, not a spending cap; even the cited baseline gross estimate exceeds it. Free Plan credits may reduce out-of-pocket charges only when the exact use is eligible, and this cannot be guaranteed here.

AWS publishes service pricing and usage rules at [Amplify](https://aws.amazon.com/amplify/pricing/), [API Gateway](https://aws.amazon.com/api-gateway/pricing/), [Lambda](https://aws.amazon.com/lambda/pricing/), [DynamoDB](https://aws.amazon.com/dynamodb/pricing/), [CloudWatch](https://aws.amazon.com/cloudwatch/pricing/), and [Cognito](https://aws.amazon.com/cognito/pricing/). AWS says service pricing/allowances depend on plan and use; the existence of credits does not prove this account's eligibility. The account's current Free Plan/credit console view must be checked again.

## Outstanding blockers

1. **Non-root access:** the source request identifies root as the CLI identity. Do not provision with it. IAM operator and role creation are separately approval-gated.
2. **Read-only IAM inventory:** five roles were counted in the older preflight, but their names/trust/policies were not recorded there. The current session could not recheck them. Review role reuse before creating identities.
3. **Persistence:** local routes use the repository boundary and SQLite adapter, but there is no durable production adapter, data importer, or cutover verification. Implement and test a DynamoDB (or separately approved durable database) repository and safe migration before Lambda deployment; do not use Lambda ephemeral storage for user-visible history.
4. **Authentication:** local Cognito/PKCE and JWT validation code passes tests with a mocked JWKS and local RSA keys. A real user pool, callback configuration, API Gateway JWT authorizer, real token integration test, and reviewed abuse/rate controls remain outstanding before exposing API endpoints.
5. **Account-specific cost/eligibility:** recheck Free Plan status, credits, region availability, quotas, offer eligibility, prices, and potential Free Plan/paid transition prompts in the account.
6. **GitHub authorization:** connecting Amplify requires the owner's supported GitHub authorization. No GitHub connection was made and no code was pushed.
7. **Final permissions:** render the final template, scope exact resource ARNs and create-time conditions, validate with IAM Access Analyzer, and approve the policies before use.

## Approval gate and deployment status

No AWS changes were made. The report is for review only. Before resource creation, provide a separate explicit approval for a final resource/cost/permission plan after the blockers above are cleared. Do not use root. Do not upgrade the Free Plan, create an Organization, change the existing budget, purchase services, or create unapproved resources.

Deployment status: **not deployed**. There is no Amplify URL, API Gateway URL, Lambda function, DynamoDB table, Cognito pool, or AWS monitoring data to report. The local database schema addition is not a database migration to DynamoDB. Production authentication is locally prepared, not fully configured or AWS-deployed. The application is **not ready for Lambda deployment**.
