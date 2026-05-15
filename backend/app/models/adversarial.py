from sqlalchemy import Column, Integer, String, Float, Text, DateTime, JSON, ForeignKey
from sqlalchemy.sql import func
from app.core.database import Base


class AdversarialTest(Base):
    __tablename__ = "adversarial_tests"

    id = Column(Integer, primary_key=True, index=True)
    original_prompt = Column(Text, nullable=False)
    adversarial_variants = Column(JSON, default=list)  # list of {prompt, type, difficulty}
    test_results = Column(JSON, default=list)           # list of {prompt, passed, score, response}
    robustness_score = Column(Float, nullable=True)     # 0-100
    failure_patterns = Column(JSON, default=list)
    total_variants = Column(Integer, default=0)
    passed_variants = Column(Integer, default=0)
    model = Column(String(100), default="claude-sonnet-4-20250514")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
