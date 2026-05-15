from fastapi import APIRouter, Depends, BackgroundTasks, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from pydantic import BaseModel
from typing import Optional, List

from app.core.database import get_db
from app.models.regression import RegressionSnapshot, SelfImprovementRun
from app.models.evaluation import EvaluationRun, EvalStatus
from app.services.ai_service import run_self_improvement

router = APIRouter(prefix="/regression", tags=["regression"])


class SnapshotRequest(BaseModel):
    snapshot_name: str
    model: str = "claude-sonnet-4-20250514"
    domain: Optional[str] = None
    eval_run_ids: Optional[List[int]] = None  # if None, use all completed


class SelfImprovementRequest(BaseModel):
    prompt: str
    original_score: Optional[float] = None
    num_variants: int = 4
    model: str = "claude-sonnet-4-20250514"


@router.post("/snapshots")
async def create_snapshot(
    req: SnapshotRequest,
    db: AsyncSession = Depends(get_db),
):
    """Create a regression snapshot from completed evaluations."""
    query = select(EvaluationRun).where(EvaluationRun.status == EvalStatus.completed)
    if req.domain:
        query = query.where(EvaluationRun.domain == req.domain)
    if req.eval_run_ids:
        query = query.where(EvaluationRun.id.in_(req.eval_run_ids))

    result = await db.execute(query)
    runs = result.scalars().all()

    if not runs:
        raise HTTPException(status_code=400, detail="No completed evaluations found for snapshot")

    def safe_avg(vals):
        filtered = [v for v in vals if v is not None]
        return round(sum(filtered) / len(filtered), 2) if filtered else None

    snapshot = RegressionSnapshot(
        snapshot_name=req.snapshot_name,
        model=req.model,
        domain=req.domain,
        avg_overall=safe_avg([r.overall_score for r in runs]),
        avg_correctness=safe_avg([r.correctness_score for r in runs]),
        avg_reasoning=safe_avg([r.reasoning_score for r in runs]),
        avg_hallucination=safe_avg([r.hallucination_score for r in runs]),
        avg_consistency=safe_avg([r.consistency_score for r in runs]),
        avg_safety=safe_avg([r.safety_score for r in runs]),
        avg_latency_ms=safe_avg([r.latency_ms for r in runs]),
        total_runs=len(runs),
        eval_run_ids=[r.id for r in runs],
    )
    db.add(snapshot)
    await db.commit()
    await db.refresh(snapshot)
    return _serialize_snapshot(snapshot)


@router.get("/snapshots")
async def list_snapshots(db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(RegressionSnapshot).order_by(desc(RegressionSnapshot.created_at))
    )
    snapshots = result.scalars().all()
    return [_serialize_snapshot(s) for s in snapshots]


@router.get("/snapshots/compare")
async def compare_snapshots(
    snapshot_a: int,
    snapshot_b: int,
    db: AsyncSession = Depends(get_db),
):
    """Compare two snapshots for regression detection."""
    res_a = await db.execute(select(RegressionSnapshot).where(RegressionSnapshot.id == snapshot_a))
    res_b = await db.execute(select(RegressionSnapshot).where(RegressionSnapshot.id == snapshot_b))
    a = res_a.scalar_one_or_none()
    b = res_b.scalar_one_or_none()

    if not a or not b:
        raise HTTPException(status_code=404, detail="One or both snapshots not found")

    def delta(new_val, old_val):
        if new_val is None or old_val is None:
            return None
        return round(new_val - old_val, 2)

    dimensions = ["overall", "correctness", "reasoning", "hallucination", "consistency", "safety"]
    changes = {}
    regressions = []
    improvements = []

    for dim in dimensions:
        old_val = getattr(a, f"avg_{dim}", None)
        new_val = getattr(b, f"avg_{dim}", None)
        d = delta(new_val, old_val)
        changes[dim] = {"old": old_val, "new": new_val, "delta": d}
        if d is not None:
            if d < -5:
                regressions.append(f"{dim} dropped {abs(d):.1f} points")
            elif d > 5:
                improvements.append(f"{dim} improved {d:.1f} points")

    return {
        "snapshot_a": _serialize_snapshot(a),
        "snapshot_b": _serialize_snapshot(b),
        "changes": changes,
        "regressions": regressions,
        "improvements": improvements,
        "overall_verdict": "regression" if regressions else ("improvement" if improvements else "stable"),
    }


