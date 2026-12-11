"""History persistence and retrieval routes."""
import json
from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from ..database.connection import get_db
from ..database.models import (
    SimulationRecord,
    ArchitectureRecord,
    ScalingRecord,
    CostRecord,
    FailureRecord,
    MigrationRecord,
)


router = APIRouter(prefix="/history", tags=["History"])


@router.get("")
def list_history(
    module: Optional[str] = Query(None, description="simulation, architecture, scaling, cost, failure, migration"),
    db: Session = Depends(get_db)
) -> List[Dict[str, Any]]:
    """Retrieves consolidated historical timeline across all platform modules."""
    items: List[Dict[str, Any]] = []

    if not module or module == "simulation":
        sims = db.query(SimulationRecord).order_by(SimulationRecord.created_at.desc()).limit(20).all()
        for s in sims:
            items.append({
                "id": s.id,
                "module": "simulation",
                "title": s.name,
                "metric_label": "Peak RPS",
                "metric_value": f"{s.peak_rps} req/s",
                "secondary_metric": f"{s.instances} Nodes • {s.avg_cpu}% CPU",
                "status": "Healthy" if s.dropped_requests == 0 else "Degraded",
                "created_at": s.created_at.strftime("%Y-%m-%d %H:%M:%S") if s.created_at else "",
            })

    if not module or module == "architecture":
        archs = db.query(ArchitectureRecord).order_by(ArchitectureRecord.created_at.desc()).limit(20).all()
        for a in archs:
            items.append({
                "id": a.id,
                "module": "architecture",
                "title": f"Arch: {a.app_name}",
                "metric_label": "Selected Model",
                "metric_value": a.recommended_arch,
                "secondary_metric": f"{a.daily_users:,} users/day • ${a.budget}/mo",
                "status": "Evaluated",
                "created_at": a.created_at.strftime("%Y-%m-%d %H:%M:%S") if a.created_at else "",
            })

    if not module or module == "scaling":
        scalings = db.query(ScalingRecord).order_by(ScalingRecord.created_at.desc()).limit(20).all()
        for sc in scalings:
            items.append({
                "id": sc.id,
                "module": "scaling",
                "title": f"Auto-Scale: {sc.action.upper()}",
                "metric_label": "Instance Shift",
                "metric_value": f"{sc.current_instances} ➔ {sc.recommended_instances}",
                "secondary_metric": f"CPU: {sc.current_cpu}% • Cost Delta: ${sc.cost_difference_usd}/mo",
                "status": "Executed",
                "created_at": sc.created_at.strftime("%Y-%m-%d %H:%M:%S") if sc.created_at else "",
            })

    if not module or module == "cost":
        costs = db.query(CostRecord).order_by(CostRecord.created_at.desc()).limit(20).all()
        for c in costs:
            items.append({
                "id": c.id,
                "module": "cost",
                "title": c.title,
                "metric_label": "Best Tier",
                "metric_value": f"{c.optimal_architecture} (${c.serverless_cost_usd:.2f})",
                "secondary_metric": f"IaaS: ${c.iaas_cost_usd:.2f} • PaaS: ${c.paas_cost_usd:.2f}",
                "status": "Calculated",
                "created_at": c.created_at.strftime("%Y-%m-%d %H:%M:%S") if c.created_at else "",
            })

    if not module or module == "failure":
        failures = db.query(FailureRecord).order_by(FailureRecord.created_at.desc()).limit(20).all()
        for f in failures:
            items.append({
                "id": f.id,
                "module": "failure",
                "title": f"Chaos: {f.scenario_type}",
                "metric_label": "Recovery Time (RTO)",
                "metric_value": f"{f.estimated_rto_seconds}s",
                "secondary_metric": f"Surviving Load: +{f.surviving_load}%",
                "status": f.impact_level,
                "created_at": f.created_at.strftime("%Y-%m-%d %H:%M:%S") if f.created_at else "",
            })

    if not module or module == "migration":
        migs = db.query(MigrationRecord).order_by(MigrationRecord.created_at.desc()).limit(20).all()
        for m in migs:
            items.append({
                "id": m.id,
                "module": "migration",
                "title": f"Migration: {m.app_name}",
                "metric_label": "Strategy",
                "metric_value": m.recommended_strategy,
                "secondary_metric": f"Cloud Readiness: {m.cloud_readiness_score:.0f}/100",
                "status": "Planned",
                "created_at": m.created_at.strftime("%Y-%m-%d %H:%M:%S") if m.created_at else "",
            })

    # Sort all items by created_at descending
    items.sort(key=lambda x: x["created_at"], reverse=True)
    return items


