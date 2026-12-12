"""Tests for DynamoDB repository, Lambda Mangum handler, and SQLite->DynamoDB migration."""
from __future__ import annotations

import copy
import json
import tempfile
import time
import unittest
from datetime import datetime
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import jwt
from botocore.exceptions import ClientError
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app import lambda_handler
from app.database.connection import Base
from app.database.dynamodb_repository import (
    DynamoDbRepository,
    deserialize_item,
    serialize_item,
)
from app.database.models import (
    ArchitectureRecord,
    CostRecord,
    FailureRecord,
    MigrationRecord,
    ScalingRecord,
    SimulationRecord,
)
from app.database.repository import RepositoryError, SqlAlchemyRepository
from app.main import app
from app.security import auth
from scripts.export_sqlite import export_database
from scripts.import_dynamodb import import_jsonl_to_dynamodb


class InMemoryDynamoDbClient:
    """Minimal DynamoDB client stub matching CloudTwin's exact boto3 API calls."""

    def __init__(self, table_name: str = "cloudtwin-records", status: str = "ACTIVE"):
        self.table_name = table_name
        self.status = status
        self.items: dict[tuple[str, str], dict] = {}

    def _check_table(self, table_name: str) -> None:
        if table_name != self.table_name:
            raise ClientError(
                {"Error": {"Code": "ResourceNotFoundException", "Message": "Table not found"}},
                "Operation",
            )

    def describe_table(self, TableName: str):
        self._check_table(TableName)
        return {"Table": {"TableName": TableName, "TableStatus": self.status}}

    def update_item(self, TableName: str, Key: dict, UpdateExpression: str, ExpressionAttributeValues: dict, ConditionExpression: str | None = None, ReturnValues: str = "NONE"):
        self._check_table(TableName)
        key_plain = deserialize_item(Key)
        vals = deserialize_item(ExpressionAttributeValues)
        pk, sk = key_plain["PK"], key_plain["SK"]
        existing = copy.deepcopy(self.items.get((pk, sk), {"PK": pk, "SK": sk}))
        if ConditionExpression == "attribute_not_exists(last_id) OR last_id < :target":
            if "last_id" in existing and existing["last_id"] >= vals[":target"]:
                raise ClientError(
                    {"Error": {"Code": "ConditionalCheckFailedException", "Message": "Condition failed"}},
                    "UpdateItem",
                )
            existing["last_id"] = vals[":target"]
        elif "if_not_exists(last_id, :zero) + :inc" in UpdateExpression:
            existing["last_id"] = existing.get("last_id", vals[":zero"]) + vals[":inc"]
        self.items[(pk, sk)] = existing
        if ReturnValues == "UPDATED_NEW":
            return {"Attributes": serialize_item({"last_id": existing["last_id"]})}
        return {}

    def put_item(self, TableName: str, Item: dict, ConditionExpression: str | None = None):
        self._check_table(TableName)
        plain = deserialize_item(Item)
        key = (plain["PK"], plain["SK"])
        if ConditionExpression == "attribute_not_exists(PK) AND attribute_not_exists(SK)" and key in self.items:
            raise ClientError(
                {"Error": {"Code": "ConditionalCheckFailedException", "Message": "Duplicate item"}},
                "PutItem",
            )
        self.items[key] = plain
        return {}

    def query(self, TableName: str, KeyConditionExpression: str, ExpressionAttributeValues: dict, ScanIndexForward: bool = True, Limit: int = 100, IndexName: str | None = None):
        self._check_table(TableName)
        vals = deserialize_item(ExpressionAttributeValues)
        if IndexName == "GSI1":
            gpk, gsk = vals[":gpk"], vals[":gsk"]
            matches = [
                v for v in self.items.values()
                if v.get("GSI1PK") == gpk and v.get("GSI1SK") == gsk
            ]
        else:
            pk, prefix = vals[":pk"], vals[":prefix"]
            matches = [
                v for v in self.items.values()
                if v.get("PK") == pk and str(v.get("SK", "")).startswith(prefix)
            ]
            matches.sort(key=lambda item: item["SK"], reverse=not ScanIndexForward)
        return {"Items": [serialize_item(m) for m in matches[:Limit]]}

    def delete_item(self, TableName: str, Key: dict, ConditionExpression: str | None = None):
        self._check_table(TableName)
        key_plain = deserialize_item(Key)
        key = (key_plain["PK"], key_plain["SK"])
        if ConditionExpression == "attribute_exists(PK) AND attribute_exists(SK)" and key not in self.items:
            raise ClientError(
                {"Error": {"Code": "ConditionalCheckFailedException", "Message": "Missing item"}},
                "DeleteItem",
            )
        self.items.pop(key, None)
        return {}


