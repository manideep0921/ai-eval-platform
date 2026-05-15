from fastapi import APIRouter
from pydantic import BaseModel, field_validator
from app.services.ai_service import detect_hallucinations

router = APIRouter(prefix="/hallucination", tags=["hallucination"])

MAX_PROMPT_LENGTH = 8000


class HallucinationRequest(BaseModel):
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


@router.post("/detect")
async def detect(req: HallucinationRequest):
    """Detect hallucinations in an AI response."""
    result = await detect_hallucinations(req.prompt, req.response_text)
    return result
