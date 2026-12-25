from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from services.prism import score_financial_health
import traceback

router = APIRouter()


class HealthRequest(BaseModel):
    transactions: list


@router.post("/health-score")
async def health_score(req: HealthRequest):
    """Financial Health Score using Sarvam Prism"""
    try:
        result = await score_financial_health(req.transactions)
        return result
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))
