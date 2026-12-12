"""Dashboard routes providing consolidated cloud metrics and real-time telemetry."""
import json
import logging
import os
from datetime import datetime
from typing import Dict, Any, List
from fastapi import APIRouter, Depends
from ..database.repository import RecordRepository, get_public_repository, get_repository
from ..database.models import SimulationRecord, ScalingRecord, CostRecord, FailureRecord
from ..models.schemas import DashboardResponse, DashboardKPIs, DashboardAlert
from ..services.cost_optimizer import estimate_cloud_cost
from ..models.schemas import CostRequest


router = APIRouter(tags=["Dashboard"])
health_router = APIRouter(tags=["Health"])
logger = logging.getLogger(__name__)


@health_router.get("/health", include_in_schema=False)
def get_health(repo: RecordRepository = Depends(get_public_repository)) -> Dict[str, Any]:
    """Report API and database health based on a real connectivity check."""
    try:
        _, database_engine = repo.check_health()
        database = "connected"
    except Exception:
        logger.exception("Database health check failed")
        database = "unavailable"
    result = {
        "status": "healthy" if database == "connected" else "degraded",
        "service": "CloudTwin API",
        "version": "1.0.0",
        "timestamp": datetime.utcnow().isoformat(),
    }
    if os.getenv("APP_ENV", "local").strip().lower() not in {"production", "prod"} and not os.getenv("AWS_LAMBDA_FUNCTION_NAME"):
        result.update({"database": database, "database_engine": database_engine if database == "connected" else "unknown"})
    return result


@router.get("/cloud/status")
def get_cloud_status(repo: RecordRepository = Depends(get_public_repository)) -> Dict[str, Any]:
    """Return configured deployment metadata and real persistence check without inventing AWS telemetry."""
    region = os.getenv("AWS_REGION") or os.getenv("AWS_DEFAULT_REGION")
    api_url = os.getenv("CLOUDTWIN_PUBLIC_API_URL")
    frontend_url = os.getenv("CLOUDTWIN_FRONTEND_URL")
    adapter = os.getenv("CLOUDTWIN_DATABASE_ADAPTER", "sqlite").strip().lower()
    table_name = os.getenv("DYNAMODB_TABLE_NAME") or None
    function_name = os.getenv("AWS_LAMBDA_FUNCTION_NAME")
    hosted = bool(function_name)

    db_reachable = False
    try:
        db_reachable, _ = repo.check_health()
    except Exception:
        db_reachable = False

    if adapter == "dynamodb":
        db_status = (
            f"DynamoDB table '{table_name}' reachable"
            if db_reachable and table_name
            else f"DynamoDB table '{table_name}' configured (unreachable)"
            if table_name
            else "DynamoDB table name not configured"
        )
    else:
        db_status = "local SQLite repository"

    return {
        "provider": "AWS",
        "connection": "verified_runtime" if (hosted and db_reachable) else "unverified",
        "region": region,
        "region_configured": bool(region),
        "runtime": "AWS Lambda" if hosted else "local process",
        "backend_deployment": f"running in Lambda ({function_name})" if hosted else "not deployed / local runtime",
        "api_url": api_url,
        "frontend_url": frontend_url,
        "database": {
            "adapter": adapter,
            "dynamodb_target_configured": adapter == "dynamodb" and bool(table_name),
            "table_name": table_name if adapter == "dynamodb" else None,
            "reachable": db_reachable,
            "status": db_status,
        },
        "metrics": (
            "CloudWatch Logs active on Lambda runtime; no browser-side AWS SDK telemetry"
            if hosted
            else "unavailable until deployed to AWS Lambda"
        ),
        "source": "live runtime configuration & database health check; no browser-side AWS credentials",
    }