@router.get("/{module}/{item_id}")
def get_history_detail(module: str, item_id: int, db: Session = Depends(get_db)) -> Dict[str, Any]:
    """Retrieves full serialized payload of any saved historical scenario."""
    if module == "simulation":
        rec = db.query(SimulationRecord).filter(SimulationRecord.id == item_id).first()
        if not rec:
            raise HTTPException(status_code=404, detail="Simulation record not found")
        return {
            "id": rec.id,
            "module": "simulation",
            "name": rec.name,
            "profile": rec.profile,
            "instances": rec.instances,
            "duration": rec.duration_seconds,
            "peak_rps": rec.peak_rps,
            "avg_cpu": rec.avg_cpu,
            "avg_memory": rec.avg_memory,
            "avg_latency": rec.avg_latency,
            "success_rate": rec.success_rate,
            "bottleneck": rec.bottleneck,
            "time_series": json.loads(rec.time_series_data) if rec.time_series_data else [],
            "created_at": rec.created_at.isoformat() if rec.created_at else "",
        }
    elif module == "architecture":
        rec = db.query(ArchitectureRecord).filter(ArchitectureRecord.id == item_id).first()
        if not rec:
            raise HTTPException(status_code=404, detail="Architecture record not found")
        return {
            "id": rec.id,
            "module": "architecture",
            "app_name": rec.app_name,
            "recommended": rec.recommended_arch,
            "details": json.loads(rec.details) if rec.details else {},
            "created_at": rec.created_at.isoformat() if rec.created_at else "",
        }
    elif module == "scaling":
        rec = db.query(ScalingRecord).filter(ScalingRecord.id == item_id).first()
        if not rec:
            raise HTTPException(status_code=404, detail="Scaling record not found")
        return {
            "id": rec.id,
            "module": "scaling",
            "action": rec.action,
            "current": rec.current_instances,
            "recommended": rec.recommended_instances,
            "details": json.loads(rec.details) if rec.details else {},
            "created_at": rec.created_at.isoformat() if rec.created_at else "",
        }
    elif module == "cost":
        rec = db.query(CostRecord).filter(CostRecord.id == item_id).first()
        if not rec:
            raise HTTPException(status_code=404, detail="Cost record not found")
        return {
            "id": rec.id,
            "module": "cost",
            "title": rec.title,
            "iaas_usd": rec.iaas_cost_usd,
            "paas_usd": rec.paas_cost_usd,
            "serverless_usd": rec.serverless_cost_usd,
            "breakdown": json.loads(rec.breakdown_json) if rec.breakdown_json else [],
            "created_at": rec.created_at.isoformat() if rec.created_at else "",
        }
    elif module == "failure":
        rec = db.query(FailureRecord).filter(FailureRecord.id == item_id).first()
        if not rec:
            raise HTTPException(status_code=404, detail="Failure record not found")
        return {
            "id": rec.id,
            "module": "failure",
            "scenario": rec.scenario_type,
            "impact": rec.impact_level,
            "rto_sec": rec.estimated_rto_seconds,
            "timeline": json.loads(rec.timeline_json) if rec.timeline_json else [],
            "mitigation": rec.mitigation_strategy,
            "created_at": rec.created_at.isoformat() if rec.created_at else "",
        }
    elif module == "migration":
        rec = db.query(MigrationRecord).filter(MigrationRecord.id == item_id).first()
        if not rec:
            raise HTTPException(status_code=404, detail="Migration record not found")
        return {
            "id": rec.id,
            "module": "migration",
            "app_name": rec.app_name,
            "strategy": rec.recommended_strategy,
            "score": rec.cloud_readiness_score,
            "details": json.loads(rec.details) if rec.details else {},
            "created_at": rec.created_at.isoformat() if rec.created_at else "",
        }
    else:
        raise HTTPException(status_code=400, detail="Unknown module specified")


@router.delete("/{module}/{item_id}")
def delete_history_item(module: str, item_id: int, db: Session = Depends(get_db)) -> Dict[str, str]:
    """Deletes an item from SQLite history."""
    model_map = {
        "simulation": SimulationRecord,
        "architecture": ArchitectureRecord,
        "scaling": ScalingRecord,
        "cost": CostRecord,
        "failure": FailureRecord,
        "migration": MigrationRecord,
    }
    model = model_map.get(module)
    if not model:
        raise HTTPException(status_code=400, detail="Invalid module")

    rec = db.query(model).filter(model.id == item_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Item not found")

    db.delete(rec)
    db.commit()
    return {"message": f"Successfully deleted {module} record #{item_id}"}
