# CloudTwin Local Test Report

**Run date:** 11 December 2026
**Scope:** Local backend, API, persistence, authentication, and frontend build. No AWS CLI commands, account calls, or deployment were performed.

## Results

| Check | Result | Evidence |
|---|---|---|
| Existing backend engineering audit | Passed | `backend/test_audit.py`; all eight regression groups passed, including API validation/413 body limit, simulation/scaling, dashboard data, history CRUD, cost, resilience, and migration advisor. |
| Existing backend engine/database script | Passed | `backend/test_backend.py`; initialization/seeding and all listed engine checks passed. |
| Repository/database tests | Passed | Covered CRUD/order, persistence errors, runtime guards, owner isolation, read-only JSONL export/no-overwrite, and additive owner-column/index upgrade retaining a legacy row. |
| API/authentication tests | Passed | Consolidated pytest run: 22 passed, including local RSA-signed Cognito token validation, bad/expired/wrong-type tokens, protected routes, public health, local mode, CORS, production fail-closed settings, and cross-user history isolation. 3 subtests passed. |
| Frontend production build | Passed | `npm.cmd run build`; Vite built 2,194 modules. Output JS is 769.67 kB minified (205.59 kB gzip), above the 500 kB advisory threshold. |
| Current UI browser smoke | Not run | Edge DevTools endpoint required by `scripts/ui-smoke.mjs` was not available at `127.0.0.1:9222`; current app build was verified. Earlier UI completion smoke artifacts are prior to this auth UI change and are not evidence for the current build. |
| AWS deployment/service checks | Not run | Explicitly excluded. No AWS endpoints or service integration were tested. |

Backend Python dependencies, pytest, and httpx were installed into a temporary directory only after network access was unavailable in the sandbox; project/global Python environments and package lock files were not changed. Tests used unique disposable SQLite files in the OS temp directory. `backend/cloudtwin.db` was not used.

## Warnings and observed failures

- Starlette reports a deprecation warning for its httpx test client integration.
- Python 3.14 reports existing `datetime.utcnow()` deprecations in simulation/dashboard routes.
- A deliberately invalid HS256 test token emits a short-HMAC test-key warning before it is rejected; no real key is used.
- An initial aggregate pytest run exposed that the legacy `test_audit.py` functions assumed `init_db()` had already run. Added `backend/conftest.py` to initialize the disposable test DB for pytest; the consolidated run then passed.
- An initial production build attempt was blocked by sandbox filesystem access to local Vite dependencies; the approved local build completed successfully.

## Limits

- DynamoDB has no adapter, table, or import path. The tested export is read-only and does not perform a cloud migration.
- Cognito validation was checked with locally generated RSA keys and a mocked JWKS client, not a real user pool or Hosted UI. API Gateway authorizer configuration has not been created or tested.
- The production build confirms the optional Cognito UI code compiles; no real login or deployed API request was made.
- These local results do not establish AWS eligibility, price, deployment readiness, or production performance.
