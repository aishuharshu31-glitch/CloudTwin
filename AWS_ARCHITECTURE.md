# CloudTwin AWS Architecture

**Status:** deployment architecture is proposed; local authentication and persistence preparation is implemented. No AWS resources were inspected, created, or deployed in this work.

## Proposed topology

```mermaid
flowchart LR
  Browser -->|static React/Vite| Amplify[AWS Amplify Hosting]
  Browser -->|HTTPS JSON API| Gateway[API Gateway HTTP API]
  Gateway -->|JWT authorizer| Cognito[Cognito User Pool]
  Gateway --> Lambda[Lambda: FastAPI through Mangum]
  Lambda --> Repository[Repository interface]
  Repository -. future adapter .-> DynamoDB[(DynamoDB)]
  Repository --> Local[(SQLite: local development only)]
  Lambda --> Logs[CloudWatch Logs]
```

The diagram describes the target, not a deployed topology. SQLite in the diagram is only for local development; the current runtime guard refuses Lambda/production SQLite. The DynamoDB adapter and migration are not implemented. The API Gateway JWT authorizer is also a deployment layer still to configure. FastAPI independently validates Cognito access tokens as defense in depth.

## Local authentication and API controls

When Cognito public configuration is supplied to the frontend, it uses the Hosted UI authorization-code flow with PKCE, validates the returned `state`, and keeps the access token in memory. The FastAPI validator checks RS256 signature using the pool's JWKS, issuer, expiry/issued-at, `token_use=access`, and configured app client ID. It does not use AWS credentials. Feature API routes require authentication in Cognito mode; `/api/health` is the only public API route. Verified `sub` scopes stored records and history operations.

Local development remains anonymous by default (`CLOUDTWIN_AUTH_MODE=disabled`) but that mode fails closed in production or Lambda. Production requires explicit Cognito configuration and exact HTTPS `CORS_ORIGINS`; wildcard origins and credentials are disallowed. Pydantic schemas validate route payloads, and the ASGI layer rejects request bodies over 1 MiB. Production docs are disabled, health output is minimal, and persistence failures return a generic service error.

Before public launch, configure a low API Gateway stage throttle and burst limit based on expected use, plus CloudWatch alarms/metrics. API Gateway throttles are best-effort account/region limits; add application- or authorizer-level per-user quotas if a hard per-user cap is required. Validate the JWT authorizer's issuer, audience/client ID and route scopes against actual Cognito tokens. Cognito access tokens are bearer credentials; use short expiries and a revocation strategy appropriate to the threat model. An offline signature/expiry check does not learn about revocation immediately.

Reference: [Cognito JWT verification](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-tokens-verifying-a-jwt.html), [Cognito authorization-code flow with PKCE](https://docs.aws.amazon.com/cognito/latest/developerguide/using-pkce-in-authorization-code.html), [API Gateway HTTP API JWT authorizers](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-jwt-authorizer.html), and [API Gateway throttling](https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html).

## Data path and Lambda readiness

The six SQLAlchemy record types retain the simulation, architecture, scaling, cost, failure, migration, dashboard, and history functionality. Route code now uses a repository protocol with SQLite as its tested local implementation. SQLite stays appropriate for local development, but Lambda's temporary filesystem is not durable and is not shared across function instances. `DATABASE_PATH=/tmp/...` is not a production workaround.

The future data adapter must support owner-scoped insert, recent-list, detail, delete, and dashboard reads; pagination; stable IDs; and validated migration of existing history. The read-only JSONL exporter helps rehearse counts and owner mapping but does not import into DynamoDB. Production startup currently rejects the SQLite adapter and any unimplemented adapter, so the application intentionally cannot launch as a production Lambda API yet.

## Identity and deployment boundary

The separate IAM plan remains applicable: use a non-root MFA human operator, a narrowly scoped deployment role, a CloudFormation service role, and a distinct runtime role. The runtime role should only receive the final adapter's table actions and its function's log delivery. Do not grant broad administrator or IAM mutation permissions to the application runtime. This work made no IAM changes and did not use AWS credentials.

## Readiness decision

Local PKCE/Cognito JWT code and SQLite repository behavior have been tested with generated local RSA tokens and mocked JWKS. No real Cognito pool or API Gateway authorizer was configured. No AWS deployment or service validation was performed. Lambda readiness remains **blocked** until the DynamoDB (or separately approved durable database) adapter, migration rehearsal, actual Cognito/API Gateway integration, deployment package, permissions, pricing, service eligibility, and approved resource plan are complete.
