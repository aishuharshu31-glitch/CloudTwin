"""Read-only, non-destructive CloudTwin SQLite JSONL export for migration rehearsal."""
from __future__ import annotations

import argparse
import json
import sqlite3
import sys
from contextlib import closing
from pathlib import Path
from urllib.parse import quote

TABLES = {
    "simulation_records": "simulation",
    "architecture_records": "architecture",
    "scaling_records": "scaling",
    "cost_records": "cost",
    "failure_records": "failure",
    "migration_records": "migration",
}
SCHEMA_VERSION = 1


def _readonly_connection(source: Path) -> sqlite3.Connection:
    absolute_path = source.resolve().as_posix()
    uri = f"file:{quote(absolute_path, safe='/:')}?mode=ro"
    connection = sqlite3.connect(uri, uri=True)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA query_only = ON")
    return connection


def collect_records(source: Path, owner_sub: str | None = None) -> tuple[list[dict], dict[str, int]]:
    if not source.is_file():
        raise FileNotFoundError(f"SQLite database does not exist: {source}")
    records: list[dict] = []
    counts: dict[str, int] = {}
    with closing(_readonly_connection(source)) as connection:
        existing = {
            row[0] for row in connection.execute(
                "SELECT name FROM sqlite_master WHERE type='table'"
            )
        }
        for table, module in TABLES.items():
            if table not in existing:
                counts[module] = 0
                continue
            rows = connection.execute(f'SELECT * FROM "{table}" ORDER BY id').fetchall()
            counts[module] = len(rows)
            for row in rows:
                record = dict(row)
                if record.get("owner_sub") is None and owner_sub:
                    record["owner_sub"] = owner_sub
                records.append({
                    "schema_version": SCHEMA_VERSION,
                    "module": module,
                    "id": row["id"],
                    "record": record,
                })
    return records, counts


def export_database(source: Path, output: Path | None, dry_run: bool = False, owner_sub: str | None = None) -> dict[str, int]:
    records, counts = collect_records(source, owner_sub=owner_sub)
    if dry_run:
        return counts
    if output is None:
        raise ValueError("--output is required unless --dry-run is used")
    if records and not owner_sub and any(record["record"].get("owner_sub") is None for record in records):
        raise ValueError("--owner-sub is required to assign legacy local records to an authenticated initial owner")
    output = output.resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    # Exclusive creation prevents overwriting a previous export or user file.
    with output.open("x", encoding="utf-8", newline="\n") as stream:
        try:
            for record in records:
                stream.write(json.dumps(record, ensure_ascii=False, separators=(",", ":")))
                stream.write("\n")
        except Exception:
            stream.close()
            output.unlink(missing_ok=True)
            raise
    return counts


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sqlite", required=True, type=Path, help="Path to the existing CloudTwin SQLite database")
    parser.add_argument("--output", type=Path, help="New JSONL output path; existing files are never overwritten")
    parser.add_argument("--dry-run", action="store_true", help="Read-only count by module; do not write an export")
    parser.add_argument("--owner-sub", help="Explicit Cognito subject to assign to legacy unowned local records")
    args = parser.parse_args(argv)
    if not args.dry_run and args.output is None:
        parser.error("--output is required unless --dry-run is used")
    try:
        counts = export_database(args.sqlite, args.output, args.dry_run, owner_sub=args.owner_sub)
    except (OSError, sqlite3.Error, ValueError) as exc:
        print(f"Export failed: {exc}", file=sys.stderr)
        return 2
    total = sum(counts.values())
    if args.dry_run:
        print(f"Read-only dry run: {total} records found; no files created.")
    else:
        print(f"Exported {total} records to {args.output.resolve()}. Source database was opened read-only.")
    for module, count in counts.items():
        print(f"{module}: {count}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
