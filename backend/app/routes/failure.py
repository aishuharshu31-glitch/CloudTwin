"""Failure and recovery simulation route."""
import json
from datetime import datetime
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database.connection import get_db
from ..database.models import FailureRecord
from ..models.schemas import FailureRequest, FailureResponse
from ..services.failure_simulator import simulate_failure


router = APIRouter(prefix="/failure", tags=["Failure Simulator"])


@router.post("/simulate", response_model=FailureResponse)
def run_failure_simulation(req: FailureRequest, db: Session = Depends(get_db)) -> FailureResponse:
    """Injects faults into cloud architecture and simulates cascading effects and recovery."""
    result = simulate_failure(req)

    record = FailureRecord(
        scenario_type=result.scenario_name,
        total_instances=req.total_instances,
        failed_instances=result.failed_instances,
        impact_level=result.impact_level,
        estimated_rto_seconds=result.estimated_rto_seconds,
        surviving_load=result.surviving_node_cpu_surge_pct,
        mitigation_strategy=result.mitigation_steps[0] if result.mitigation_steps else "None",
        timeline_json=json.dumps(result.timeline_steps),
        created_at=datetime.utcnow(),
    )
    db.add(record)
    db.commit()

    return result
