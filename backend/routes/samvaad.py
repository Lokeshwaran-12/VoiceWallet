"""
Phase 4: Voice Agent Call endpoints

Workflow:
1. POST /api/reminder/trigger    → manually trigger a call for a party
2. POST /api/reminder/samvaad-webhook → Samvaad posts call result here
3. GET  /api/reminder/call-script/{party_name} → get call script for a party
4. GET  /api/reminder/agent-setup → get Samvaad dashboard setup instructions
"""

import os
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
from services.samvaad import (
    trigger_outbound_call,
    get_call_status,
    parse_call_outcome,
    get_agent_setup_prompt,
)
from services.cowork import build_call_script, process_call_result
from services.reminder import (
    get_pending_reminders,
    add_call_log_entry,
    was_called_today,
)
from services.storage import get_transactions, get_parties
from services.voice_clone import load_clone
import traceback

router = APIRouter()


class TriggerCallRequest(BaseModel):
    party_name: str
    phone: Optional[str] = None      # override party's phone if needed
    language: Optional[str] = None   # override default language
    amount: Optional[float] = None   # override amount (for demo/test calls)
    message: Optional[str] = None    # override items summary


class SamvaadWebhookPayload(BaseModel):
    call_id: str
    status: str           # completed | failed | no_answer
    transcript: Optional[str] = ""
    duration: Optional[int] = 0
    metadata: Optional[dict] = {}


# ─── Manual Trigger ───────────────────────────────────────────────────────────

@router.post("/reminder/trigger")
async def trigger_reminder_call(req: TriggerCallRequest):
    """
    Manually trigger a reminder call for a specific party.

    Edge cases:
    - Already called today → reject with 409
    - Party not in pending list → warn but allow override
    - No phone number → reject with 400
    - Samvaad agent not configured → return setup instructions
    """
    transactions = get_transactions()
    parties = get_parties()
    clone = load_clone()
    language = req.language or (clone.get("language", "en-IN") if clone else "en-IN")

    # Check if already called today
    if was_called_today(req.party_name):
        raise HTTPException(
            status_code=409,
            detail=f"{req.party_name} was already called today. Try again tomorrow."
        )

    # Find party phone
    phone = req.phone
    if not phone:
        party = next((p for p in parties if p["name"] == req.party_name), None)
        if party:
            phone = party.get("phone", "")
    if not phone:
        raise HTTPException(
            status_code=400,
            detail=f"No phone number for {req.party_name}. Add it in Parties page."
        )

    # Get unpaid dues for this party
    pending = get_pending_reminders(transactions, parties)
    party_data = next((p for p in pending if p["party_name"] == req.party_name), None)

    if not party_data:
        unpaid = [
            t for t in transactions
            if t.get("type") == "income"
            and t.get("status") == "unpaid"
            and (t.get("party") or "").lower() == req.party_name.lower()
        ]
        if not unpaid and not req.amount:
            raise HTTPException(
                status_code=404,
                detail=f"No unpaid dues found for {req.party_name}. Record an unpaid income entry for them first."
            )
        # Use provided override or fall back to transactions
        total_amount = req.amount or sum(t["amount"] for t in unpaid)
        items_summary = req.message or ", ".join(t["item"] for t in unpaid[:3]) or "pending payment"
        transaction_ids = [t["id"] for t in unpaid]
    else:
        total_amount = party_data["total_amount"]
        items_summary = party_data["items_summary"]
        transaction_ids = party_data["transaction_ids"]

    try:
        result = await trigger_outbound_call(
            phone_number=phone,
            party_name=req.party_name,
            total_amount=total_amount,
            items_summary=items_summary,
            language=language,
            transaction_ids=transaction_ids,
        )
        # Log that we initiated a call
        add_call_log_entry({
            "party_name": req.party_name,
            "phone": phone,
            "total_amount": total_amount,
            "call_id": result.get("call_id"),
            "result": "initiated",
            "debtor_response": "",
            "transaction_ids": transaction_ids,
        })
        return result

    except Exception as e:
        err = str(e)
        if "SAMVAAD_AGENT_ID" in err:
            # Return setup instructions instead of error
            return {
                "status": "setup_required",
                "message": "Samvaad agent not configured yet.",
                "setup_instructions": {
                    "step_1": "Go to https://indus.sarvam.ai/agents",
                    "step_2": "Create a new agent",
                    "step_3": f"Set this system prompt: {get_agent_setup_prompt()}",
                    "step_4": "Copy the agent_id",
                    "step_5": "Add SAMVAAD_AGENT_ID=<your_agent_id> to backend/.env",
                    "step_6": f"Set webhook URL in agent settings to: /api/reminder/samvaad-webhook",
                },
            }
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=err)


