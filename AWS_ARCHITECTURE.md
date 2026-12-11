# AWS Architecture (Proposed)

Status: design only; nothing is deployed.

```mermaid
flowchart LR
  User --> Amplify[Amplify Hosting: Vite build]
  Amplify -->|HTTPS JSON API| HTTP[API Gateway HTTP API]
  HTTP --> Fn[Lambda: FastAPI through Mangum]
  Fn --> Table[(DynamoDB on-demand)]
  Fn --> Logs[CloudWatch Logs]
  HTTP -. metrics .-> Metrics[CloudWatch Metrics]
```

Amplify would serve the static React build. API Gateway would provide HTTPS routing and invoke the existing Python API through Lambda and Mangum. DynamoDB would store application records after a dedicated repository adapter is implemented. CloudWatch would collect service metrics and application logs. The browser would receive no AWS credentials. A Lambda execution role would receive table-specific read/write permissions and log permissions only.

This is a proposal, not evidence of deployment, service eligibility, or zero cost. The target region, resource names, retention, throughput, data migration, and AWS price assumptions must be reviewed in a deployment plan before provisioning. DynamoDB is not a drop-in SQLAlchemy replacement; key design and migration are prerequisites.
