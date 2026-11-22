from fastapi import FastAPI
from sqlalchemy import text

from app.api.v1.router import router as v1_router
from app.db.session import engine
from fastapi import FastAPI, Depends
from app.core.security import require_analytics_admin
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings

app = FastAPI(
    title="AI Usage Analytics",
    version="1.0.0"
)

allowed_origins = [
    origin.strip()
    for origin in settings.CORS_ALLOWED_ORIGINS.split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)



app.include_router(v1_router, prefix="/api/v1")


@app.get("/")
async def root():
    return {
        "message": "AI Usage Analytics API Running"
    }


@app.get("/health")
async def health():
    return {
        "status": "healthy"
    }


@app.get(
    "/db-check",
    dependencies=[Depends(require_analytics_admin)],
)
async def db_check():
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))

    return {
        "database": "connected"
    }