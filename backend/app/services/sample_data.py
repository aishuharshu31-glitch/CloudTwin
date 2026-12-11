"""Initial database seeder with realistic sample records."""
import json
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
from ..database.models import (
    SimulationRecord,
    ArchitectureRecord,
    ScalingRecord,
    CostRecord,
    FailureRecord,
    MigrationRecord,
)


def seed_sample_data_if_empty(db: Session):
    """Checks if database is unseeded; if so, populates rich demonstration records."""
    existing = db.query(SimulationRecord).first()
    if existing:
        return  # Already seeded

    now = datetime.utcnow()

    # 1. Sample Simulation Record
    sim_points = [
        {"timestamp": i, "incoming_rps": 120 + (i * 2), "cpu_utilization": 45.0 + (i * 0.8), "memory_utilization": 52.0 + (i * 0.4), "response_time_ms": 24.0 + (i * 0.6), "server_load_pct": 55.0, "success_rate_pct": 99.9, "active_connections": 450, "dropped_requests_sec": 0}
        for i in range(1, 21)
    ]
    sim = SimulationRecord(
        name="FinTech E-Commerce Surge Baseline",
        profile="normal",
        virtual_users=600,
        instances=4,
        duration_seconds=30,
        peak_rps=165.0,
        avg_cpu=58.4,
        avg_memory=59.1,
        avg_latency=31.2,
        success_rate=99.9,
        dropped_requests=0,
        bottleneck="None (Healthy Headroom)",
        time_series_data=json.dumps(sim_points),
        created_at=now - timedelta(hours=3),
    )
    db.add(sim)

    # 2. Sample Architecture Record
    arch = ArchitectureRecord(
        app_name="CloudPay Gateway Microservices",
        app_type="microservices",
        daily_users=75000,
        peak_concurrency=3200,
        avg_rps=220.0,
        budget=1500.0,
        availability="99.95",
        recommended_arch="PaaS",
        details=json.dumps({
            "model": "PaaS (Managed Containers)",
            "monthly_cost_usd": 380.0,
            "monthly_cost_inr": 32870.0,
            "reason": "Optimal balance of container isolation, elastic scaling, and zero OS maintenance."
        }),
        created_at=now - timedelta(hours=5),
    )
    db.add(arch)

    # 3. Sample Scaling Record
    scaling = ScalingRecord(
        current_instances=2,
        recommended_instances=4,
        current_cpu=84.5,
        current_memory=79.2,
        action="scale_up",
        cost_difference_usd=140.16,
        cost_difference_inr=12123.84,
        details=json.dumps({
            "reason": "CPU exceeded 75% threshold (84.5%). Recommended scaling out by 2 nodes.",
            "expected_cpu": 42.3,
            "expected_memory": 51.5,
        }),
        created_at=now - timedelta(hours=8),
    )
    db.add(scaling)

    # 4. Sample Cost Record
    cost = CostRecord(
        title="Enterprise API Cost Matrix",
        iaas_cost_usd=285.50,
        paas_cost_usd=215.20,
        serverless_cost_usd=142.80,
        iaas_cost_inr=24695.75,
        paas_cost_inr=18614.80,
        serverless_cost_inr=12352.20,
        optimal_architecture="Serverless",
        monthly_requests=4500000.0,
        breakdown_json=json.dumps([
            {"category": "Compute & Execution", "iaas": 140.0, "paas": 110.0, "serverless": 45.0},
            {"category": "Storage & DB", "iaas": 55.0, "paas": 60.0, "serverless": 42.0},
            {"category": "Networking & API Gateway", "iaas": 45.5, "paas": 30.2, "serverless": 55.8},
            {"category": "Load Balancing / Platform", "iaas": 45.0, "paas": 15.0, "serverless": 0.0},
        ]),
        created_at=now - timedelta(hours=12),
    )
    db.add(cost)

    # 5. Sample Failure Record
    fail = FailureRecord(
        scenario_type="Single Compute Node Hard Crash",
        total_instances=4,
        failed_instances=1,
        impact_level="Low (Graceful Degraded State)",
        estimated_rto_seconds=45,
        surviving_load=65.2,
        mitigation_strategy="ALB health checks evacuated node #2. Auto Scaling Group launched healthy replacement in 45s.",
        timeline_json=json.dumps([
            {"time_sec": 0, "event": "Worker Node #2 lost heartbeat."},
            {"time_sec": 15, "event": "Health check marked node unhealthy."},
            {"time_sec": 45, "event": "Replacement node registered."},
        ]),
        created_at=now - timedelta(days=1),
    )
    db.add(fail)

    # 6. Sample Migration Record
    mig = MigrationRecord(
        app_name="Legacy Oracle ERP Suite",
        architecture_style="monolithic",
        cloud_readiness_score=68.0,
        recommended_strategy="Replatform",
        recommended_model="PaaS (Managed Containers)",
        details=json.dumps({
            "phases_count": 5,
            "estimated_weeks": 12,
            "primary_benefit": "Eliminates database maintenance overhead and introduces automated blue-green deployments."
        }),
        created_at=now - timedelta(days=2),
    )
    db.add(mig)

    db.commit()
