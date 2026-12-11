# AWS Deployment Guide

Deployment is currently blocked by missing AWS CLI and by the absence of a reviewed, approved resource plan. No AWS resources have been created.

## Secure preflight

Install AWS CLI v2 from the official AWS installation guide, then authenticate using the organization/account-approved method (for example, IAM Identity Center). Do not paste passwords, access keys, session tokens, or credential files into chat. Verify locally with:

```powershell
aws --version
aws sts get-caller-identity
aws configure get region
```

Do not share unredacted command output: the identity response includes the account number and principal ARN. Verify that the returned identity is the intended existing account. Do not create a new AWS account, upgrade the Free Plan, or modify the existing budget.

## Deployment sequence after approval

1. Review region, service eligibility, current pricing pages, quotas, data residency, and the proposed resource inventory.
2. Approve an explicit resource/cost plan before deployment commands that create resources.
3. Implement and review infrastructure-as-code and the production DynamoDB adapter/migration.
4. Deploy API Gateway, Lambda, DynamoDB, logging, then frontend hosting.
5. Verify health, persistence, logs, endpoint security, and the final inventory.
6. Remove project resources before the user's Free Plan expiry when they are no longer needed.

There are no deployable production templates in the current baseline. Do not treat these notes as deployment commands.
