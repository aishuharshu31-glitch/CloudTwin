"""Persistence boundary, error handling and read-only export tests."""
from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from sqlalchemy import create_engine, func
from sqlalchemy.orm import Session

from app.database.connection import Base, init_db
from app.database import models as _models  # Register all six model tables on Base.
from app.database.models import SimulationRecord, CostRecord
from app.database.repository import RepositoryError, SqlAlchemyRepository, validate_database_runtime
from scripts.export_sqlite import export_database


def make_simulation(name: str, created_at: str = "2026-01-01T00:00:00"):
    from datetime import datetime
    return SimulationRecord(
        name=name,
        profile="normal",
        virtual_users=10,
        instances=2,
        duration_seconds=5,
        peak_rps=20.0,
        avg_cpu=30.0,
        avg_memory=40.0,
        avg_latency=22.0,
        success_rate=100.0,
        dropped_requests=0,
        bottleneck=None,
        time_series_data="[]",
        created_at=datetime.fromisoformat(created_at),
    )


class RepositoryTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.database_path = Path(self.temp_dir.name) / "records.sqlite"
        self.engine = create_engine(f"sqlite:///{self.database_path}", connect_args={"check_same_thread": False})
        Base.metadata.create_all(self.engine)
        self.session = Session(self.engine)
        self.repo = SqlAlchemyRepository(self.session)

    def tearDown(self):
        self.session.close()
        self.engine.dispose()
        self.temp_dir.cleanup()

    def test_add_recent_get_delete_and_health(self):
        older = self.repo.add(make_simulation("older", "2026-01-01T00:00:00"))
        newer = self.repo.add(make_simulation("newer", "2026-01-02T00:00:00"))
        self.assertIsNotNone(older.id)
        self.assertEqual(self.repo.latest(SimulationRecord).id, newer.id)
        self.assertEqual([x.name for x in self.repo.list_recent(SimulationRecord, 1)], ["newer"])
        self.assertEqual(self.repo.get(SimulationRecord, older.id).name, "older")
        self.assertTrue(self.repo.delete(SimulationRecord, older.id))
        self.assertFalse(self.repo.delete(SimulationRecord, older.id))
        healthy, dialect = self.repo.check_health()
        self.assertTrue(healthy)
        self.assertEqual(dialect, "sqlite")

    def test_invalid_limit_and_database_errors_are_reported(self):
        with self.assertRaises(ValueError):
            self.repo.list_recent(SimulationRecord, 0)
        Base.metadata.drop_all(self.engine, tables=[SimulationRecord.__table__])
        with self.assertRaises(RepositoryError):
            self.repo.list_recent(SimulationRecord, 5)

    def test_runtime_refuses_production_sqlite_and_misconfigured_adapter(self):
        from unittest.mock import patch
        with patch.dict("os.environ", {"APP_ENV": "production", "CLOUDTWIN_DATABASE_ADAPTER": "sqlite"}, clear=False):
            with self.assertRaisesRegex(RuntimeError, "not a durable Lambda datastore"):
                validate_database_runtime()
        with patch.dict("os.environ", {"APP_ENV": "local", "CLOUDTWIN_DATABASE_ADAPTER": "unsupported"}, clear=False):
            with self.assertRaisesRegex(RuntimeError, "not implemented"):
                validate_database_runtime()
        with patch.dict("os.environ", {"APP_ENV": "production", "CLOUDTWIN_DATABASE_ADAPTER": "dynamodb", "DYNAMODB_TABLE_NAME": ""}, clear=False):
            with self.assertRaisesRegex(RuntimeError, "DYNAMODB_TABLE_NAME is required"):
                validate_database_runtime()
        with patch.dict("os.environ", {"APP_ENV": "production", "CLOUDTWIN_DATABASE_ADAPTER": "dynamodb", "DYNAMODB_TABLE_NAME": "cloudtwin-records", "AWS_REGION": "ap-south-1"}, clear=False):
            validate_database_runtime()

    def test_read_only_jsonl_export_dry_run_and_no_overwrite(self):
        self.repo.add(make_simulation("exported record"))
        counts = export_database(self.database_path, None, dry_run=True)
        self.assertEqual(counts["simulation"], 1)
        self.assertEqual(self.session.query(func.count(SimulationRecord.id)).scalar(), 1)
        destination = Path(self.temp_dir.name) / "export.jsonl"
        result = export_database(self.database_path, destination, owner_sub="migration-test-owner")
        self.assertEqual(result["simulation"], 1)
        record = json.loads(destination.read_text(encoding="utf-8"))
        self.assertEqual(record["module"], "simulation")
        self.assertEqual(record["record"]["name"], "exported record")
        self.assertEqual(record["record"]["owner_sub"], "migration-test-owner")
        with self.assertRaises(FileExistsError):
            export_database(self.database_path, destination, owner_sub="migration-test-owner")

    def test_user_data_isolation(self):
        first = SqlAlchemyRepository(self.session, owner_sub="user-a")
        second = SqlAlchemyRepository(self.session, owner_sub="user-b")
        own = first.add(make_simulation("private to a"))
        self.assertEqual([item.name for item in first.list_recent(SimulationRecord, 10)], ["private to a"])
        self.assertEqual(second.list_recent(SimulationRecord, 10), [])
        self.assertIsNone(second.get(SimulationRecord, own.id))
        self.assertFalse(second.delete(SimulationRecord, own.id))

    def test_init_db_adds_owner_scope_without_deleting_legacy_data(self):
        legacy_engine = create_engine("sqlite:///:memory:")
        try:
            with legacy_engine.begin() as connection:
                connection.exec_driver_sql(
                    "CREATE TABLE simulation_records ("
                    "id INTEGER PRIMARY KEY, name VARCHAR(120) NOT NULL, profile VARCHAR(50) NOT NULL, "
                    "virtual_users INTEGER NOT NULL, instances INTEGER NOT NULL, duration_seconds INTEGER NOT NULL, "
                    "peak_rps FLOAT NOT NULL, avg_cpu FLOAT NOT NULL, avg_memory FLOAT NOT NULL, "
                    "avg_latency FLOAT NOT NULL, success_rate FLOAT NOT NULL, dropped_requests INTEGER NOT NULL, "
                    "bottleneck VARCHAR(100), time_series_data TEXT NOT NULL, created_at DATETIME)"
                )
                connection.exec_driver_sql(
                    "INSERT INTO simulation_records (id, name, profile, virtual_users, instances, "
                    "duration_seconds, peak_rps, avg_cpu, avg_memory, avg_latency, success_rate, "
                    "dropped_requests, time_series_data) VALUES (7, 'legacy', 'normal', 1, 1, 1, 1, 1, 1, 1, 100, 0, '[]')"
                )
            init_db(legacy_engine)
            with legacy_engine.connect() as connection:
                row = connection.exec_driver_sql(
                    "SELECT id, name, owner_sub FROM simulation_records WHERE id = 7"
                ).one()
                indexes = connection.exec_driver_sql("PRAGMA index_list('simulation_records')").fetchall()
            self.assertEqual(tuple(row), (7, "legacy", None))
            self.assertIn("ix_simulation_records_owner_sub", {index[1] for index in indexes})
        finally:
            legacy_engine.dispose()


if __name__ == "__main__":
    unittest.main()
