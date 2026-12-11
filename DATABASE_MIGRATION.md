# Database Migration

## Current state

The application uses SQLAlchemy models over SQLite. The local file is `backend/cloudtwin.db`; Docker Compose mounts a persistent SQLite volume. Existing records cover simulations, architecture recommendations, scaling runs, cost estimates, failure experiments, and migration assessments.

## Migration status

No DynamoDB migration has been implemented or run. Do not point SQLAlchemy at DynamoDB or remove/overwrite the SQLite database. A safe migration requires an export with stable source IDs and timestamps, a designed access-pattern-first key schema, idempotent writes, item-size checks, pagination, verification counts/checksums, and a rollback copy.

## Proposed next step

Introduce repository interfaces consumed by route handlers. Keep the SQLite repository as the local default. Add a DynamoDB repository as a separate production adapter, with partition/sort keys and indexes derived from actual queries (user/environment partition, record type/time sort keys, plus carefully justified indexes). Add a dry-run export and an explicit import command only after schema review. Preserve the source SQLite file throughout migration and verify every record type before cutover.
