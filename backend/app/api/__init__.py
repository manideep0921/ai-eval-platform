from app.api.evaluations import router as evaluations_router
from app.api.adversarial import router as adversarial_router
from app.api.hallucination import router as hallucination_router
from app.api.regression import router as regression_router

__all__ = [
    "evaluations_router",
    "adversarial_router",
    "hallucination_router",
    "regression_router",
]
