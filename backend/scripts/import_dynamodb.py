"""Idempotent JSONL-to-DynamoDB importer and verifier for CloudTwin migration.

Reads records produced by `scripts/export_sqlite.py`, assigns an explicit owner_sub
when legacy records are unowned, imports idempotently into DynamoDB, synchronizes
per-module sequence counters, and verifies record parity.
"""
from __future__ import annotations

import argparse
import json
import sys
from collections import Counter
from pathlib import Path
from typing import Any

from app.database.dynamodb_repository import MODULE_TO_MODEL, DynamoDbRepository


def load_jsonl_records(source: Path) -> list[dict[str, Any]]:
    if not source.is_file():
        raise FileNotFoundError(f"JSONL export file does not exist: {source}")
    records: list[dict[str, Any]] = []
    with source.open("r", encoding="utf-8") as stream:
        for line_no, raw_line in enumerate(stream, start=1):
            line = raw_line.strip()
            if not line:
                continue
            try:
                entry = json.loads(line)
            except json.JSONDecodeError as exc:
                raise ValueError(f"Invalid JSON on line {line_no}: {exc}") from exc
            module = entry.get("module")
            if module not in MODULE_TO_MODEL:
                raise ValueError(f"Unknown module '{module}' on line {line_no}")
            if not isinstance(entry.get("record"), dict):
                raise ValueError(f"Missing 'record' object on line {line_no}")
            records.append(entry)
    return records


def import_jsonl_to_dynamodb(
    source: Path,
    table_name: str,
    region_name: str,
    default_owner_sub: str | None = None,
    dry_run: bool = False,
    verify: bool = True,
    client: Any | None = None,
) -> dict[str, Any]:
    entries = load_jsonl_records(source)
    counts: Counter[str] = Counter()
    max_ids: dict[tuple[str, str], int] = {}
    prepared: list[tuple[str, str, Any]] = []

    for entry in entries:
        module = entry["module"]
        model = MODULE_TO_MODEL[module]
        data = dict(entry["record"])
        owner_sub = data.get("owner_sub") or default_owner_sub
        if not owner_sub:
            raise ValueError(
                f"Record {module}#{data.get('id')} has no owner_sub; pass --owner-sub to assign an owner."
            )
        data["owner_sub"] = owner_sub
        record_id = data.get("id")
        if record_id is None:
            raise ValueError(f"Record in module '{module}' is missing an integer id")
        record = model(**data)
        prepared.append((owner_sub, module, record))
        counts[module] += 1
        key = (owner_sub, module)
        max_ids[key] = max(max_ids.get(key, 0), int(record_id))

    if dry_run:
        return {"dry_run": True, "counts": dict(counts), "imported": 0, "verified": 0}

    repos: dict[str, DynamoDbRepository] = {}
    imported = 0
    for owner_sub, module, record in prepared:
        repo = repos.get(owner_sub)
        if repo is None:
            repo = DynamoDbRepository(
                table_name=table_name,
                owner_sub=owner_sub,
                region_name=region_name,
                client=client,
            )
            repos[owner_sub] = repo
        repo.add(record, overwrite=True)
        imported += 1

    for (owner_sub, module), max_id in max_ids.items():
        repos[owner_sub].ensure_counter_at_least(module, max_id)

    verified = 0
    if verify:
        for owner_sub, module, record in prepared:
            model = MODULE_TO_MODEL[module]
            found = repos[owner_sub].get(model, int(record.id))
            if found is None or found.owner_sub != owner_sub:
                raise RuntimeError(f"Verification failed for {module}#{record.id} (owner {owner_sub})")
            verified += 1

    return {
        "dry_run": False,
        "counts": dict(counts),
        "imported": imported,
        "verified": verified,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, type=Path, help="JSONL export file from export_sqlite.py")
    parser.add_argument("--table", required=True, help="Target DynamoDB table name")
    parser.add_argument("--region", default="ap-south-1", help="AWS region (default: ap-south-1)")
    parser.add_argument("--owner-sub", help="Fallback owner_sub for any unowned legacy record")
    parser.add_argument("--dry-run", action="store_true", help="Validate JSONL and print counts without writing")
    parser.add_argument("--no-verify", action="store_true", help="Skip post-import get verification")
    args = parser.parse_args(argv)

    try:
        result = import_jsonl_to_dynamodb(
            source=args.input,
            table_name=args.table,
            region_name=args.region,
            default_owner_sub=args.owner_sub,
            dry_run=args.dry_run,
            verify=not args.no_verify,
        )
    except Exception as exc:
        print(f"Import failed: {exc}", file=sys.stderr)
        return 2

    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
