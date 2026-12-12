"""DynamoDB persistence adapter implementing RecordRepository for serverless AWS Lambda.

Single-table design (zero table scans, strict owner_sub isolation):
- Timeline items:
    PK = OWNER#<owner>#MOD#<module>
    SK = REC#<created_at_iso>#<id_012d>
    GSI1PK = OWNER#<owner>#MOD#<module>#ID#<id>
    GSI1SK = META
- Per-owner/module sequence counter (preserves integer record IDs expected by routes):
    PK = COUNTER#OWNER#<owner>#MOD#<module>
    SK = SEQ
"""
from __future__ import annotations

import os
from datetime import datetime, timezone
from decimal import Decimal
from functools import lru_cache
from typing import Any, TypeVar

import boto3
from boto3.dynamodb.conditions import Key
from boto3.dynamodb.types import TypeDeserializer, TypeSerializer
from botocore.exceptions import BotoCoreError, ClientError

from .models import (
    ArchitectureRecord,
    CostRecord,
    FailureRecord,
    MigrationRecord,
    ScalingRecord,
    SimulationRecord,
)

Record = TypeVar("Record")

MODEL_TO_MODULE: dict[type[Any], str] = {
    SimulationRecord: "simulation",
    ArchitectureRecord: "architecture",
    ScalingRecord: "scaling",
    CostRecord: "cost",
    FailureRecord: "failure",
    MigrationRecord: "migration",
}

MODULE_TO_MODEL: dict[str, type[Any]] = {v: k for k, v in MODEL_TO_MODULE.items()}

MODEL_FIELDS: dict[type[Any], tuple[str, ...]] = {
    SimulationRecord: (
        "id", "owner_sub", "name", "profile", "virtual_users", "instances",
        "duration_seconds", "peak_rps", "avg_cpu", "avg_memory", "avg_latency",
        "success_rate", "dropped_requests", "bottleneck", "time_series_data", "created_at",
    ),
    ArchitectureRecord: (
        "id", "owner_sub", "app_name", "app_type", "daily_users", "peak_concurrency",
        "avg_rps", "budget", "availability", "recommended_arch", "details", "created_at",
    ),
    ScalingRecord: (
        "id", "owner_sub", "current_instances", "recommended_instances", "current_cpu",
        "current_memory", "action", "cost_difference_usd", "cost_difference_inr",
        "details", "created_at",
    ),
    CostRecord: (
        "id", "owner_sub", "title", "iaas_cost_usd", "paas_cost_usd", "serverless_cost_usd",
        "iaas_cost_inr", "paas_cost_inr", "serverless_cost_inr", "optimal_architecture",
        "monthly_requests", "breakdown_json", "created_at",
    ),
    FailureRecord: (
        "id", "owner_sub", "scenario_type", "total_instances", "failed_instances",
        "impact_level", "estimated_rto_seconds", "surviving_load", "mitigation_strategy",
        "timeline_json", "created_at",
    ),
    MigrationRecord: (
        "id", "owner_sub", "app_name", "architecture_style", "cloud_readiness_score",
        "recommended_strategy", "recommended_model", "details", "created_at",
    ),
}

_SERIALIZER = TypeSerializer()
_DESERIALIZER = TypeDeserializer()


