# Database Abstraction and Migration Plan

**Status:** local SQLAlchemy repository boundary and SQLite adapter implemented and tested. DynamoDB adapter and migration are not implemented. No AWS database was created or contacted.

## Current persistence behavior

Six record types persist simulation, architecture, scaling, cost, failure, and migration history. Routes use the `RecordRepository` interface in `backend/app/database/repository.py`; the only concrete adapter is `SqlAlchemyRepository`. SQLite remains the default for local development. Existing record IDs, module-specific detail routes, history listing/deletion, and dashboard aggregation continue to use the same SQLAlchemy models and data.

Every record now has a nullable `owner_sub`. Existing SQLite databases are upgraded additively when `init_db()` runs: it adds the nullable column and an index if missing. Existing rows are retained, and the new column stays null until their owner is deliberately assigned. Under authenticated requests, reads, details, and deletes are restricted to the verified Cognito `sub`; new records are tagged with that subject. Anonymous local mode retains the existing local behavior.

`validate_database_runtime()` deliberately rejects production/Lambda startup while SQLite is selected, and rejects any adapter name other than `sqlite`. Lambda temporary storage is not a durable datastore. This guard is in place to prevent accidental production use before a durable adapter exists.

## DynamoDB decision and required design work

DynamoDB is a possible future choice for a low-volume, serverless deployment, but it is **not justified or integrated yet**. The adapter must satisfy dashboard aggregates, per-module recent history, detail-by-id, owner isolation, and deletion without unbounded table scans. Before implementation, decide whether to use one table with a partition key based on owner and a sort key encoding type/time/id, or a different access-pattern design. Define pagination, stable IDs, consistent-read needs, retention, item-size limits, hot-key behavior, and required indexes. Add a repository contract suite that runs against the adapter before considering deployment.

For this current local-only request, no DynamoDB SDK or cloud-specific persistence dependency was added. Do not set `CLOUDTWIN_DATABASE_ADAPTER=dynamodb`; startup will stop with an explicit not-implemented error.

## Non-destructive SQLite migration rehearsal

`backend/scripts/export_sqlite.py` performs a read-only SQLite export to JSON Lines. It opens the source using SQLite `mode=ro` and `query_only`, does not mutate the source, and refuses to overwrite an existing output. A count-only dry run writes no file:

```powershell
cd .\backend
python -m scripts.export_sqlite --sqlite .\cloudtwin.db --dry-run
```

After a separately reviewed target schema exists, an explicit local export can map legacy ownerless rows to one reviewed Cognito subject:

```powershell
python -m scripts.export_sqlite --sqlite .\cloudtwin.db --output .\migration-export.jsonl --owner-sub '<reviewed-cognito-sub>'
```

Treat the export as sensitive application data. Store it only in an approved encrypted location, exclude it from Git, and remove temporary copies according to the owner's retention policy. The command is export-only: it does not connect to or import into DynamoDB. No export or migration was performed as part of this work.

## Safe cutover sequence

1. Back up and checksum the SQLite source; keep the original untouched.
2. Review and approve the access-pattern schema, ownership mapping, and data-retention behavior.
3. Run the export dry-run and reconcile per-module counts with dashboard/history totals.
4. Export to a new protected file; explicitly map legacy records to the correct owner. Never guess an owner when records belong to multiple users.
5. Implement idempotent target import with stable source IDs, bounded batches, pagination, retry handling, and a quarantine report for invalid/oversized items.
6. Verify counts and per-record checksums, then test list/detail/delete/dashboard behavior and tenant isolation against the target adapter.
7. Keep writes on SQLite until the target verification and a rollback plan are accepted. Cut over only after deployment approval; preserve the source until rollback is no longer needed.

## Migration status

| Capability | Status |
|---|---|
| Repository abstraction used by routes | Implemented and locally tested |
| Local SQLite adapter and existing simulation/history behavior | Implemented and regression tested |
| Additive owner-subject schema upgrade | Implemented and locally tested; legacy rows remain unassigned |
| Read-only JSONL export/count rehearsal | Implemented and locally tested |
| DynamoDB access-pattern/schema design | Planned; requires review |
| DynamoDB repository/import/verification/cutover | Not implemented or tested |
| AWS database resources or migration | None created or run |

**Conclusion:** the local abstraction work is complete, but database migration is not complete and the Lambda API is not ready for deployment.
