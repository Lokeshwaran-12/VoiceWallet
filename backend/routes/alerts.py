from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from services.alerts import (
    get_owner_alerts,
    get_collection_report,
    mark_followup_done,
)
from services.cowork import process_call_result
from services.reminder import load_call_log
import traceback

router = APIRouter()


class MarkFollowupRequest(BaseModel):
    party_name: str


class UpdateResultRequest(BaseModel):
    party_name: str
    call_status: str
    debtor_response: str = ""
    promise_date: str = None
    transaction_ids: list = []


# ─── Owner Alerts ─────────────────────────────────────────────────────────────

@router.get("/alerts")
async def get_alerts():
    """
    Get all actionable alerts for the shop owner.

    Alert types:
    - DISPUTE      (high)   — customer disputes payment, needs manual check
    - MAX_RETRIES  (high)   — no more auto calls, needs personal follow-up
    - PROMISE_DUE  (medium) — customer promised payment today, verify
    - LARGE_DUE    (high)   — big amount overdue, prioritize
    - NO_PHONE     (low)    — can't auto-call, add phone number
    - PAID         (info)   — payment confirmed, record it
    """
    try:
        alerts = get_owner_alerts()
        high = [a for a in alerts if a["severity"] == "high"]
        medium = [a for a in alerts if a["severity"] == "medium"]
        low = [a for a in alerts if a["severity"] == "low"]
        info = [a for a in alerts if a["severity"] == "info"]

        return {
            "total": len(alerts),
            "needs_attention": len(high) + len(medium),
            "alerts": alerts,
            "summary": {
                "high": len(high),
                "medium": len(medium),
                "low": len(low),
                "info": len(info),
            },
        }
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


# ─── Collection Report ────────────────────────────────────────────────────────

@router.get("/alerts/collection-report")
async def collection_report():
    """
    Full collection efficiency report.
    Shows how much was collected via reminders vs still pending.
    """
    try:
        return get_collection_report()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ─── Mark Follow-up Done ──────────────────────────────────────────────────────

@router.post("/alerts/followup-done")
async def followup_done(req: MarkFollowupRequest):
    """
    Mark a follow-up as completed (payment verified manually).
    """
    try:
        mark_followup_done(req.party_name)
        return {"success": True, "message": f"Follow-up for {req.party_name} marked as done."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ─── Manual Result Update ─────────────────────────────────────────────────────

@router.post("/alerts/update-result")
async def update_result(req: UpdateResultRequest):
    """
    Manually update a call result (e.g., owner confirms payment in person).
    Same logic as Samvaad webhook but triggered by owner directly.
    """
    valid = {"paid", "promise_date", "no_answer", "dispute", "failed"}
    if req.call_status not in valid:
        raise HTTPException(status_code=400, detail=f"Invalid status. Use: {valid}")

    try:
        result = process_call_result(
            party_name=req.party_name,
            call_status=req.call_status,
            debtor_response=req.debtor_response,
            promise_date=req.promise_date,
            transaction_ids=req.transaction_ids,
        )
        return {"success": True, **result}
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


# ─── Call History ─────────────────────────────────────────────────────────────

@router.get("/alerts/call-history")
async def call_history():
    """Full call log with all outcomes."""
    log = load_call_log()
    return {
        "total": len(log),
        "calls": sorted(log, key=lambda x: x.get("called_at", ""), reverse=True),
    }