@router.get("/dashboard", response_model=DashboardResponse)
def get_dashboard_data(repo: RecordRepository = Depends(get_repository)) -> DashboardResponse:
    """Aggregates real-time KPIs, historical trends, alerts, and optimization recommendations.

    Generates telemetry charts directly from persisted simulation time-series data.
    """
    # Fetch most recent simulation run
    latest_sim = repo.latest(SimulationRecord)
    recent_sims = repo.list_recent(SimulationRecord, 5)
    latest_cost = repo.latest(CostRecord)

    # Determine data source and baseline values
    if latest_sim:
        is_sample = "Baseline" in latest_sim.name or latest_sim.id == 1
        data_source = "sample_baseline" if is_sample else "persisted_simulation"
        active_instances = latest_sim.instances
        cpu_val = latest_sim.avg_cpu
        mem_val = latest_sim.avg_memory
        rps_val = latest_sim.peak_rps
        is_saturated = latest_sim.dropped_requests > 0 or cpu_val > 85.0
        health_score = max(30.0, round(100.0 - (cpu_val * 0.35) - (min(50, latest_sim.dropped_requests) * 0.4), 1))

        # Parse actual time-series telemetry from latest simulation
        parsed_ts = []
        try:
            if latest_sim.time_series_data:
                parsed_ts = json.loads(latest_sim.time_series_data)
        except Exception:
            parsed_ts = []
    else:
        # Empty state defaults when no simulations exist
        data_source = "empty_state"
        active_instances = 1
        cpu_val = 12.0
        mem_val = 28.0
        rps_val = 0.0
        is_saturated = False
        health_score = 100.0
        parsed_ts = []

    # Build actual telemetry graphs from persisted simulation points
    cpu_history: List[Dict[str, Any]] = []
    memory_history: List[Dict[str, Any]] = []
    traffic_history: List[Dict[str, Any]] = []

    if parsed_ts and len(parsed_ts) > 0:
        # Sample evenly across duration (up to 12 data points for clean visualization)
        step = max(1, len(parsed_ts) // 10)
        sampled = parsed_ts[::step]
        if parsed_ts[-1] not in sampled:
            sampled.append(parsed_ts[-1])

        for pt in sampled:
            t_label = f"T+{pt.get('timestamp', 0)}s"
            cpu_history.append({
                "time": t_label,
                "cpu": pt.get("cpu_utilization", 0.0),
                "threshold": 75,
            })
            memory_history.append({
                "time": t_label,
                "memory": pt.get("memory_utilization", 0.0),
                "threshold": 80,
            })
            traffic_history.append({
                "time": t_label,
                "rps": pt.get("incoming_rps", 0.0),
                "p95_latency": pt.get("response_time_ms", 18.0),
            })
    else:
        # Empty fallback points
        for t in [0, 5, 10, 15, 20]:
            t_label = f"T+{t}s"
            cpu_history.append({"time": t_label, "cpu": cpu_val, "threshold": 75})
            memory_history.append({"time": t_label, "memory": mem_val, "threshold": 80})
            traffic_history.append({"time": t_label, "rps": rps_val, "p95_latency": 18.0})

    # Cost comparison: Use actual persisted CostRecord or execute pricing model
    if latest_cost:
        iaas_cost = latest_cost.iaas_cost_usd
        paas_cost = latest_cost.paas_cost_usd
        serv_cost = latest_cost.serverless_cost_usd
        iaas_inr = latest_cost.iaas_cost_inr
        paas_inr = latest_cost.paas_cost_inr
        serv_inr = latest_cost.serverless_cost_inr
        monthly_cost_usd = iaas_cost
        monthly_cost_inr = iaas_inr
    else:
        # Compute baseline from active instances
        calc_res = estimate_cloud_cost(CostRequest(monthly_requests=max(100000.0, rps_val * 86400 * 30)))
        iaas_cost = calc_res.iaas_total_usd
        paas_cost = calc_res.paas_total_usd
        serv_cost = calc_res.serverless_total_usd
        iaas_inr = calc_res.iaas_total_inr
        paas_inr = calc_res.paas_total_inr
        serv_inr = calc_res.serverless_total_inr
        monthly_cost_usd = iaas_cost
        monthly_cost_inr = iaas_inr

    cost_comparison = [
        {"name": "IaaS (EC2/VM)", "usd": round(iaas_cost, 2), "inr": round(iaas_inr, 2)},
        {"name": "PaaS (Containers)", "usd": round(paas_cost, 2), "inr": round(paas_inr, 2)},
        {"name": "Serverless", "usd": round(serv_cost, 2), "inr": round(serv_inr, 2)},
    ]

    # Resource allocation: Derived from real instance capacity & storage
    compute_share = max(20, min(65, int(cpu_val * 0.5 + 20)))
    mem_share = max(15, min(45, int(mem_val * 0.35 + 10)))
    storage_share = 15
    network_share = max(5, 100 - (compute_share + mem_share + storage_share))

    resource_allocation = [
        {"name": "Compute (vCPU)", "value": compute_share, "color": "#06b6d4"},
        {"name": "Memory (RAM)", "value": mem_share, "color": "#3b82f6"},
        {"name": "Storage (SSD)", "value": storage_share, "color": "#8b5cf6"},
        {"name": "Network Egress", "value": network_share, "color": "#10b981"},
    ]

    # Generate dynamic alerts based on live simulation metrics
    alerts: List[DashboardAlert] = []
    if latest_sim and latest_sim.dropped_requests > 0:
        alerts.append(
            DashboardAlert(
                id="alt-drop",
                level="critical",
                title=f"Capacity Saturation: {latest_sim.dropped_requests} Dropped Requests",
                message=f"Cluster queue overflowed. {latest_sim.bottleneck or 'Immediate scale-out required'}.",
                timestamp="Latest Run",
                component="Queue Ingress",
            )
        )
    if cpu_val > 75.0:
        alerts.append(
            DashboardAlert(
                id="alt-cpu-high",
                level="critical" if cpu_val > 88 else "warning",
                title=f"CPU High Watermark Breach ({cpu_val}%)",
                message="Target scaling threshold (75%) exceeded. Horizontal scale-out recommended.",
                timestamp="Latest Run",
                component="Compute Cluster",
            )
        )
    if mem_val > 80.0:
        alerts.append(
            DashboardAlert(
                id="alt-mem-high",
                level="warning",
                title=f"Memory Pressure Alert ({mem_val}%)",
                message="Resident memory working set approaching buffer ceiling (80%).",
                timestamp="Latest Run",
                component="Memory Pool",
            )
        )
    if not alerts:
        alerts.append(
            DashboardAlert(
                id="alt-optimal",
                level="info",
                title="Nominal Infrastructure Health",
                message="All simulated nodes operating within healthy performance envelopes. Latency within SLA.",
                timestamp="Live",
                component="Health Monitor",
            )
        )

    recommendations = [
        {
            "id": "rec-1",
            "category": "Cost Optimization",
            "title": "Evaluate Serverless vs PaaS",
            "impact": f"Potential savings: ${abs(round(iaas_cost - min(paas_cost, serv_cost), 2))}/mo by adopting optimized tier.",
            "urgency": "Medium",
        },
        {
            "id": "rec-2",
            "category": "High Availability",
            "title": "Multi-AZ Redundancy",
            "impact": "Distribute cluster across at least 2 Availability Zones to survive hardware outages.",
            "urgency": "High",
        },
        {
            "id": "rec-3",
            "category": "Auto-Scaling",
            "title": "Configure Target Tracking Policy",
            "impact": "Set 70% CPU target tracking to prevent connection queue saturation.",
            "urgency": "High" if cpu_val > 75 else "Low",
        },
    ]

    recent_summary = []
    for s in recent_sims:
        recent_summary.append({
            "id": s.id,
            "name": s.name,
            "profile": s.profile,
            "instances": s.instances,
            "peak_rps": s.peak_rps,
            "avg_cpu": s.avg_cpu,
            "success_rate": s.success_rate,
            "created_at": s.created_at.strftime("%Y-%m-%d %H:%M:%S") if s.created_at else "Recently",
        })

    kpis = DashboardKPIs(
        active_instances=active_instances,
        cpu_utilization=cpu_val,
        memory_utilization=mem_val,
        estimated_monthly_cost_usd=monthly_cost_usd,
        estimated_monthly_cost_inr=monthly_cost_inr,
        incoming_rps=rps_val,
        health_score=health_score,
        simulation_status=f"Telemetry: {latest_sim.name}" if latest_sim else "Ready for Simulation",
        active_alert_count=len(alerts),
        data_source=data_source,
    )

    return DashboardResponse(
        kpis=kpis,
        cpu_history=cpu_history,
        memory_history=memory_history,
        traffic_history=traffic_history,
        cost_comparison=cost_comparison,
        resource_allocation=resource_allocation,
        system_alerts=alerts,
        recommendations=recommendations,
        recent_simulations=recent_summary,
    )
