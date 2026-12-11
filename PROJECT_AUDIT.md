# CloudTwin Project Audit

Audit date: 2026-12-11

## Current architecture

CloudTwin is an existing React 18/Vite single-page application backed by FastAPI and SQLAlchemy. The frontend uses Tailwind CSS, Recharts, and lucide-react. Vite proxies `/api` to `127.0.0.1:8000`; Docker Compose runs the API and static frontend. Persistence is SQLite (`backend/cloudtwin.db` locally, configurable by environment variable and mounted in Compose).

```mermaid
flowchart LR
  U[Browser] --> FE[React + Vite / Nginx]
  FE -->|REST /api| API[FastAPI]
  API --> ORM[SQLAlchemy]
  ORM --> DB[(SQLite)]
  API --> Sim[Simulation and recommendation services]
```

## Existing frontend

`frontend/src/App.jsx` switches between Dashboard, Architecture, Traffic Simulation, Auto Scaling, Cost Optimizer, Failure Simulator, Migration Advisor, and History pages. Shared navigation and metric components live in `frontend/src/components`; requests are centralized in `frontend/src/services/api.js`. The current dark UI and charting are consistent, though navigation is fixed-width and there is no actual node-and-edge architecture editor, AWS center, analytics comparison page, or settings page.

## Existing backend and data

`backend/app/main.py` configures FastAPI, CORS, request-size limiting, startup database initialization, baseline seeding, and route registration. SQLAlchemy models persist simulations, architecture recommendations, scaling, costs, failures, and migrations. The API contains health, dashboard, history, and feature routes. The database abstraction is currently a configurable SQLAlchemy URL, but production behavior is SQLite-specific: startup creates tables and seeds sample records, and there is no DynamoDB adapter or migration tool.

## Functionality found

- Traffic workload simulation and time-series output.
- Bounded auto-scaling recommendations.
- Architecture recommendation across IaaS/PaaS/serverless.
- Configurable comparative cost estimates.
- Failure and recovery scenario simulation.
- AWS 6 Rs migration advice.
- Persisted history and dashboard telemetry derived from prior simulations.
- React pages for the features above and Docker-based local deployment.

The algorithms and route-level persistence are implemented in the existing service and route modules; they should be retained as the source of truth during any UI/backend changes. Dashboard defaults and sample seed data are illustrative and must not be presented as live AWS telemetry or published pricing.

## Gaps and limitations

- No actual AWS integration, AWS deployment configuration, account identity check, or provider metrics.
- `GET /api/health` checks database connectivity, but reports local database state only; it does not verify AWS service health.
- The visual Architecture Studio persists its custom diagrams in browser local storage; those diagrams do not yet have a backend CRUD API.
- Cost values are model estimates; no versioned AWS price source/date is displayed.
- Current database abstraction cannot provide DynamoDB semantics (key design, pagination, conditional writes, migration) by changing a URL alone.
- CORS methods are restrictive by default, but allowed origins are configurable; production must set exact origins.
- Baseline seeding means an empty local database is not an empty-state demonstration.
- The earlier AWS preflight report recorded a successful CLI check as root; the current execution environment has no AWS CLI, so account state could not be rechecked for this preparation.

## Proposed target architecture (not deployed)

```mermaid
flowchart LR
  Browser --> Amplify[Amplify Hosting]
  Amplify -->|HTTPS| APIGW[API Gateway HTTP API]
  APIGW --> Lambda[FastAPI + Mangum Lambda]
  Lambda --> DDB[(DynamoDB, on-demand)]
  Lambda --> CW[CloudWatch Logs and Metrics]
```

Keep SQLite for local development. Add a persistence interface before using DynamoDB, with explicit DynamoDB key/query design and a migration/export tool. Keep the frontend free of AWS credentials and grant a Lambda role only the required table and logging permissions. A real deployment plan must identify region, resources, retention, data migration, price assumptions, Free Plan eligibility, and estimated charges before any provisioning. No AWS resources have been created.

## Implementation sequence

1. Preserve current routes, simulation services, and approved UI behavior.
2. Keep runtime health and cloud-provider status truthful about local checks versus AWS verification.
3. Implement and validate durable AWS persistence and authentication before adding Lambda packaging; keep local SQLite as the local adapter.
4. Add migration tooling and deployment templates with least-privilege roles.
5. Run local checks, then perform a read-only AWS preflight after AWS CLI authentication is available.
6. Present a resource/cost/eligibility plan and wait for explicit approval before creating resources.

## Account safety gate

The earlier AWS preflight snapshot reported Free Plan status, credit balance, region, and root CLI identity; those are dated observations, not current entitlements. Credits do not guarantee service eligibility or zero charges. The AWS CLI is absent from the current execution environment, and no account settings were rechecked. No deployment or account mutation has occurred. The existing budget must not be edited.
