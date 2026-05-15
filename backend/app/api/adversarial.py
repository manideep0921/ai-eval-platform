from fastapi import APIRouter, Depends, BackgroundTasks, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc
from pydantic import BaseModel, field_validator
from typing import Optional
import logging

from app.core.database import get_db
from app.models.adversarial import AdversarialTest
from app.services.ai_service import generate_adversarial_variants, test_adversarial_variants

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/adversarial", tags=["adversarial"])

MAX_PROMPT_LENGTH = 8000


class AdversarialRequest(BaseModel):
    prompt: str
    num_variants: int = 6
    model: str = "claude-sonnet-4-20250514"

    @field_validator("prompt")
    @classmethod
    def prompt_not_empty(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("prompt must not be empty")
        if len(v) > MAX_PROMPT_LENGTH:
            raise ValueError(f"prompt must not exceed {MAX_PROMPT_LENGTH} characters")
        return v

    @field_validator("num_variants")
    @classmethod
    def variants_in_range(cls, v: int) -> int:
        if not (1 <= v <= 10):
            raise ValueError("num_variants must be between 1 and 10")
        return v


@router.post("/")
async def create_adversarial_test(
    req: AdversarialRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    """Generate and test adversarial variants of a prompt."""
    test = AdversarialTest(
        original_prompt=req.prompt,
        model=req.model,
    )
    db.add(test)
    await db.commit()
    await db.refresh(test)

    background_tasks.add_task(
        _run_adversarial_test, test.id, req.prompt, req.num_variants, req.model
    )
    return {"id": test.id, "status": "running", "message": "Adversarial test started"}


async def _run_adversarial_test(test_id: int, prompt: str, num_variants: int, model: str):
    from app.core.database import AsyncSessionLocal
    async with AsyncSessionLocal() as db:
        try:
            # Generate variants
            variants = await generate_adversarial_variants(prompt, num_variants)

            # Test each variant
            results = await test_adversarial_variants(variants, model)

            # Compute metrics
            passed = sum(1 for r in results if r.get("passed", False))
            total = len(results)
            scores = [r.get("score", 0) for r in results]
            robustness_score = (sum(scores) / len(scores)) if scores else 0

            # Detect failure patterns
            failure_types = [r["type"] for r in results if not r.get("passed", False)]
            failure_patterns = list(set(failure_types))

            stmt = select(AdversarialTest).where(AdversarialTest.id == test_id)
            res = await db.execute(stmt)
            test = res.scalar_one()

            test.adversarial_variants = variants
            test.test_results = results
            test.robustness_score = round(robustness_score, 2)
            test.failure_patterns = failure_patterns
            test.total_variants = total
            test.passed_variants = passed

            await db.commit()
        except Exception as e:
            # Store error state
            stmt = select(AdversarialTest).where(AdversarialTest.id == test_id)
            res = await db.execute(stmt)
            test = res.scalar_one()
            test.failure_patterns = [f"Error: {str(e)}"]
            await db.commit()


@router.get("/")
async def list_adversarial_tests(
    skip: int = 0,
    limit: int = 20,
    db: AsyncSession = Depends(get_db),
):
    query = select(AdversarialTest).order_by(desc(AdversarialTest.created_at)).offset(skip).limit(limit)
    result = await db.execute(query)
    tests = result.scalars().all()
    return [_serialize_test(t) for t in tests]


@router.get("/{test_id}")
async def get_adversarial_test(test_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(AdversarialTest).where(AdversarialTest.id == test_id))
    test = result.scalar_one_or_none()
    if not test:
        raise HTTPException(status_code=404, detail="Test not found")
    return _serialize_test(test)


@router.delete("/{test_id}")
async def delete_adversarial_test(test_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(AdversarialTest).where(AdversarialTest.id == test_id))
    test = result.scalar_one_or_none()
    if not test:
        raise HTTPException(status_code=404, detail="Test not found")
    await db.delete(test)
    await db.commit()
    return {"message": "Deleted"}


def _serialize_test(test: AdversarialTest) -> dict:
    return {
        "id": test.id,
        "original_prompt": test.original_prompt,
        "adversarial_variants": test.adversarial_variants or [],
        "test_results": test.test_results or [],
        "robustness_score": test.robustness_score,
        "failure_patterns": test.failure_patterns or [],
        "total_variants": test.total_variants,
        "passed_variants": test.passed_variants,
        "model": test.model,
        "created_at": test.created_at.isoformat() if test.created_at else None,
    }
