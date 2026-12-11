"""SQLAlchemy database models for persistence."""
from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, DateTime, Text
from .connection import Base


class SimulationRecord(Base):
    __tablename__ = "simulation_records"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    owner_sub = Column(String(128), nullable=True, index=True)
    name = Column(String(120), nullable=False, default="Simulation Run")
    profile = Column(String(50), nullable=False)
    virtual_users = Column(Integer, nullable=False)
    instances = Column(Integer, nullable=False)
    duration_seconds = Column(Integer, nullable=False)
    peak_rps = Column(Float, nullable=False)
    avg_cpu = Column(Float, nullable=False)
    avg_memory = Column(Float, nullable=False)
    avg_latency = Column(Float, nullable=False)
    success_rate = Column(Float, nullable=False)
    dropped_requests = Column(Integer, nullable=False, default=0)
    bottleneck = Column(String(100), nullable=True)
    time_series_data = Column(Text, nullable=False)  # JSON-encoded array
    created_at = Column(DateTime, default=datetime.utcnow)


class ArchitectureRecord(Base):
    __tablename__ = "architecture_records"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    owner_sub = Column(String(128), nullable=True, index=True)
    app_name = Column(String(120), nullable=False)
    app_type = Column(String(50), nullable=False)
    daily_users = Column(Integer, nullable=False)
    peak_concurrency = Column(Integer, nullable=False)
    avg_rps = Column(Float, nullable=False)
    budget = Column(Float, nullable=False)
    availability = Column(String(20), nullable=False)
    recommended_arch = Column(String(50), nullable=False)
    details = Column(Text, nullable=False)  # JSON-encoded payload
    created_at = Column(DateTime, default=datetime.utcnow)


class ScalingRecord(Base):
    __tablename__ = "scaling_records"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    owner_sub = Column(String(128), nullable=True, index=True)
    current_instances = Column(Integer, nullable=False)
    recommended_instances = Column(Integer, nullable=False)
    current_cpu = Column(Float, nullable=False)
    current_memory = Column(Float, nullable=False)
    action = Column(String(50), nullable=False)
    cost_difference_usd = Column(Float, nullable=False)
    cost_difference_inr = Column(Float, nullable=False)
    details = Column(Text, nullable=False)  # JSON-encoded payload
    created_at = Column(DateTime, default=datetime.utcnow)


class CostRecord(Base):
    __tablename__ = "cost_records"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    owner_sub = Column(String(128), nullable=True, index=True)
    title = Column(String(120), nullable=False)
    iaas_cost_usd = Column(Float, nullable=False)
    paas_cost_usd = Column(Float, nullable=False)
    serverless_cost_usd = Column(Float, nullable=False)
    iaas_cost_inr = Column(Float, nullable=False)
    paas_cost_inr = Column(Float, nullable=False)
    serverless_cost_inr = Column(Float, nullable=False)
    optimal_architecture = Column(String(50), nullable=False)
    monthly_requests = Column(Float, nullable=False)
    breakdown_json = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class FailureRecord(Base):
    __tablename__ = "failure_records"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    owner_sub = Column(String(128), nullable=True, index=True)
    scenario_type = Column(String(100), nullable=False)
    total_instances = Column(Integer, nullable=False)
    failed_instances = Column(Integer, nullable=False)
    impact_level = Column(String(50), nullable=False)
    estimated_rto_seconds = Column(Integer, nullable=False)
    surviving_load = Column(Float, nullable=False)
    mitigation_strategy = Column(Text, nullable=False)
    timeline_json = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class MigrationRecord(Base):
    __tablename__ = "migration_records"

    id = Column(Integer, primary_key=True, index=True, autoincrement=True)
    owner_sub = Column(String(128), nullable=True, index=True)
    app_name = Column(String(120), nullable=False)
    architecture_style = Column(String(100), nullable=False)
    cloud_readiness_score = Column(Float, nullable=False)
    recommended_strategy = Column(String(50), nullable=False)  # 6 Rs
    recommended_model = Column(String(50), nullable=False)  # IaaS / PaaS / Serverless
    details = Column(Text, nullable=False)  # JSON
    created_at = Column(DateTime, default=datetime.utcnow)
