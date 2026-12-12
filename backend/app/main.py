"""CloudTwin - Intelligent Cloud Architecture & Resource Optimization Platform.

Main FastAPI application module with secure CORS configuration and structured logging.
"""
import os
import logging
from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse, JSONResponse

from .database.connection import init_db, SessionLocal
from .database.repository import RepositoryError, validate_database_runtime
from .security.auth import require_authenticated_user, validate_auth_runtime
from .security.middleware import RequestSizeLimitMiddleware
from .services.sample_data import seed_sample_data_if_empty

from .routes.dashboard import router as dashboard_router, health_router
from .routes.simulation import router as simulation_router
from .routes.architecture import router as architecture_router
from .routes.scaling import router as scaling_router
from .routes.cost import router as cost_router
from .routes.failure import router as failure_router
from .routes.migration import router as migration_router
from .routes.history import router as history_router

# Setup structured logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("cloudtwin")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Validates security/database configuration and initializes local SQLite when selected."""
    validate_auth_runtime()
    validate_database_runtime()
    adapter = os.getenv("CLOUDTWIN_DATABASE_ADAPTER", "sqlite").strip().lower()
    if adapter == "sqlite":
        logger.info("Initializing the configured local SQLite database...")
        init_db()
        if os.getenv("SEED_DEMO_DATA", "true").strip().lower() in {"1", "true", "yes"}:
            db = SessionLocal()
            try:
                logger.info("Verifying and seeding initial baseline data if needed...")
                seed_sample_data_if_empty(db)
            finally:
                db.close()
    else:
        logger.info("CloudTwin using %s persistence adapter.", adapter)
    logger.info("CloudTwin backend successfully started.")
    yield
    logger.info("CloudTwin backend shutting down.")


is_production = os.getenv("APP_ENV", "local").strip().lower() in {"production", "prod"} or bool(os.getenv("AWS_LAMBDA_FUNCTION_NAME"))
app = FastAPI(
    title="CloudTwin API",
    description="Intelligent Cloud Architecture & Resource Optimization Platform API. "
                "Simulate workloads, evaluate IaaS vs PaaS vs Serverless, test auto-scaling policies, "
                "compute cloud cost models, and run chaos engineering failure scenarios.",
    version="1.0.0",
    lifespan=lifespan,
    docs_url=None if is_production else "/docs",
    redoc_url=None if is_production else "/redoc",
)

# Secure CORS: Configurable origins without wildcard credentials vulnerability
raw_origins = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000,http://localhost:80,http://127.0.0.1:80,http://localhost"
)
allowed_origins = [orig.strip() for orig in raw_origins.split(",") if orig.strip()]

app.add_middleware(RequestSizeLimitMiddleware, max_body_size=1 * 1024 * 1024)
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

# Public health is intentionally separate; application/data routes require auth in Cognito mode.
app.include_router(health_router, prefix="/api")
protected = [Depends(require_authenticated_user)]
app.include_router(dashboard_router, prefix="/api", dependencies=protected)
app.include_router(simulation_router, prefix="/api", dependencies=protected)
app.include_router(architecture_router, prefix="/api", dependencies=protected)
app.include_router(scaling_router, prefix="/api", dependencies=protected)
app.include_router(cost_router, prefix="/api", dependencies=protected)
app.include_router(failure_router, prefix="/api", dependencies=protected)
app.include_router(migration_router, prefix="/api", dependencies=protected)
app.include_router(history_router, prefix="/api", dependencies=protected)


@app.exception_handler(RepositoryError)
async def repository_error_handler(request: Request, exc: RepositoryError):
    logger.error("Persistence operation failed for %s %s", request.method, request.url.path)
    return JSONResponse(status_code=503, content={"detail": "CloudTwin persistence is temporarily unavailable"})


@app.get("/", include_in_schema=False)
def root_redirect():
    """Redirect root path to interactive Swagger documentation."""
    if is_production:
        return {"service": "CloudTwin API", "status": "running"}
    return RedirectResponse(url="/docs")