def _to_dynamodb_value(value: Any) -> Any:
    if isinstance(value, float):
        return Decimal(str(value))
    if isinstance(value, datetime):
        dt = value.astimezone(timezone.utc).replace(tzinfo=None) if value.tzinfo else value
        return dt.isoformat(timespec="microseconds")
    if isinstance(value, dict):
        return {k: _to_dynamodb_value(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_to_dynamodb_value(v) for v in value]
    return value


def _from_dynamodb_value(value: Any) -> Any:
    if isinstance(value, Decimal):
        return int(value) if value == int(value) else float(value)
    if isinstance(value, dict):
        return {k: _from_dynamodb_value(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_from_dynamodb_value(v) for v in value]
    return value


def serialize_item(plain: dict[str, Any]) -> dict[str, Any]:
    return {k: _SERIALIZER.serialize(_to_dynamodb_value(v)) for k, v in plain.items() if v is not None}


def deserialize_item(raw: dict[str, Any]) -> dict[str, Any]:
    return {k: _from_dynamodb_value(_DESERIALIZER.deserialize(v)) for k, v in raw.items()}


@lru_cache(maxsize=4)
def get_dynamodb_client(region_name: str):
    return boto3.client("dynamodb", region_name=region_name)


class DynamoDbRepository:
    """DynamoDB implementation of RecordRepository with per-owner key isolation."""

    GSI_BY_ID = "GSI1"

    def __init__(
        self,
        table_name: str,
        owner_sub: str | None = None,
        region_name: str | None = None,
        client: Any | None = None,
    ):
        self._table_name = table_name
        self._owner_sub = owner_sub
        self._owner_key = owner_sub if owner_sub is not None else "__anonymous__"
        self._region_name = region_name or os.getenv("AWS_REGION") or os.getenv("AWS_DEFAULT_REGION") or "ap-south-1"
        self._client = client if client is not None else get_dynamodb_client(self._region_name)

    def _module_for(self, model: type[Any]) -> str:
        module = MODEL_TO_MODULE.get(model)
        if not module:
            raise ValueError(f"Unsupported CloudTwin record model: {model}")
        return module

    def _pk(self, module: str) -> str:
        return f"OWNER#{self._owner_key}#MOD#{module}"

    def _sk(self, created_at: datetime, record_id: int) -> str:
        dt = created_at.astimezone(timezone.utc).replace(tzinfo=None) if created_at.tzinfo else created_at
        return f"REC#{dt.isoformat(timespec='microseconds')}#{record_id:012d}"

    def _gsi1_pk(self, module: str, record_id: int) -> str:
        return f"OWNER#{self._owner_key}#MOD#{module}#ID#{record_id}"

    def _next_id(self, module: str) -> int:
        from .repository import RepositoryError

        try:
            response = self._client.update_item(
                TableName=self._table_name,
                Key=serialize_item({
                    "PK": f"COUNTER#{self._pk(module)}",
                    "SK": "SEQ",
                }),
                UpdateExpression="SET last_id = if_not_exists(last_id, :zero) + :inc",
                ExpressionAttributeValues=serialize_item({":zero": 0, ":inc": 1}),
                ReturnValues="UPDATED_NEW",
            )
            attrs = deserialize_item(response.get("Attributes", {}))
            return int(attrs["last_id"])
        except (ClientError, BotoCoreError, KeyError, ValueError) as exc:
            raise RepositoryError("Could not allocate CloudTwin record ID in DynamoDB") from exc

    def ensure_counter_at_least(self, module: str, min_id: int) -> None:
        """Advance the sequence counter to at least min_id after explicit-ID import."""
        from .repository import RepositoryError

        if min_id < 1:
            return
        try:
            self._client.update_item(
                TableName=self._table_name,
                Key=serialize_item({"PK": f"COUNTER#{self._pk(module)}", "SK": "SEQ"}),
                UpdateExpression="SET last_id = :target",
                ConditionExpression="attribute_not_exists(last_id) OR last_id < :target",
                ExpressionAttributeValues=serialize_item({":target": min_id}),
            )
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
                return
            raise RepositoryError("Could not synchronize DynamoDB sequence counter") from exc
        except BotoCoreError as exc:
            raise RepositoryError("Could not synchronize DynamoDB sequence counter") from exc

    def _model_to_item(self, record: Record) -> dict[str, Any]:
        model = type(record)
        module = self._module_for(model)
        created_at = getattr(record, "created_at", None) or datetime.now(timezone.utc).replace(tzinfo=None)
        if isinstance(created_at, str):
            created_at = datetime.fromisoformat(created_at)
        setattr(record, "created_at", created_at)
        if hasattr(record, "owner_sub"):
            setattr(record, "owner_sub", self._owner_sub)
        record_id = getattr(record, "id", None)
        if record_id is None:
            record_id = self._next_id(module)
            setattr(record, "id", record_id)

        payload: dict[str, Any] = {
            "PK": self._pk(module),
            "SK": self._sk(created_at, int(record_id)),
            "GSI1PK": self._gsi1_pk(module, int(record_id)),
            "GSI1SK": "META",
            "module": module,
        }
        for field in MODEL_FIELDS[model]:
            val = getattr(record, field, None)
            if val is not None:
                payload[field] = val
        return payload

    def _item_to_model(self, model: type[Record], raw: dict[str, Any]) -> Record:
        data = deserialize_item(raw)
        kwargs: dict[str, Any] = {}
        for field in MODEL_FIELDS[model]:
            if field not in data:
                continue
            val = data[field]
            if field == "created_at" and isinstance(val, str):
                val = datetime.fromisoformat(val)
            kwargs[field] = val
        return model(**kwargs)

    def add(self, record: Record, overwrite: bool = False) -> Record:
        from .repository import RepositoryError

        item = self._model_to_item(record)
        put_kwargs: dict[str, Any] = {
            "TableName": self._table_name,
            "Item": serialize_item(item),
        }
        if not overwrite:
            put_kwargs["ConditionExpression"] = "attribute_not_exists(PK) AND attribute_not_exists(SK)"
        try:
            self._client.put_item(**put_kwargs)
            return record
        except (ClientError, BotoCoreError) as exc:
            raise RepositoryError("Could not save the CloudTwin record to DynamoDB") from exc

    def latest(self, model: type[Record]) -> Record | None:
        records = self.list_recent(model, 1)
        return records[0] if records else None

    def list_recent(self, model: type[Record], limit: int) -> list[Record]:
        from .repository import RepositoryError

        if limit < 1 or limit > 100:
            raise ValueError("limit must be between 1 and 100")
        module = self._module_for(model)
        try:
            response = self._client.query(
                TableName=self._table_name,
                KeyConditionExpression="PK = :pk AND begins_with(SK, :prefix)",
                ExpressionAttributeValues=serialize_item({
                    ":pk": self._pk(module),
                    ":prefix": "REC#",
                }),
                ScanIndexForward=False,
                Limit=limit,
            )
            return [self._item_to_model(model, raw) for raw in response.get("Items", [])]
        except (ClientError, BotoCoreError) as exc:
            raise RepositoryError("Could not read CloudTwin records from DynamoDB") from exc

    def _find_raw_by_id(self, model: type[Record], record_id: int) -> dict[str, Any] | None:
        from .repository import RepositoryError

        module = self._module_for(model)
        try:
            response = self._client.query(
                TableName=self._table_name,
                IndexName=self.GSI_BY_ID,
                KeyConditionExpression="GSI1PK = :gpk AND GSI1SK = :gsk",
                ExpressionAttributeValues=serialize_item({
                    ":gpk": self._gsi1_pk(module, int(record_id)),
                    ":gsk": "META",
                }),
                Limit=1,
            )
            items = response.get("Items", [])
            return items[0] if items else None
        except (ClientError, BotoCoreError) as exc:
            raise RepositoryError("Could not query CloudTwin record by ID from DynamoDB") from exc

    def get(self, model: type[Record], record_id: int) -> Record | None:
        raw = self._find_raw_by_id(model, record_id)
        return self._item_to_model(model, raw) if raw else None

    def delete(self, model: type[Record], record_id: int) -> bool:
        from .repository import RepositoryError

        raw = self._find_raw_by_id(model, record_id)
        if not raw:
            return False
        data = deserialize_item(raw)
        try:
            self._client.delete_item(
                TableName=self._table_name,
                Key=serialize_item({"PK": data["PK"], "SK": data["SK"]}),
                ConditionExpression="attribute_exists(PK) AND attribute_exists(SK)",
            )
            return True
        except ClientError as exc:
            if exc.response.get("Error", {}).get("Code") == "ConditionalCheckFailedException":
                return False
            raise RepositoryError("Could not delete CloudTwin record from DynamoDB") from exc
        except BotoCoreError as exc:
            raise RepositoryError("Could not delete CloudTwin record from DynamoDB") from exc

    def check_health(self) -> tuple[bool, str]:
        from .repository import RepositoryError

        try:
            response = self._client.describe_table(TableName=self._table_name)
            status = response.get("Table", {}).get("TableStatus", "")
            if status not in {"ACTIVE", "UPDATING"}:
                raise RepositoryError(f"DynamoDB table status is {status or 'unknown'}")
            return True, "dynamodb"
        except (ClientError, BotoCoreError) as exc:
            raise RepositoryError("DynamoDB health check failed") from exc
