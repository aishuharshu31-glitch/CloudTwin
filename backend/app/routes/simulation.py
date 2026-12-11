"""Traffic simulation route."""
import json
from datetime import datetime
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database.connection import get_db
from ..database.models import SimulationRecord
from ..models.schemas import SimulationRequest, SimulationResponse
from ..services.simulation_engine import calculate_simulation


router = APIRouter(prefix="/simulation", tags=["Simulation"])


@router.post("/run", response_model=SimulationResponse)
def run_simulation(req: SimulationRequest, db: Session = Depends(get_db)) -> SimulationResponse:
    """Executes deterministic workload simulation and optionally persists to SQLite."""
    result = calculate_simulation(req)

    if req.save_to_history:
        record = SimulationRecord(
            name=f"{req.profile.capitalize()} Workload ({req.server_instances} Nodes)",
            profile=req.profile,
            virtual_users=req.virtual_users,
            instances=req.server_instances,
            duration_seconds=req.duration_seconds,
            peak_rps=result.summary.peak_rps,
            avg_cpu=result.summary.avg_cpu_pct,
            avg_memory=result.summary.avg_memory_pct,
            avg_latency=result.summary.avg_latency_ms,
            success_rate=result.summary.overall_success_rate,
            dropped_requests=result.summary.total_dropped_requests,
            bottleneck=result.summary.bottleneck_identified,
            time_series_data=json.dumps([p.model_dump() for p in result.time_series]),
            created_at=datetime.utcnow(),
        )
        db.add(record)
        db.commit()
        db.refresh(record)
        result.id = record.id

    return result
