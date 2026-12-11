"""Cloud cost estimation route."""
import json
from datetime import datetime
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database.connection import get_db
from ..database.models import CostRecord
from ..models.schemas import CostRequest, CostResponse
from ..services.cost_optimizer import estimate_cloud_cost


router = APIRouter(prefix="/cost", tags=["Cost Optimizer"])


@router.post("/estimate", response_model=CostResponse)
def estimate_cost(req: CostRequest, db: Session = Depends(get_db)) -> CostResponse:
    """Calculates granular multi-cloud cost models for IaaS, PaaS, and Serverless."""
    result = estimate_cloud_cost(req)

    # Persist cost calculation
    record = CostRecord(
        title=f"Cost Model ({int(req.monthly_requests / 1_000_000)}M Req/Mo)",
        iaas_cost_usd=result.iaas_total_usd,
        paas_cost_usd=result.paas_total_usd,
        serverless_cost_usd=result.serverless_total_usd,
        iaas_cost_inr=result.iaas_total_inr,
        paas_cost_inr=result.paas_total_inr,
        serverless_cost_inr=result.serverless_total_inr,
        optimal_architecture=result.most_economical,
        monthly_requests=req.monthly_requests,
        breakdown_json=json.dumps([item.model_dump() for item in result.breakdown]),
        created_at=datetime.utcnow(),
    )
    db.add(record)
    db.commit()

    return result
