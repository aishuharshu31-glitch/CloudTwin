"""Cloud migration advisor route."""
import json
from datetime import datetime
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database.connection import get_db
from ..database.models import MigrationRecord
from ..models.schemas import MigrationRequest, MigrationResponse
from ..services.migration_advisor import analyze_migration


router = APIRouter(prefix="/migration", tags=["Migration Advisor"])


@router.post("/analyze", response_model=MigrationResponse)
def analyze_application_migration(req: MigrationRequest, db: Session = Depends(get_db)) -> MigrationResponse:
    """Analyzes application readiness and maps it to the 6 Rs migration strategy."""
    result = analyze_migration(req)

    record = MigrationRecord(
        app_name=req.app_name,
        architecture_style=req.architecture_style,
        cloud_readiness_score=float(result.cloud_readiness_score),
        recommended_strategy=result.recommended_strategy,
        recommended_model=result.recommended_cloud_model,
        details=json.dumps(result.model_dump()),
        created_at=datetime.utcnow(),
    )
    db.add(record)
    db.commit()

    return result
