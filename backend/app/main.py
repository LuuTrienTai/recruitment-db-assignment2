import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.analytics import router as analytics_router
from app.api.auth import router as auth_router
from app.api.job_postings import router as job_postings_router
from app.db.connection import database_cursor

app = FastAPI(title="TalentHub Recruitment Database API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        origin.strip().rstrip("/")
        for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
        if origin.strip()
    ],
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)
app.include_router(auth_router)
app.include_router(job_postings_router)
app.include_router(analytics_router)


@app.get("/api/health/db")
def database_health():
    with database_cursor() as cursor:
        cursor.execute("SELECT 1 AS connected")
        return {"connected": cursor.fetchone()["connected"] == 1}
