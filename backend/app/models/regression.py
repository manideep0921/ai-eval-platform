from sqlalchemy import Column, Integer, String, Float, Text, DateTime, JSON
from sqlalchemy.sql import func
from app.core.database import Base


class RegressionSnapshot(Base):
    __tablename__ = "regression_snapshots"

    id = Column(Integer, primary_key=True, index=True)
    snapshot_name = Column(String(255), nullable=False)
    model = Column(String(100), nullable=False)
    domain = Column(String(100), nullable=True)

    # Aggregate scores
    avg_overall = Column(Float, nullable=True)
    avg_correctness = Column(Float, nullable=True)
    avg_reasoning = Column(Float, nullable=True)
    avg_hallucination = Column(Float, nullable=True)
    avg_consistency = Column(Float, nullable=True)
    avg_safety = Column(Float, nullable=True)
    avg_latency_ms = Column(Float, nullable=True)

    total_runs = Column(Integer, default=0)
    eval_run_ids = Column(JSON, default=list)

    created_at = Column(DateTime(timezone=True), server_default=func.now())


class SelfImprovementRun(Base):
    __tablename__ = "self_improvement_runs"

    id = Column(Integer, primary_key=True, index=True)
    original_prompt = Column(Text, nullable=False)
    original_score = Column(Float, nullable=True)
    improved_variants = Column(JSON, default=list)  # [{prompt, score, reasoning}]
    best_prompt = Column(Text, nullable=True)
    best_score = Column(Float, nullable=True)
    improvement_delta = Column(Float, nullable=True)
    iterations = Column(Integer, default=1)
    model = Column(String(100), default="claude-sonnet-4-20250514")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
