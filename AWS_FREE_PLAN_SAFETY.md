# AWS Free Plan and Cost Safety

**Status:** no deployment or AWS resource creation has occurred as part of this project preparation.

## Account facts and verification limits

The existing [AWS_PREFLIGHT_REPORT.md](AWS_PREFLIGHT_REPORT.md) records an AWS CLI read-only check from 11 December 2026: Free Plan status active, reported expiry 23 March 2027, USD 159.99 remaining credits, existing `College AWS Zero Spend` budget with a USD 1 limit, region `ap-south-1`, and the AWS root identity as the CLI principal. The supplied budget health was user-reported. The report does not prove that credits cover every service/feature or that a particular usage pattern will cost zero.

For the current preparation session, `aws` is not available on PATH, so no live identity, billing, IAM, region, resource, quota, or eligibility calls were made. Treat the earlier values as a dated snapshot, not current verification. The plan and budget must be rechecked from the account before deployment.

## Spending safeguards

- The owner's target is ₹0 out-of-pocket. This is not guaranteed by AWS credits or Free Plan status.
- The existing USD 1 budget is an alert threshold, **not** a hard spending cap. Do not alter it.
- Do not upgrade the Free Plan, create/join AWS Organizations, use Control Tower, purchase anything, or enable any feature that may cause a plan change.
- Do not create EC2, RDS, NAT Gateway, EKS, paid domains, or any other AWS resources without explicit approval of a concrete resource-level plan.
- Prefer no VPC attachment, no provisioned concurrency, no custom domain, no backups/PITR, and bounded short-retention logs in the proposed small demo design, subject to final review.
- Public traffic, log volume, data transfer, retries, user-pool SMS/custom email, and resources left after the demo can create costs. Credits may be service-, feature-, or cohort-limited and expire.
- Stop if a console flow indicates a paid-plan upgrade, Organization creation, or a charge that is not in the approved plan.

## Deployment prerequisites

1. Verify current account-specific Free Plan/credit rules and prices for exact services/features.
2. Review all existing IAM roles and root MFA/key status with a non-root read-only audit; never reveal secret values.
3. Complete non-root MFA deployment access and least-privilege policies only after separate approval.
4. Complete a durable database adapter and migration rehearsal, then configure and verify real Cognito/API Gateway authentication. Local preparation now includes a repository boundary, tested SQLite adapter, read-only export, and locally tested Cognito JWT/PKCE code; it does not include DynamoDB integration or an AWS Cognito setup.
5. Approve an exact resource list, estimated cost/exposure, required permissions, and cleanup plan before provisioning.

The project remains local-only until these checks and the explicit deployment approval are complete.

## Current local readiness work

The backend now refuses production/Lambda startup with SQLite, disabled authentication, missing Cognito configuration, or wildcard/non-HTTPS production CORS. These are local safeguards and do not prove the AWS Free Plan covers Cognito, API Gateway, Lambda, DynamoDB, Amplify, or CloudWatch. No AWS command, account call, resource change, or deployment was performed for the backend readiness work. Recheck all eligibility and costs from the account immediately before any separately approved provisioning.
