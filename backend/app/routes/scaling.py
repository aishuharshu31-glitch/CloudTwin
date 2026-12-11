"""Auto-scaling recommendation route."""
import json
from datetime import datetime
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database.connection import get_db
from ..database.models import ScalingRecord
from ..models.schemas import ScalingRequest, ScalingResponse
from ..services.autoscaling_engine import evaluate_autoscaling


router = APIRouter(prefix="/scaling", tags=["Auto-Scaling"])


@router.post("/recommend", response_model=ScalingResponse)
def get_scaling_recommendation(req: ScalingRequest, db: Session = Depends(get_db)) -> ScalingResponse:
    """Evaluates utilization metrics and calculates scaling decisions with cost deltas."""
    result = evaluate_autoscaling(req)

    # Persist scaling evaluation
    record = ScalingRecord(
        current_instances=result.current_instances,
        recommended_instances=result.recommended_instances,
        current_cpu=req.current_cpu_utilization,
        current_memory=req.current_memory_utilization,
        action=result.action,
        cost_difference_usd=result.monthly_cost_diff_usd,
        cost_difference_inr=result.monthly_cost_diff_inr,
        details=json.dumps(result.model_dump()),
        created_at=datetime.utcnow(),
    )
    db.add(record)
    db.commit()

    return result
