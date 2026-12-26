from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel
from typing import Optional
from services.track import (
    get_items, create_item, update_item, delete_item,
    pay_emi, add_to_goal, settle_item, track_summary,
)
import traceback

router = APIRouter()


class TrackItemCreate(BaseModel):
    kind: str           # due | emi | goal
    title: str
    amount: float
    direction: str = "pay"   # pay | receive
    party: Optional[str] = None
    date: str           # YYYY-MM-DD
    months: int = 0     # for EMI: total instalments
    paid: float = 0
    done: bool = False


class AddToGoalRequest(BaseModel):
    amount: float


class UpdateRequest(BaseModel):
    title: Optional[str] = None
    amount: Optional[float] = None
    date: Optional[str] = None
    done: Optional[bool] = None
    months: Optional[int] = None


@router.get("/track")
async def list_track(
    kind: Optional[str] = Query(None),
    done: Optional[bool] = Query(None),
):
    """List all track items. Filter by kind (due/emi/goal) or done status."""
    return get_items(kind=kind, done=done)


@router.post("/track")
async def create_track(item: TrackItemCreate):
    """Create a new track item — due payment, EMI, or savings goal."""
    valid_kinds = {"due", "emi", "goal"}
    if item.kind not in valid_kinds:
        raise HTTPException(status_code=400, detail=f"kind must be one of {valid_kinds}")
    if item.amount <= 0:
        raise HTTPException(status_code=400, detail="amount must be positive")
    if not item.date:
        raise HTTPException(status_code=400, detail="date is required (YYYY-MM-DD)")
    try:
        return create_item(item.dict())
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.patch("/track/{item_id}")
async def update_track(item_id: str, req: UpdateRequest):
    """Update a track item."""
    updates = {k: v for k, v in req.dict().items() if v is not None}
    result = update_item(item_id, updates)
    if not result:
        raise HTTPException(status_code=404, detail="Track item not found")
    return result


@router.delete("/track/{item_id}")
async def remove_track(item_id: str):
    """Delete a track item."""
    if not delete_item(item_id):
        raise HTTPException(status_code=404, detail="Track item not found")
    return {"deleted": True}


@router.post("/track/{item_id}/pay-emi")
async def record_emi_payment(item_id: str):
    """Record one EMI instalment paid. Auto-marks done when all months paid."""
    result = pay_emi(item_id)
    if not result:
        raise HTTPException(status_code=404, detail="EMI track item not found")
    return result


@router.post("/track/{item_id}/add-to-goal")
async def record_goal_saving(item_id: str, req: AddToGoalRequest):
    """Add an amount to a savings goal. Auto-marks done when target reached."""
    if req.amount <= 0:
        raise HTTPException(status_code=400, detail="amount must be positive")
    result = add_to_goal(item_id, req.amount)
    if not result:
        raise HTTPException(status_code=404, detail="Goal track item not found")
    return result


@router.post("/track/{item_id}/settle")
async def settle_track_item(item_id: str):
    """Mark a due payment, EMI, or goal as completed."""
    result = settle_item(item_id)
    if not result:
        raise HTTPException(status_code=404, detail="Track item not found")
    return result


@router.get("/track/summary")
async def get_track_summary():
    """
    Summary stats:
    - due_this_week: total amount due in next 7 days
    - emi_per_month: total monthly EMI commitment
    - goal_saved / goal_target: savings progress
    """
    return track_summary()
