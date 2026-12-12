"""Persistence boundary for CloudTwin records.

Supports local SQLite/SQLAlchemy development and serverless Amazon DynamoDB
single-table persistence with per-owner isolation.
"""
from __future__ import annotations

import os
from typing import Any, Protocol, TypeVar

from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session
from fastapi import Depends

from .connection import SessionLocal
from .dynamodb_repository import DynamoDbRepository
from ..security.auth import require_authenticated_user

Record = TypeVar("Record")


class RepositoryError(RuntimeError):
    """A persistence operation failed; API handlers should fail closed with 503."""


class RecordRepository(Protocol):
    def add(self, record: Record) -> Record: ...
    def latest(self, model: type[Record]) -> Record | None: ...
    def list_recent(self, model: type[Record], limit: int) -> list[Record]: ...
    def get(self, model: type[Record], record_id: int) -> Record | None: ...
    def delete(self, model: type[Record], record_id: int) -> bool: ...
    def check_health(self) -> tuple[bool, str]: ...


class SqlAlchemyRepository:
    """SQLAlchemy adapter shared by local SQLite and compatible SQL databases."""

    def __init__(self, session: Session, owner_sub: str | None = None):
        self._session = session
        self._owner_sub = owner_sub

    def _query(self, model: type[Record]):
        query = self._session.query(model)
        if self._owner_sub is not None and hasattr(model, "owner_sub"):
            query = query.filter(model.owner_sub == self._owner_sub)
        return query

    def add(self, record: Record) -> Record:
        try:
            if hasattr(record, "owner_sub"):
                record.owner_sub = self._owner_sub
            self._session.add(record)
            self._session.commit()
            self._session.refresh(record)
            return record
        except SQLAlchemyError as exc:
            self._session.rollback()
            raise RepositoryError("Could not save the CloudTwin record") from exc

    def latest(self, model: type[Record]) -> Record | None:
        records = self.list_recent(model, 1)
        return records[0] if records else None

    def list_recent(self, model: type[Record], limit: int) -> list[Record]:
        if limit < 1 or limit > 100:
            raise ValueError("limit must be between 1 and 100")
        try:
            return (
                self._query(model)
                .order_by(model.created_at.desc(), model.id.desc())
                .limit(limit)
                .all()
            )
        except SQLAlchemyError as exc:
            raise RepositoryError("Could not read CloudTwin records") from exc

    def get(self, model: type[Record], record_id: int) -> Record | None:
        try:
            return self._query(model).filter(model.id == record_id).first()
        except SQLAlchemyError as exc:
            raise RepositoryError("Could not read the CloudTwin record") from exc

    def delete(self, model: type[Record], record_id: int) -> bool:
        try:
            record = self._query(model).filter(model.id == record_id).first()
            if record is None:
                return False
            self._session.delete(record)
            self._session.commit()
            return True
        except SQLAlchemyError as exc:
            self._session.rollback()
            raise RepositoryError("Could not delete the CloudTwin record") from exc

    def check_health(self) -> tuple[bool, str]:
        try:
            self._session.connection().exec_driver_sql("SELECT 1")
            return True, self._session.bind.dialect.name if self._session.bind else "unknown"
        except SQLAlchemyError as exc:
            raise RepositoryError("Database health check failed") from exc
        finally:
            self._session.rollback()

def _dynamodb_config() -> tuple[str, str]:
    table_name = os.getenv("DYNAMODB_TABLE_NAME", "").strip()
    region = (os.getenv("AWS_REGION") or os.getenv("AWS_DEFAULT_REGION") or "").strip()
    if not table_name:
        raise RuntimeError("DYNAMODB_TABLE_NAME is required when CLOUDTWIN_DATABASE_ADAPTER=dynamodb")
    if not region:
        raise RuntimeError("AWS_REGION is required when CLOUDTWIN_DATABASE_ADAPTER=dynamodb")
    return table_name, region


def get_repository(principal: dict | None = Depends(require_authenticated_user)):
    """FastAPI dependency yielding a request-scoped repository adapter."""
    adapter = _configured_adapter()
    owner_sub = principal.get("sub") if principal else None
    if adapter == "dynamodb":
        table_name, region = _dynamodb_config()
        yield DynamoDbRepository(table_name=table_name, owner_sub=owner_sub, region_name=region)
        return
    if adapter != "sqlite":
        raise RuntimeError(f"Unsupported database adapter '{adapter}'. Use 'sqlite' or 'dynamodb'.")
    session = SessionLocal()
    try:
        yield SqlAlchemyRepository(session, owner_sub=owner_sub)
    finally:
        session.close()


def get_public_repository():
    """Repository for the public health probe; it never reads user records."""
    adapter = _configured_adapter()
    if adapter == "dynamodb":
        table_name, region = _dynamodb_config()
        yield DynamoDbRepository(table_name=table_name, owner_sub=None, region_name=region)
        return
    session = SessionLocal()
    try:
        yield SqlAlchemyRepository(session)
    finally:
        session.close()


def _configured_adapter() -> str:
    return os.getenv("CLOUDTWIN_DATABASE_ADAPTER", "sqlite").strip().lower()


def validate_database_runtime() -> None:
    """Prevent accidental production use of ephemeral SQLite or misconfigured adapters."""
    adapter = _configured_adapter()
    in_lambda = bool(os.getenv("AWS_LAMBDA_FUNCTION_NAME"))
    environment = os.getenv("APP_ENV", "local").strip().lower()
    if adapter not in {"sqlite", "dynamodb"}:
        raise RuntimeError(
            f"Database adapter '{adapter}' is not implemented. Use 'sqlite' or 'dynamodb'."
        )
    if adapter == "dynamodb":
        _dynamodb_config()
        return
    if in_lambda or environment in {"production", "prod"}:
        raise RuntimeError(
            "CloudTwin production persistence is not ready: the configured SQLite database "
            "is not a durable Lambda datastore. Configure CLOUDTWIN_DATABASE_ADAPTER=dynamodb."
        )

