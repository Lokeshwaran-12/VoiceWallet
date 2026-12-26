from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from typing import Optional
from services.cowork import (
    build_call_script,
    process_call_result,
    get_cowork_setup_config,
    get_due_followups,
    load_followups,
)
from services.reminder import get_pending_reminders, load_call_log, get_call_summary
from services.storage import get_transactions, get_parties
from services.voice_clone import load_clone
import traceback

router = APIRouter()


class CallResultRequest(BaseModel):
    party_name: str
    call_status: str            # paid | promise_date | no_answer | dispute | failed
    debtor_response: str = ""
    promise_date: Optional[str] = None   # ISO date string e.g. "2026-12-28"
    transaction_ids: list = []


class WebhookRequest(BaseModel):
    event: str                  # task_started | call_completed | call_failed
    payload: dict = {}


# ─── Cowork Custom API: Get Due List ─────────────────────────────────────────

@router.get("/cowork/due-list")
async def get_due_list(request: Request):
    """
    Cowork calls this endpoint daily via Custom API connector.
    Returns full call list with scripts ready for Voice Agents.

    Also includes follow-ups due today (previous promises).
    """
    try:
        transactions = get_transactions()
        parties = get_parties()
        reminders = get_pending_reminders(transactions, parties)
        followups_due = get_due_followups()
        clone = load_clone()
        language = clone.get("language", "en-IN") if clone else "en-IN"

        # Build complete call tasks for Cowork
        call_tasks = []
        for rem in reminders:
            script = build_call_script(
                party_name=rem["party_name"],
                total_amount=rem["total_amount"],
                items_summary=rem["items_summary"],
                language=language,
            )
            call_tasks.append({
                "task_type": "reminder",
                "party_name": rem["party_name"],
                "phone": rem["phone"],
                "total_amount": rem["total_amount"],
                "days_overdue": rem["max_days_overdue"],
                "items_summary": rem["items_summary"],
                "retry_count": rem["retry_count"],
                "transaction_ids": rem["transaction_ids"],
                "call_script": script,
                "language": language,
                "use_cloned_voice": bool(clone),
                "voice_id": clone.get("voice_id") if clone else None,
            })

        # Add follow-up tasks (earlier promises)
        for fu in followups_due:
            fu_party = fu["party_name"]
            fu_party_data = next((p for p in parties if p["name"] == fu_party), None)
            phone = fu_party_data.get("phone", "") if fu_party_data else ""
            if not phone:
                continue
            script = build_call_script(
                party_name=fu_party,
                total_amount=fu["amount"],
                items_summary=f"pending payment of ₹{int(fu['amount'])}",
                language=language,
            )
            call_tasks.append({
                "task_type": "followup",
                "party_name": fu_party,
                "phone": phone,
                "total_amount": fu["amount"],
                "days_overdue": 0,
                "items_summary": f"promised payment",
                "retry_count": 0,
                "transaction_ids": [],
                "call_script": script,
                "language": language,
                "use_cloned_voice": bool(clone),
                "voice_id": clone.get("voice_id") if clone else None,
            })

        return {
            "date": __import__("datetime").datetime.now().date().isoformat(),
            "total_calls": len(call_tasks),
            "call_tasks": call_tasks,
            "voice_clone_active": bool(clone),
        }
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


# ─── Cowork Custom API: Log Call Result ──────────────────────────────────────

@router.post("/cowork/log-result")
async def log_call_result(req: CallResultRequest):
    """
    Cowork posts call results here after each Voice Agent call.

    call_status values:
    - "paid"          → mark transactions as paid
    - "promise_date"  → schedule follow-up (requires promise_date field)
    - "no_answer"     → log and retry tomorrow
    - "dispute"       → flag for owner review
    - "failed"        → call could not connect
    """
    valid_statuses = {"paid", "promise_date", "no_answer", "dispute", "failed"}
    if req.call_status not in valid_statuses:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid call_status. Must be one of: {valid_statuses}"
        )
    if req.call_status == "promise_date" and not req.promise_date:
        raise HTTPException(
            status_code=400,
            detail="promise_date is required when call_status is 'promise_date'."
        )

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


# ─── GET version of log-result (Cowork sandbox blocks POST) ──────────────────

@router.get("/cowork/log-result")
async def log_call_result_get(
    party_name: str,
    call_status: str,
    debtor_response: str = "",
    promise_date: str = None,
    transaction_ids: str = "",
):
    """
    GET version of log-result for Cowork sandbox compatibility.
    Usage: GET /api/cowork/log-result?party_name=Raju&call_status=paid&transaction_ids=t1,t2
    """
    valid_statuses = {"paid", "promise_date", "no_answer", "dispute", "failed"}
    if call_status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Use: {valid_statuses}")
    if call_status == "promise_date" and not promise_date:
        raise HTTPException(status_code=400, detail="promise_date required when status is promise_date")
    try:
        ids = [i.strip() for i in transaction_ids.split(",") if i.strip()] if transaction_ids else []
        result = process_call_result(
            party_name=party_name,
            call_status=call_status,
            debtor_response=debtor_response,
            promise_date=promise_date,
            transaction_ids=ids,
        )
        return {"success": True, **result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ─── Cowork Webhook (generic events) ─────────────────────────────────────────

@router.post("/cowork/webhook")
async def cowork_webhook(req: WebhookRequest):
    """
    Generic webhook for Cowork to notify VoiceWallet about task events.
    Events: task_started, call_completed, call_failed, task_finished
    """
    print(f"[Cowork Webhook] event={req.event} payload={req.payload}")
    # Log it and return 200 — Cowork expects a quick response
    return {
        "received": True,
        "event": req.event,
        "timestamp": __import__("datetime").datetime.now().isoformat(),
    }


# ─── Cowork Status ────────────────────────────────────────────────────────────

@router.get("/cowork/status")
async def cowork_status():
    """
    Overall status for Cowork dashboard.
    Shows pending dues, call history, voice clone status.
    """
    transactions = get_transactions()
    parties = get_parties()
    pending = get_pending_reminders(transactions, parties)
    summary = get_call_summary()
    clone = load_clone()
    followups = get_due_followups()

    total_unpaid = sum(
        t["amount"] for t in transactions
        if t.get("type") == "income" and t.get("status") == "unpaid"
    )

    return {
        "total_unpaid_amount": total_unpaid,
        "parties_pending_call": len(pending),
        "followups_due_today": len(followups),
        "voice_clone_active": bool(clone),
        "voice_clone_owner": clone.get("owner_name") if clone else None,
        "call_stats": summary,
    }


# ─── Setup Guide ──────────────────────────────────────────────────────────────

@router.get("/cowork/setup")
async def cowork_setup(request: Request):
    """
    Returns the Cowork configuration guide:
    - Custom API endpoints to add in Cowork
    - Skill definitions
    - Scheduled task instructions
    """
    base_url = str(request.base_url).rstrip("/")
    return get_cowork_setup_config(base_url)
