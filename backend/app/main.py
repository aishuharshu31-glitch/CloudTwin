"""CloudTwin - Intelligent Cloud Architecture & Resource Optimization Platform.

Main FastAPI application module with secure CORS configuration and structured logging.
"""
import os
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse, JSONResponse

from .database.connection import init_db, SessionLocal
from .services.sample_data import seed_sample_data_if_empty

from .routes.dashboard import router as dashboard_router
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
    """Initializes tables and seeds demo data on application startup."""
    logger.info("Initializing SQLite database tables...")
    init_db()
    db = SessionLocal()
    try:
        logger.info("Verifying and seeding initial baseline data if needed...")
        seed_sample_data_if_empty(db)
    finally:
        db.close()
    logger.info("CloudTwin backend successfully started.")
    yield
    logger.info("CloudTwin backend shutting down.")


app = FastAPI(
    title="CloudTwin API",
    description="Intelligent Cloud Architecture & Resource Optimization Platform API. "
                "Simulate workloads, evaluate IaaS vs PaaS vs Serverless, test auto-scaling policies, "
                "compute cloud cost models, and run chaos engineering failure scenarios.",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# Secure CORS: Configurable origins without wildcard credentials vulnerability
raw_origins = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000,http://localhost:80,http://127.0.0.1:80,http://localhost"
)
allowed_origins = [orig.strip() for orig in raw_origins.split(",") if orig.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

# Request size validation: Reject payloads exceeding 1MB (HTTP 413)
MAX_REQUEST_BODY_SIZE = 1 * 1024 * 1024  # 1 MB


@app.middleware("http")
async def limit_request_body_size(request: Request, call_next):
    """Enforces incoming request size limits to guard against oversized payload denial of service."""
    content_length = request.headers.get("content-length")
    if content_length:
        try:
            if int(content_length) > MAX_REQUEST_BODY_SIZE:
                return JSONResponse(
                    status_code=413,
                    content={"detail": "Request payload exceeds maximum permitted size of 1MB."}
                )
        except ValueError:
            pass
    return await call_next(request)

# Register API routers with /api prefix
app.include_router(dashboard_router, prefix="/api")
app.include_router(simulation_router, prefix="/api")
app.include_router(architecture_router, prefix="/api")
app.include_router(scaling_router, prefix="/api")
app.include_router(cost_router, prefix="/api")
app.include_router(failure_router, prefix="/api")
app.include_router(migration_router, prefix="/api")
app.include_router(history_router, prefix="/api")


@app.get("/", include_in_schema=False)
def root_redirect():
    """Redirect root path to interactive Swagger documentation."""
    return RedirectResponse(url="/docs")
