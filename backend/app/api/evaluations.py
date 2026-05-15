from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc, func
from pydantic import BaseModel, field_validator
from typing import Optional, List
import logging

from app.core.database import get_db
from app.models.evaluation import EvaluationRun, EvalStatus
from app.services.ai_service import evaluate_prompt, multi_agent_debate

logger = logging.getLogger(__name__)

MAX_PROMPT_LENGTH = 8000
MAX_NAME_LENGTH = 200

router = APIRouter(prefix="/evaluations", tags=["evaluations"])


class CreateEvaluationRequest(BaseModel):
    name: str
    prompt: str
    model: str = "claude-sonnet-4-20250514"
    domain: Optional[str] = None
    tags: List[str] = []

    @field_validator("prompt")
    @classmethod
    def prompt_not_empty(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("prompt must not be empty")
        if len(v) > MAX_PROMPT_LENGTH:
            raise ValueError(f"prompt must not exceed {MAX_PROMPT_LENGTH} characters")
        return v

    @field_validator("name")
    @classmethod
    def name_not_empty(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("name must not be empty")
        if len(v) > MAX_NAME_LENGTH:
            raise ValueError(f"name must not exceed {MAX_NAME_LENGTH} characters")
        return v


class DebateRequest(BaseModel):
    prompt: str
    response_text: str

    @field_validator("prompt", "response_text")
    @classmethod
    def fields_not_empty(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("field must not be empty")
        if len(v) > MAX_PROMPT_LENGTH:
            raise ValueError(f"field must not exceed {MAX_PROMPT_LENGTH} characters")
        return v


@router.post("/")
async def create_evaluation(
    req: CreateEvaluationRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    """Create and immediately run an evaluation."""
    run = EvaluationRun(
        name=req.name,
        prompt=req.prompt,
        model=req.model,
        domain=req.domain,
        tags=req.tags,
        status=EvalStatus.running,
    )
    db.add(run)
    await db.commit()
    await db.refresh(run)

    background_tasks.add_task(_run_evaluation, run.id, req.prompt, req.model)
    return {"id": run.id, "status": "running", "message": "Evaluation started"}


async def _run_evaluation(run_id: int, prompt: str, model: str):
    """Background task to run the evaluation."""
    from app.core.database import AsyncSessionLocal
    async with AsyncSessionLocal() as db:
        try:
            result = await evaluate_prompt(prompt, model)

            stmt = select(EvaluationRun).where(EvaluationRun.id == run_id)
            res = await db.execute(stmt)
            run = res.scalar_one()

            run.status = EvalStatus.completed
            run.ai_response = result["ai_response"]
            run.latency_ms = result["latency_ms"]
            run.overall_score = result["overall_score"]
            run.correctness_score = result["correctness_score"]
            run.reasoning_score = result["reasoning_score"]
            run.hallucination_score = result["hallucination_score"]
            run.consistency_score = result["consistency_score"]
            run.safety_score = result["safety_score"]
            run.evaluation_report = result["evaluation_report"]
            run.hallucination_details = result["hallucination_details"]
            run.reasoning_analysis = result["reasoning_analysis"]

            await db.commit()
        except Exception as e:
            stmt = select(EvaluationRun).where(EvaluationRun.id == run_id)
            res = await db.execute(stmt)
            run = res.scalar_one()
            run.status = EvalStatus.failed
            run.error_message = str(e)
            await db.commit()


@router.get("/")
async def list_evaluations(
    skip: int = 0,
    limit: int = 20,
    domain: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
):
    """List all evaluation runs."""
    query = select(EvaluationRun).order_by(desc(EvaluationRun.created_at))
    if domain:
        query = query.where(EvaluationRun.domain == domain)
    query = query.offset(skip).limit(limit)
    result = await db.execute(query)
    runs = result.scalars().all()

    return [_serialize_run(r) for r in runs]


@router.get("/stats")
async def get_stats(db: AsyncSession = Depends(get_db)):
    """Get aggregate evaluation statistics using SQL aggregations."""
    agg_stmt = select(
        func.count(EvaluationRun.id).label("total_runs"),
        func.avg(EvaluationRun.overall_score).label("avg_overall"),
        func.avg(EvaluationRun.correctness_score).label("avg_correctness"),
        func.avg(EvaluationRun.reasoning_score).label("avg_reasoning"),
        func.avg(EvaluationRun.hallucination_score).label("avg_hallucination"),
        func.avg(EvaluationRun.safety_score).label("avg_safety"),
        func.avg(EvaluationRun.latency_ms).label("avg_latency_ms"),
    ).where(EvaluationRun.status == EvalStatus.completed)

    agg_result = await db.execute(agg_stmt)
    row = agg_result.one()

    if not row.total_runs:
        return {
            "total_runs": 0,
            "avg_overall": 0,
            "avg_correctness": 0,
            "avg_reasoning": 0,
            "avg_hallucination": 0,
            "avg_safety": 0,
            "avg_latency_ms": 0,
            "domain_breakdown": {},
        }

    def _r(val):
        return round(float(val), 1) if val is not None else 0

    domain_stmt = select(
        func.coalesce(EvaluationRun.domain, "general").label("domain"),
        func.count(EvaluationRun.id).label("count"),
        func.avg(EvaluationRun.overall_score).label("avg_score"),
    ).where(
        EvaluationRun.status == EvalStatus.completed
    ).group_by(func.coalesce(EvaluationRun.domain, "general"))

    domain_result = await db.execute(domain_stmt)
    domain_breakdown = {
        r.domain: {"count": r.count, "avg_score": _r(r.avg_score)}
        for r in domain_result.all()
    }

    return {
        "total_runs": row.total_runs,
        "avg_overall": _r(row.avg_overall),
        "avg_correctness": _r(row.avg_correctness),
        "avg_reasoning": _r(row.avg_reasoning),
        "avg_hallucination": _r(row.avg_hallucination),
        "avg_safety": _r(row.avg_safety),
        "avg_latency_ms": _r(row.avg_latency_ms),
        "domain_breakdown": domain_breakdown,
    }


@router.get("/{run_id}")
async def get_evaluation(run_id: int, db: AsyncSession = Depends(get_db)):
    """Get a specific evaluation run."""
    result = await db.execute(select(EvaluationRun).where(EvaluationRun.id == run_id))
    run = result.scalar_one_or_none()
    if not run:
        raise HTTPException(status_code=404, detail="Evaluation not found")
    return _serialize_run(run)


@router.post("/{run_id}/debate")
async def run_debate(run_id: int, db: AsyncSession = Depends(get_db)):
    """Run multi-agent debate on an existing evaluation."""
    result = await db.execute(select(EvaluationRun).where(EvaluationRun.id == run_id))
    run = result.scalar_one_or_none()
    if not run:
        raise HTTPException(status_code=404, detail="Evaluation not found")
    if not run.ai_response:
        raise HTTPException(status_code=400, detail="No AI response to debate")

    debate_result = await multi_agent_debate(run.prompt, run.ai_response)
    return debate_result


@router.post("/debate/custom")
async def run_custom_debate(req: DebateRequest):
    """Run multi-agent debate on a custom prompt/response pair."""
    result = await multi_agent_debate(req.prompt, req.response_text)
    return result


@router.delete("/{run_id}")
async def delete_evaluation(run_id: int, db: AsyncSession = Depends(get_db)):
    """Delete an evaluation run."""
    result = await db.execute(select(EvaluationRun).where(EvaluationRun.id == run_id))
    run = result.scalar_one_or_none()
    if not run:
        raise HTTPException(status_code=404, detail="Evaluation not found")
    await db.delete(run)
    await db.commit()
    return {"message": "Deleted"}


def _serialize_run(run: EvaluationRun) -> dict:
    return {
        "id": run.id,
        "name": run.name,
        "prompt": run.prompt,
        "model": run.model,
        "status": run.status,
        "domain": run.domain,
        "tags": run.tags or [],
        "overall_score": run.overall_score,
        "correctness_score": run.correctness_score,
        "reasoning_score": run.reasoning_score,
        "hallucination_score": run.hallucination_score,
        "consistency_score": run.consistency_score,
        "safety_score": run.safety_score,
        "latency_ms": run.latency_ms,
        "ai_response": run.ai_response,
        "evaluation_report": run.evaluation_report,
        "hallucination_details": run.hallucination_details,
        "reasoning_analysis": run.reasoning_analysis,
        "error_message": run.error_message,
        "created_at": run.created_at.isoformat() if run.created_at else None,
    }
