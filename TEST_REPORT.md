# Test Report

Status: local verification completed 2026-12-11. Tests used temporary dependency and SQLite locations; the checked-in `backend/cloudtwin.db` was not modified.

Existing test entry points include `backend/test_backend.py` and `backend/test_audit.py`. The frontend defines a Vite production build script, but no automated frontend test script is declared in `frontend/package.json`.

## Results

- `npm.cmd run build` — passed. Vite reports a bundle-size advisory: the minified JavaScript chunk is about 712 kB (gzip about 189 kB).
- `python test_audit.py` — passed all 8 regression groups, including API validation, simulation curves/profiles, bounded autoscaling, cost calculations, failure cases, migration advice, and history CRUD.
- `python test_backend.py` — passed all backend engine and database checks.
- Health/cloud status endpoint check — passed: local SQLAlchemy/SQLite health reports connected; AWS connection remains `unverified`, and the response says no AWS API call was made.

Backend test dependencies were installed into a temporary folder because they were absent from the initial Python environment. The test scripts used temporary database files, leaving the project database untouched.

AWS tests cannot run because AWS CLI is not installed and there is no approved deployment. No account identity, Lambda, API Gateway, DynamoDB, CloudWatch, or hosted frontend has been verified. No credentials were requested.