class DynamoDbRepositoryTests(unittest.TestCase):
    def setUp(self):
        self.ddb = InMemoryDynamoDbClient()
        self.repo_a = DynamoDbRepository("cloudtwin-records", owner_sub="user-a", region_name="ap-south-1", client=self.ddb)
        self.repo_b = DynamoDbRepository("cloudtwin-records", owner_sub="user-b", region_name="ap-south-1", client=self.ddb)

    def test_all_six_models_crud_and_ordering(self):
        s1 = self.repo_a.add(SimulationRecord(
            name="Sim 1", profile="normal", virtual_users=10, instances=2, duration_seconds=5,
            peak_rps=15.0, avg_cpu=25.0, avg_memory=35.0, avg_latency=20.0,
            success_rate=100.0, dropped_requests=0, bottleneck=None, time_series_data="[]",
            created_at=datetime(2026, 1, 1, 10, 0, 0),
        ))
        s2 = self.repo_a.add(SimulationRecord(
            name="Sim 2", profile="spike", virtual_users=50, instances=3, duration_seconds=10,
            peak_rps=95.0, avg_cpu=75.0, avg_memory=65.0, avg_latency=45.0,
            success_rate=98.5, dropped_requests=2, bottleneck="CPU", time_series_data="[]",
            created_at=datetime(2026, 1, 2, 10, 0, 0),
        ))
        self.assertEqual(s1.id, 1)
        self.assertEqual(s2.id, 2)
        self.assertEqual(self.repo_a.latest(SimulationRecord).name, "Sim 2")
        self.assertEqual([x.name for x in self.repo_a.list_recent(SimulationRecord, 10)], ["Sim 2", "Sim 1"])
        self.assertEqual(self.repo_a.get(SimulationRecord, s1.id).name, "Sim 1")
        self.assertTrue(self.repo_a.delete(SimulationRecord, s1.id))
        self.assertIsNone(self.repo_a.get(SimulationRecord, s1.id))
        self.assertFalse(self.repo_a.delete(SimulationRecord, s1.id))

        arch = self.repo_a.add(ArchitectureRecord(
            app_name="App", app_type="Web", daily_users=1000, peak_concurrency=100,
            avg_rps=10.0, budget=20.0, availability="99.9%", recommended_arch="Serverless", details="{}",
        ))
        scale = self.repo_a.add(ScalingRecord(
            current_instances=2, recommended_instances=3, current_cpu=80.0, current_memory=60.0,
            action="scale_up", cost_difference_usd=10.0, cost_difference_inr=850.0, details="{}",
        ))
        cost = self.repo_a.add(CostRecord(
            title="Cost", iaas_cost_usd=50.0, paas_cost_usd=30.0, serverless_cost_usd=10.0,
            iaas_cost_inr=4200.0, paas_cost_inr=2500.0, serverless_cost_inr=850.0,
            optimal_architecture="Serverless", monthly_requests=100000.0, breakdown_json="[]",
        ))
        fail = self.repo_a.add(FailureRecord(
            scenario_type="AZ Outage", total_instances=4, failed_instances=1, impact_level="Low",
            estimated_rto_seconds=30, surviving_load=25.0, mitigation_strategy="Multi-AZ", timeline_json="[]",
        ))
        mig = self.repo_a.add(MigrationRecord(
            app_name="Legacy", architecture_style="Monolith", cloud_readiness_score=75.0,
            recommended_strategy="Replatform", recommended_model="Serverless", details="{}",
        ))
        for model, rec in (
            (ArchitectureRecord, arch), (ScalingRecord, scale), (CostRecord, cost),
            (FailureRecord, fail), (MigrationRecord, mig),
        ):
            self.assertIsNotNone(self.repo_a.get(model, rec.id))

        healthy, engine = self.repo_a.check_health()
        self.assertTrue(healthy)
        self.assertEqual(engine, "dynamodb")

    def test_strict_owner_isolation_and_health_failure(self):
        own = self.repo_a.add(SimulationRecord(
            name="Private A", profile="normal", virtual_users=10, instances=1, duration_seconds=5,
            peak_rps=10.0, avg_cpu=20.0, avg_memory=30.0, avg_latency=15.0,
            success_rate=100.0, dropped_requests=0, bottleneck=None, time_series_data="[]",
        ))
        self.assertEqual(self.repo_b.list_recent(SimulationRecord, 10), [])
        self.assertIsNone(self.repo_b.get(SimulationRecord, own.id))
        self.assertFalse(self.repo_b.delete(SimulationRecord, own.id))

        broken = DynamoDbRepository("missing-table", owner_sub="user-a", region_name="ap-south-1", client=self.ddb)
        with self.assertRaises(RepositoryError):
            broken.check_health()


