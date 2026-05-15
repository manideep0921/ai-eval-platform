import logging
import sys
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from app.core.config import settings
from app.core.database import init_db, engine
from app.api.evaluations import router as evaluations_router
from app.api.adversarial import router as adversarial_router
from app.api.hallucination import router as hallucination_router
from app.api.regression import router as regression_router


logging.basicConfig(
    level=logging.DEBUG if settings.debug else logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    stream=sys.stdout,
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    if not settings.anthropic_api_key:
        logger.error(
            "ANTHROPIC_API_KEY is not set. All AI endpoints will fail. "
            "Set it in your .env file or environment."
        )
    else:
        logger.info("Anthropic API key configured.")

    await init_db()
    logger.info("Database initialized.")
    yield
    await engine.dispose()
    logger.info("Database connections closed.")


app = FastAPI(
    title="AI Evaluation Platform",
    description="Autonomous AI Evaluation & Self-Improvement Platform",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(evaluations_router, prefix="/api")
app.include_router(adversarial_router, prefix="/api")
app.include_router(hallucination_router, prefix="/api")
app.include_router(regression_router, prefix="/api")


@app.get("/")
async def root():
    return {
        "name": "AI Evaluation Platform",
        "version": "1.0.0",
        "status": "operational",
        "docs": "/docs",
    }


@app.get("/health")
async def health():
    """Health check that verifies database connectivity."""
    db_ok = False
    try:
        async with engine.connect() as conn:
            await conn.execute(__import__("sqlalchemy").text("SELECT 1"))
        db_ok = True
    except Exception as exc:
        logger.warning("Health check: database unreachable: %s", exc)

    return {
        "status": "healthy" if db_ok else "degraded",
        "database": "ok" if db_ok else "unreachable",
        "api_key_configured": bool(settings.anthropic_api_key),
    }
