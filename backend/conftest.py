"""Shared pytest setup for API and persistence tests."""
import pytest

from app.database.connection import init_db


@pytest.fixture(autouse=True)
def initialize_database():
    """Initialize the configured disposable test database before each test."""
    init_db()
