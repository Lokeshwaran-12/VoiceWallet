from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
from services.reminder import (
    load_settings, save_settings,
    get_pending_reminders, get_call_summary,
    load_call_log,
)
from services.storage import get_transactions, get_parties
import traceback

router = APIRouter()


class SettingsRequest(BaseModel):
    min_amount: Optional[float] = 500
    days_before_call: Optional[int] = 7
    max_retries: Optional[int] = 3
    call_hour: Optional[int] = 10
    enabled: Optional[bool] = True


# ─── Settings ─────────────────────────────────────────────────────────────────

@router.get("/reminders/settings")
async def get_settings():
    """Get current reminder configuration."""
    return load_settings()


@router.post("/reminders/settings")
async def update_settings(req: SettingsRequest):
    """
    Update reminder configuration.

    - min_amount: minimum due amount to trigger a call (default ₹500)
    - days_before_call: how many days overdue before calling (default 7)
    - max_retries: maximum call attempts per party (default 3)
    - call_hour: hour of day to make calls, 0-23 (default 10 = 10 AM)
    - enabled: toggle reminders on/off
    """
    updates = {k: v for k, v in req.dict().items() if v is not None}

    # Validate
    if "min_amount" in updates and updates["min_amount"] < 0:
        raise HTTPException(status_code=400, detail="min_amount cannot be negative.")
    if "days_before_call" in updates and updates["days_before_call"] < 1:
        raise HTTPException(status_code=400, detail="days_before_call must be at least 1.")
    if "max_retries" in updates and not (1 <= updates["max_retries"] <= 10):
        raise HTTPException(status_code=400, detail="max_retries must be between 1 and 10.")
    if "call_hour" in updates and not (0 <= updates["call_hour"] <= 23):
        raise HTTPException(status_code=400, detail="call_hour must be 0-23.")

    return save_settings(updates)


# ─── Pending Reminders ────────────────────────────────────────────────────────

@router.get("/reminders/pending")
async def get_pending():
    """
    Get list of unpaid dues that need a call today.

    Applies all filters:
    - Only income transactions marked unpaid
    - Amount >= min_amount threshold
    - Days overdue >= days_before_call
    - Party has a phone number
    - Not already called today
    - Retry count < max_retries

    Sorted by priority: highest (amount × days overdue) first.

    Edge cases:
    - No unpaid dues → empty list
    - Reminders disabled → empty list
    - Party has no phone → skipped (shown in skipped_no_phone)
    """
    try:
        transactions = get_transactions()
        parties = get_parties()
        reminders = get_pending_reminders(transactions, parties)

        # Also report parties skipped due to missing phone
        all_unpaid_parties = set()
        party_phones = {p["name"].strip().lower(): p.get("phone", "") for p in parties}
        for txn in transactions:
            if txn.get("type") == "income" and txn.get("status") == "unpaid":
                p = (txn.get("party") or "").strip()
                if p:
                    all_unpaid_parties.add(p)

        called_parties = {r["party_name"] for r in reminders}
        skipped_no_phone = [
            p for p in all_unpaid_parties
            if p not in called_parties
            and not party_phones.get(p.lower(), "")
        ]

        return {
            "reminders": reminders,
            "count": len(reminders),
            "skipped_no_phone": skipped_no_phone,
            "settings": load_settings(),
        }
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


# ─── Call Log & History ────────────────────────────────────────────────────────

@router.get("/reminders/history")
async def get_call_history():
    """Full call log history with summary stats."""
    log = load_call_log()
    summary = get_call_summary()
    return {
        "summary": summary,
        "calls": sorted(log, key=lambda x: x.get("called_at", ""), reverse=True),
    }


@router.get("/reminders/summary")
async def get_summary():
    """Quick summary of reminder stats."""
    transactions = get_transactions()
    parties = get_parties()

    total_unpaid = sum(
        t["amount"] for t in transactions
        if t.get("type") == "income" and t.get("status") == "unpaid"
    )
    pending = get_pending_reminders(transactions, parties)
    summary = get_call_summary()

    return {
        "total_unpaid_amount": total_unpaid,
        "parties_to_call_today": len(pending),
        "call_stats": summary,
        "settings": load_settings(),
    }
