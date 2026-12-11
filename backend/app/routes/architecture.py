"""Architecture recommendation route."""
import json
from datetime import datetime
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database.connection import get_db
from ..database.models import ArchitectureRecord
from ..models.schemas import ArchitectureRequest, ArchitectureResponse
from ..services.architecture_recommender import recommend_architecture


router = APIRouter(prefix="/architecture", tags=["Architecture"])


@router.post("/recommend", response_model=ArchitectureResponse)
def get_architecture_recommendation(req: ArchitectureRequest, db: Session = Depends(get_db)) -> ArchitectureResponse:
    """Evaluates cloud requirements and returns comparative IaaS vs PaaS vs Serverless analysis."""
    result = recommend_architecture(req)

    # Persist to database
    record = ArchitectureRecord(
        app_name=req.app_name,
        app_type=req.app_type,
        daily_users=req.daily_users,
        peak_concurrency=req.peak_concurrency,
        avg_rps=req.avg_rps,
        budget=req.monthly_budget_usd,
        availability=req.availability_sla,
        recommended_arch=result.recommended_architecture,
        details=json.dumps(result.model_dump()),
        created_at=datetime.utcnow(),
    )
    db.add(record)
    db.commit()

    return result