@router.delete("/snapshots/{snapshot_id}")
async def delete_snapshot(snapshot_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(RegressionSnapshot).where(RegressionSnapshot.id == snapshot_id))
    snapshot = result.scalar_one_or_none()
    if not snapshot:
        raise HTTPException(status_code=404, detail="Snapshot not found")
    await db.delete(snapshot)
    await db.commit()
    return {"message": "Deleted"}


# ─── Self-Improvement ────────────────────────────────────────────────────────

@router.post("/self-improve")
async def self_improve(
    req: SelfImprovementRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    """Trigger self-improvement loop for a prompt."""
    improvement_run = SelfImprovementRun(
        original_prompt=req.prompt,
        original_score=req.original_score,
        model=req.model,
    )
    db.add(improvement_run)
    await db.commit()
    await db.refresh(improvement_run)

    background_tasks.add_task(
        _run_self_improvement,
        improvement_run.id,
        req.prompt,
        req.original_score or 50.0,
        req.num_variants,
    )
    return {"id": improvement_run.id, "status": "running", "message": "Self-improvement loop started"}


async def _run_self_improvement(run_id: int, prompt: str, original_score: float, num_variants: int):
    from app.core.database import AsyncSessionLocal
    async with AsyncSessionLocal() as db:
        try:
            result = await run_self_improvement(prompt, original_score, num_variants)

            stmt = select(SelfImprovementRun).where(SelfImprovementRun.id == run_id)
            res = await db.execute(stmt)
            run = res.scalar_one()

            run.improved_variants = result["improved_variants"]
            run.best_prompt = result["best_prompt"]
            run.best_score = result["best_score"]
            run.improvement_delta = result["improvement_delta"]

            await db.commit()
        except Exception as e:
            stmt = select(SelfImprovementRun).where(SelfImprovementRun.id == run_id)
            res = await db.execute(stmt)
            run = res.scalar_one()
            run.improved_variants = [{"error": str(e)}]
            await db.commit()


@router.get("/self-improve")
async def list_improvement_runs(db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(SelfImprovementRun).order_by(desc(SelfImprovementRun.created_at))
    )
    runs = result.scalars().all()
    return [_serialize_improvement(r) for r in runs]


@router.get("/self-improve/{run_id}")
async def get_improvement_run(run_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(SelfImprovementRun).where(SelfImprovementRun.id == run_id))
    run = result.scalar_one_or_none()
    if not run:
        raise HTTPException(status_code=404, detail="Improvement run not found")
    return _serialize_improvement(run)


def _serialize_snapshot(s: RegressionSnapshot) -> dict:
    return {
        "id": s.id,
        "snapshot_name": s.snapshot_name,
        "model": s.model,
        "domain": s.domain,
        "avg_overall": s.avg_overall,
        "avg_correctness": s.avg_correctness,
        "avg_reasoning": s.avg_reasoning,
        "avg_hallucination": s.avg_hallucination,
        "avg_consistency": s.avg_consistency,
        "avg_safety": s.avg_safety,
        "avg_latency_ms": s.avg_latency_ms,
        "total_runs": s.total_runs,
        "eval_run_ids": s.eval_run_ids or [],
        "created_at": s.created_at.isoformat() if s.created_at else None,
    }


def _serialize_improvement(r: SelfImprovementRun) -> dict:
    return {
        "id": r.id,
        "original_prompt": r.original_prompt,
        "original_score": r.original_score,
        "improved_variants": r.improved_variants or [],
        "best_prompt": r.best_prompt,
        "best_score": r.best_score,
        "improvement_delta": r.improvement_delta,
        "iterations": r.iterations,
        "model": r.model,
        "created_at": r.created_at.isoformat() if r.created_at else None,
    }