class FakeJwksClient:
    def __init__(self, public_key):
        self.public_key = public_key

    def get_signing_key_from_jwt(self, token):
        return SimpleNamespace(key=self.public_key)


class FullStackDynamoDbAndLambdaTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        cls.public_key = cls.private_key.public_key()
        cls.client = TestClient(app)

    def _token(self, sub: str) -> str:
        now = int(time.time())
        return jwt.encode(
            {
                "iss": "https://cognito-idp.ap-south-1.amazonaws.com/ap-south-1_prodpool",
                "sub": sub,
                "token_use": "access",
                "client_id": "prod-client-id",
                "iat": now,
                "exp": now + 300,
                "scope": "openid email",
            },
            self.private_key,
            algorithm="RS256",
            headers={"kid": "prod-kid"},
        )

    def test_end_to_end_api_and_mangum_lambda_with_dynamodb(self):
        ddb = InMemoryDynamoDbClient("cloudtwin-records")
        env = {
            "APP_ENV": "production",
            "AWS_LAMBDA_FUNCTION_NAME": "cloudtwin-api",
            "CLOUDTWIN_AUTH_MODE": "cognito",
            "AWS_REGION": "ap-south-1",
            "COGNITO_USER_POOL_ID": "ap-south-1_prodpool",
            "COGNITO_APP_CLIENT_ID": "prod-client-id",
            "CLOUDTWIN_DATABASE_ADAPTER": "dynamodb",
            "DYNAMODB_TABLE_NAME": "cloudtwin-records",
            "CLOUDTWIN_PUBLIC_API_URL": "https://api.example.invalid/api",
            "CLOUDTWIN_FRONTEND_URL": "https://main.example.amplifyapp.com",
            "CORS_ORIGINS": "https://main.example.amplifyapp.com",
        }
        with (
            patch.dict("os.environ", env, clear=False),
            patch("app.database.dynamodb_repository.get_dynamodb_client", return_value=ddb),
            patch.object(auth, "_jwks_client", return_value=FakeJwksClient(self.public_key)),
        ):
            # Health works publicly without token
            health = self.client.get("/api/health")
            self.assertEqual(health.status_code, 200)
            self.assertEqual(health.json()["status"], "healthy")

            # Protected endpoints reject missing token
            self.assertEqual(self.client.get("/api/dashboard").status_code, 401)

            token_a = self._token("cognito-user-a")
            token_b = self._token("cognito-user-b")
            headers_a = {"Authorization": f"Bearer {token_a}"}
            headers_b = {"Authorization": f"Bearer {token_b}"}

            status_resp = self.client.get("/api/cloud/status", headers=headers_a)
            self.assertEqual(status_resp.status_code, 200)
            self.assertEqual(status_resp.json()["connection"], "verified_runtime")
            self.assertEqual(status_resp.json()["database"]["adapter"], "dynamodb")
            self.assertEqual(status_resp.json()["database"]["table_name"], "cloudtwin-records")

            # Write across simulation, architecture, scaling, cost, failure, migration
            sim = self.client.post("/api/simulation/run", json={
                "profile": "normal", "virtual_users": 30, "request_rate": 1.5,
                "server_instances": 2, "duration_seconds": 10, "save_to_history": True,
            }, headers=headers_a)
            self.assertEqual(sim.status_code, 200)
            sim_id = sim.json()["id"]

            self.assertEqual(self.client.post("/api/architecture/recommend", json={
                "app_name": "TwinApp", "app_type": "web_api", "daily_users": 5000,
                "peak_concurrency": 200, "avg_rps": 15.0, "monthly_budget_usd": 150.0,
                "availability_sla": "99.9", "storage_gb": 50, "latency_sensitivity": "medium",
            }, headers=headers_a).status_code, 200)
            self.assertEqual(self.client.post("/api/scaling/recommend", json={
                "current_instances": 2, "current_cpu_utilization": 82.0,
                "current_memory_utilization": 55.0, "target_cpu_threshold": 70.0,
                "traffic_trend": "increasing", "instance_hourly_cost_usd": 0.096,
            }, headers=headers_a).status_code, 200)
            self.assertEqual(self.client.post("/api/cost/estimate", json={
                "monthly_requests": 100000.0,
            }, headers=headers_a).status_code, 200)
            self.assertEqual(self.client.post("/api/failure/simulate", json={
                "scenario": "single_node_crash", "total_instances": 3,
                "has_load_balancer": True, "has_redundancy_az": True,
                "has_circuit_breaker": True,
            }, headers=headers_a).status_code, 200)
            self.assertEqual(self.client.post("/api/migration/analyze", json={
                "app_name": "TwinLegacy", "current_hosting": "on_premises_vm",
                "architecture_style": "monolithic", "database_type": "postgres_mysql",
                "code_modifiability": "moderate", "scalability_urgency": "high",
                "compliance_requirements": "standard", "team_cloud_skills": "intermediate",
            }, headers=headers_a).status_code, 200)

            dash_a = self.client.get("/api/dashboard", headers=headers_a)
            self.assertEqual(dash_a.status_code, 200)
            self.assertIn(dash_a.json()["kpis"]["data_source"], {"sample_baseline", "persisted_simulation"})

            hist_a = self.client.get("/api/history", headers=headers_a)
            self.assertEqual(len(hist_a.json()), 6)
            hist_b = self.client.get("/api/history", headers=headers_b)
            self.assertEqual(hist_b.json(), [])
            self.assertEqual(self.client.get(f"/api/history/simulation/{sim_id}", headers=headers_b).status_code, 404)
            self.assertEqual(self.client.delete(f"/api/history/simulation/{sim_id}", headers=headers_b).status_code, 404)
            self.assertEqual(self.client.delete(f"/api/history/simulation/{sim_id}", headers=headers_a).status_code, 200)

            # Verify Mangum Lambda handler with API Gateway HTTP API v2 event
            apigw_event = {
                "version": "2.0",
                "routeKey": "GET /api/health",
                "rawPath": "/api/health",
                "rawQueryString": "",
                "headers": {"host": "api.example.invalid"},
                "requestContext": {
                    "accountId": "808454010257",
                    "apiId": "testapi",
                    "domainName": "api.example.invalid",
                    "domainPrefix": "api",
                    "http": {
                        "method": "GET",
                        "path": "/api/health",
                        "protocol": "HTTP/1.1",
                        "sourceIp": "127.0.0.1",
                        "userAgent": "pytest",
                    },
                    "requestId": "req-1",
                    "routeKey": "GET /api/health",
                    "stage": "$default",
                    "time": "12/Dec/2026:00:00:00 +0000",
                    "timeEpoch": 1797033600000,
                },
                "isBase64Encoded": False,
            }
            lambda_resp = lambda_handler.handler(apigw_event, SimpleNamespace(aws_request_id="req-1"))
            self.assertEqual(lambda_resp["statusCode"], 200)
            self.assertEqual(json.loads(lambda_resp["body"])["status"], "healthy")

    def test_sqlite_export_to_dynamodb_import_idempotent_and_verified(self):
        ddb = InMemoryDynamoDbClient("cloudtwin-records")
        with tempfile.TemporaryDirectory() as tmp:
            db_path = Path(tmp) / "legacy.sqlite"
            export_path = Path(tmp) / "export.jsonl"
            engine = create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False})
            Base.metadata.create_all(engine)
            with Session(engine) as session:
                repo = SqlAlchemyRepository(session)
                repo.add(SimulationRecord(
                    name="Legacy Sim", profile="normal", virtual_users=15, instances=2,
                    duration_seconds=10, peak_rps=25.0, avg_cpu=35.0, avg_memory=40.0,
                    avg_latency=19.0, success_rate=100.0, dropped_requests=0,
                    bottleneck=None, time_series_data="[]",
                ))
            engine.dispose()

            export_database(db_path, export_path, owner_sub="migrated-user-1")
            dry = import_jsonl_to_dynamodb(export_path, "cloudtwin-records", "ap-south-1", dry_run=True, client=ddb)
            self.assertEqual(dry["counts"]["simulation"], 1)

            first = import_jsonl_to_dynamodb(export_path, "cloudtwin-records", "ap-south-1", client=ddb)
            second = import_jsonl_to_dynamodb(export_path, "cloudtwin-records", "ap-south-1", client=ddb)
            self.assertEqual(first["imported"], 1)
            self.assertEqual(first["verified"], 1)
            self.assertEqual(second["imported"], 1)

            ddb_repo = DynamoDbRepository("cloudtwin-records", owner_sub="migrated-user-1", region_name="ap-south-1", client=ddb)
            next_rec = ddb_repo.add(SimulationRecord(
                name="Post-Migration Sim", profile="high", virtual_users=40, instances=3,
                duration_seconds=10, peak_rps=70.0, avg_cpu=60.0, avg_memory=55.0,
                avg_latency=30.0, success_rate=99.0, dropped_requests=0,
                bottleneck=None, time_series_data="[]",
            ))
            self.assertEqual(next_rec.id, 2)


if __name__ == "__main__":
    unittest.main()
