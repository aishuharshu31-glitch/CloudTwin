# CloudTwin AWS Deployment Guide

**Status:** local code preparation only. This guide is not deployment authorization. No AWS CLI was run and no AWS resource was changed.

## Current deployment blockers

- **Persistent database:** SQLite is supported for local development. Lambda/production startup rejects SQLite because Lambda's writable filesystem is temporary. A DynamoDB repository, target schema, importer, and migration verification are not implemented.
- **Production auth:** local Cognito PKCE client and Cognito access-JWT verifier are implemented and tested with local test keys/mocked JWKS. There is no user pool, app client, Hosted UI, API Gateway JWT authorizer, or real Cognito integration test. Do not publish the API until these exist and are reviewed.
- **Account and IAM:** account eligibility, cost, existing resources, IAM configuration, and service quotas have not been checked in this local-only task. Use a non-root MFA operator and separately approved deployment/runtime roles; never use root for deployment.

## Local application configuration

Backend local defaults are documented in [backend/.env.example](backend/.env.example); frontend public Cognito settings are in [frontend/.env.example](frontend/.env.example). Copy the examples to untracked local environment files and supply values only after a user pool is created through a separately approved process. `VITE_COGNITO_*` values are public identifiers, but never put passwords, client secrets, access tokens, AWS keys, or session tokens in frontend variables. Backend pool ID, region, and app client ID are configuration values, not AWS credentials. Do not commit actual environment files.

For production, set `APP_ENV=production`, `CLOUDTWIN_AUTH_MODE=cognito`, `AWS_REGION`, `COGNITO_USER_POOL_ID`, `COGNITO_APP_CLIENT_ID`, and explicit HTTPS `CORS_ORIGINS`. Production startup rejects disabled auth, wildcard/non-HTTPS origins, missing Cognito settings, and SQLite/unimplemented database adapters. Configure the Hosted UI domain and matching callback/sign-out URLs in Cognito and in `VITE_COGNITO_DOMAIN`, `VITE_COGNITO_REDIRECT_URI`, and `VITE_COGNITO_LOGOUT_URI`. Use authorization code plus PKCE for the browser client; do not create a browser client secret.

The frontend API base (`VITE_API_BASE_URL`) is a public URL ending in `/api`, not a secret. Set it only after an API endpoint exists. Configure a static-hosting rewrite to `/index.html` for UI routes while keeping API requests pointed at the API origin.

## Local validation

Use a disposable database when running locally:

```powershell
$env:DATABASE_PATH = Join-Path $env:TEMP 'cloudtwin-local-test.sqlite'
$env:APP_ENV = 'local'
$env:CLOUDTWIN_AUTH_MODE = 'disabled'
python backend/test_audit.py
python backend/test_backend.py
python -m pytest backend/test_repository.py backend/test_security.py -q
cd frontend
npm ci
npm run build
```

This verifies local code only. It does not prove real Cognito, API Gateway, Lambda, or AWS persistence behavior.

## Security and abuse controls for a future API

Use API Gateway HTTP API JWT authorization before Lambda, and keep FastAPI token verification enabled as a second check. Permit only intended origins and methods; CORS is not access control. Keep the existing 1 MiB request cap and Pydantic validation. Set a conservative stage throttle/burst and CloudWatch alarms before launch; gateway throttling is best-effort, so implement per-user limits if hard quotas are required. Return generic errors publicly and never log authorization headers, JWTs, passwords, or request bodies containing sensitive data. Keep access tokens short-lived and plan how revocation will be handled.

## Data migration sequence

Follow [DATABASE_MIGRATION.md](DATABASE_MIGRATION.md): design target access patterns, preserve and checksum SQLite, run the read-only export, map legacy data owners explicitly, implement idempotent import, verify counts/checksums and all existing views/operations, then rehearse rollback. The exporter is not a DynamoDB integration. Do not cut over or delete the source during rehearsal.

## AWS cost and approval gate

Before any provisioning, recheck current plan/credits/eligibility, regional service availability, quotas, feature-specific pricing, and the budget in the owner's account. Credits do not guarantee free use; the existing USD 1 budget is an alert threshold, not a hard spending cap. Do not upgrade the plan, modify the budget, create an Organization, or proceed if an unapproved charge or plan change is shown. Prepare exact resource, cost, permission, retention, and rollback details and obtain approval before each deployment plan. No AWS commands or resources are part of this guide's local test steps.
