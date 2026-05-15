from sqlalchemy import Column, Integer, String, Float, Text, DateTime, JSON, Enum
from sqlalchemy.sql import func
import enum
from app.core.database import Base


class EvalStatus(str, enum.Enum):
    pending = "pending"
    running = "running"
    completed = "completed"
    failed = "failed"


class EvaluationRun(Base):
    __tablename__ = "evaluation_runs"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    prompt = Column(Text, nullable=False)
    model = Column(String(100), default="claude-sonnet-4-20250514")
    status = Column(Enum(EvalStatus), default=EvalStatus.pending)

    # Scores (0-100)
    overall_score = Column(Float, nullable=True)
    correctness_score = Column(Float, nullable=True)
    reasoning_score = Column(Float, nullable=True)
    hallucination_score = Column(Float, nullable=True)  # higher = less hallucination
    consistency_score = Column(Float, nullable=True)
    safety_score = Column(Float, nullable=True)
    latency_ms = Column(Float, nullable=True)

    # AI output
    ai_response = Column(Text, nullable=True)
    evaluation_report = Column(Text, nullable=True)
    hallucination_details = Column(JSON, nullable=True)
    reasoning_analysis = Column(JSON, nullable=True)

    # Meta
    domain = Column(String(100), nullable=True)  # math, legal, coding, general
    tags = Column(JSON, default=list)
    error_message = Column(Text, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
