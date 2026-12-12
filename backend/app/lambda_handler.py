"""AWS Lambda ASGI entrypoint for CloudTwin FastAPI backend via Mangum."""
from mangum import Mangum
from .main import app

handler = Mangum(app, lifespan="auto")