# ─── Samvaad Webhook ──────────────────────────────────────────────────────────

@router.post("/reminder/samvaad-webhook")
async def samvaad_webhook(payload: SamvaadWebhookPayload):
    """
    Samvaad posts call results here when a call ends.
    Parses transcript → determines outcome → updates VoiceWallet.

    Status values from Samvaad:
    - completed  → parse transcript for paid/promise/dispute
    - failed     → call couldn't connect
    - no_answer  → rang but not answered
    """
    party_name = (payload.metadata or {}).get("party_name", "Unknown")
    transaction_ids = (payload.metadata or {}).get("transaction_ids", [])
    if isinstance(transaction_ids, str):
        transaction_ids = [t for t in transaction_ids.split(",") if t]

    # Parse outcome from call
    if payload.status == "completed" and payload.transcript:
        outcome = parse_call_outcome(payload.transcript)
    elif payload.status == "no_answer":
        outcome = {"call_status": "no_answer", "promise_date": None,
                   "response_summary": "No answer"}
    else:
        outcome = {"call_status": "failed", "promise_date": None,
                   "response_summary": f"Call {payload.status}"}

    # Process the result
    if party_name != "Unknown" and transaction_ids:
        result = process_call_result(
            party_name=party_name,
            call_status=outcome["call_status"],
            debtor_response=outcome.get("response_summary", ""),
            promise_date=outcome.get("promise_date"),
            transaction_ids=transaction_ids,
        )
    else:
        result = {"action_taken": "logged", "message": "Call logged"}

    return {
        "received": True,
        "call_id": payload.call_id,
        "outcome": outcome,
        "action": result,
    }


# ─── Call Script ──────────────────────────────────────────────────────────────

@router.get("/reminder/call-script/{party_name}")
async def get_call_script(party_name: str, language: str = "en-IN"):
    """
    Generate the call script for a specific party.
    Used by Cowork to configure the Voice Agent before calling.
    """
    transactions = get_transactions()
    parties = get_parties()

    unpaid = [
        t for t in transactions
        if t.get("type") == "income"
        and t.get("status") == "unpaid"
        and (t.get("party") or "").lower() == party_name.lower()
    ]

    if not unpaid:
        raise HTTPException(status_code=404, detail=f"No unpaid dues for {party_name}")

    total_amount = sum(t["amount"] for t in unpaid)
    items_summary = ", ".join(t["item"] for t in unpaid[:3])

    script = build_call_script(party_name, total_amount, items_summary, language)
    return {
        "party_name": party_name,
        "total_amount": total_amount,
        "items_summary": items_summary,
        "language": language,
        "call_script": script,
        "transaction_ids": [t["id"] for t in unpaid],
    }


# ─── Agent Setup Instructions ─────────────────────────────────────────────────

@router.get("/reminder/agent-setup")
async def get_agent_setup():
    """
    Returns setup instructions for configuring the Samvaad agent.
    Use this to know what to configure in https://indus.sarvam.ai/agents
    """
    clone = load_clone()
    voice_id = clone.get("voice_id") if clone else None
    language = clone.get("language", "en-IN") if clone else "en-IN"
    agent_id = os.getenv("SAMVAAD_AGENT_ID", "")

    return {
        "configured": bool(agent_id),
        "agent_id": agent_id or "Not set — add SAMVAAD_AGENT_ID to .env",
        "voice_clone_active": bool(clone),
        "voice_id": voice_id,
        "steps": [
            "1. Go to https://indus.sarvam.ai/agents",
            "2. Click 'New Agent'",
            f"3. Set language to: {language}",
            f"4. Set voice to: {voice_id or 'any default voice (or add voice clone first)'}",
            f"5. Paste this system prompt:",
            get_agent_setup_prompt(language=language),
            "6. Set webhook URL to: YOUR_BACKEND_URL/api/reminder/samvaad-webhook",
            "7. Copy the agent_id",
            "8. Add to backend/.env: SAMVAAD_AGENT_ID=<your_agent_id>",
            "9. Restart the backend",
        ],
    }
