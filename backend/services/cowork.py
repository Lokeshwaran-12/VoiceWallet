import os
import json
from datetime import datetime
from services.reminder import (
    get_pending_reminders,
    add_call_log_entry,
    load_call_log,
    load_settings,
)
from services.storage import get_transactions, get_parties, update_transaction
from services.voice_clone import load_clone

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "data")
FOLLOWUP_FILE = os.path.join(DATA_DIR, "followups.json")


def _ensure_data_dir():
    os.makedirs(DATA_DIR, exist_ok=True)


# ─── Follow-up scheduling ─────────────────────────────────────────────────────

def load_followups() -> list:
    try:
        with open(FOLLOWUP_FILE) as f:
            return json.load(f)
    except Exception:
        return []


def save_followup(party_name: str, promise_date: str, amount: float):
    _ensure_data_dir()
    followups = load_followups()
    followups.append({
        "party_name": party_name,
        "promise_date": promise_date,
        "amount": amount,
        "created_at": datetime.now().isoformat(),
        "done": False,
    })
    with open(FOLLOWUP_FILE, "w") as f:
        json.dump(followups, f, indent=2)


def get_due_followups() -> list:
    """Return follow-ups where promise_date has arrived."""
    today = datetime.now().date().isoformat()
    return [
        f for f in load_followups()
        if not f.get("done") and f.get("promise_date", "") <= today
    ]


# ─── Call script builder ──────────────────────────────────────────────────────

def build_call_script(party_name: str, total_amount: float, items_summary: str, language: str) -> str:
    """
    Build a natural language call script for Voice Agents (Samvaad).
    The script is used as the agent's instructions for the call.
    """
    scripts = {
        "hi-IN": (
            f"Aap {party_name} se baat kar rahe hain. "
            f"Unhein batayein ki unka ₹{int(total_amount)} pending hai ({items_summary}). "
            f"Poochein: 'Aap kab payment karenge?' "
            f"Agar unhone kaha 'kal' ya koi date to woh note karein. "
            f"Agar unhone kaha 'paid' to confirm karein. "
            f"Agar koi jawab nahi to 'no_answer' note karein."
        ),
        "ta-IN": (
            f"{party_name} kitta pesungal. "
            f"₹{int(total_amount)} pending irruku ({items_summary}). "
            f"Kelunga: 'Eppadi settle pannuvinga?' "
            f"Padilattu: date, paid, illana no_answer note pannunga."
        ),
        "en-IN": (
            f"You are calling {party_name} on behalf of the shop owner. "
            f"Inform them that ₹{int(total_amount)} is pending ({items_summary}). "
            f"Ask: 'When will you settle this payment?' "
            f"Note their response: a date, 'paid', 'will pay soon', or hang up."
        ),
    }
    return scripts.get(language, scripts["en-IN"])


# ─── Process call result ──────────────────────────────────────────────────────

def process_call_result(
    party_name: str,
    call_status: str,
    debtor_response: str,
    promise_date: str | None,
    transaction_ids: list,
) -> dict:
    """
    Process the result of a Voice Agent call.

    call_status options:
    - "paid"         → mark transactions as paid
    - "promise_date" → schedule follow-up call
    - "no_answer"    → log and retry later
    - "dispute"      → flag for owner review
    - "failed"       → call couldn't connect

    Returns: { action_taken, next_step, message }
    """
    transactions = get_transactions()
    total_amount = sum(
        t["amount"] for t in transactions
        if t.get("id") in transaction_ids
    )

    log_entry = {
        "party_name": party_name,
        "call_status": call_status,
        "debtor_response": debtor_response,
        "promise_date": promise_date,
        "transaction_ids": transaction_ids,
        "result": call_status,
    }

    if call_status == "paid":
        # Mark all transactions as paid
        for txn_id in transaction_ids:
            update_transaction(txn_id, {"status": "paid"})
        add_call_log_entry({**log_entry, "result": "paid"})
        return {
            "action_taken": "marked_paid",
            "next_step": "none",
            "message": f"₹{int(total_amount)} from {party_name} marked as received.",
        }

    elif call_status == "promise_date" and promise_date:
        # Schedule follow-up
        save_followup(party_name, promise_date, total_amount)
        add_call_log_entry({**log_entry, "result": "pending"})
        return {
            "action_taken": "followup_scheduled",
            "next_step": f"Call again on {promise_date}",
            "message": f"{party_name} promised to pay ₹{int(total_amount)} by {promise_date}.",
        }

    elif call_status == "no_answer":
        add_call_log_entry({**log_entry, "result": "no_answer"})
        return {
            "action_taken": "logged_no_answer",
            "next_step": "retry_tomorrow",
            "message": f"{party_name} did not answer. Will retry tomorrow.",
        }

    elif call_status == "dispute":
        # Flag transactions for owner review
        for txn_id in transaction_ids:
            update_transaction(txn_id, {"status": "unpaid", "disputed": True})
        add_call_log_entry({**log_entry, "result": "dispute"})
        return {
            "action_taken": "flagged_dispute",
            "next_step": "owner_review",
            "message": f"{party_name} disputes the payment. Owner needs to verify.",
        }

    else:
        # failed or unknown
        add_call_log_entry({**log_entry, "result": "failed"})
        return {
            "action_taken": "logged_failure",
            "next_step": "retry_tomorrow",
            "message": f"Call to {party_name} failed. Will retry tomorrow.",
        }


# ─── Cowork setup info ────────────────────────────────────────────────────────

def get_cowork_setup_config(base_url: str) -> dict:
    """
    Returns the configuration that Cowork needs to set up:
    - Custom API endpoints
    - Skill definitions
    - Scheduled task config
    """
    return {
        "custom_api": {
            "base_url": base_url,
            "auth_header": "api-subscription-key",
            "endpoints": {
                "get_due_list": f"GET {base_url}/api/cowork/due-list",
                "log_result":   f"POST {base_url}/api/cowork/log-result",
                "get_summary":  f"GET {base_url}/api/cowork/status",
            },
        },
        "skills": [
            {
                "name": "Fetch Unpaid Dues",
                "description": "Get list of customers with pending payments that need a reminder call today",
                "api_call": f"GET {base_url}/api/cowork/due-list",
            },
            {
                "name": "Log Call Result",
                "description": "Record the outcome of a reminder call and update the payment status",
                "api_call": f"POST {base_url}/api/cowork/log-result",
            },
        ],
        "scheduled_task": {
            "name": "Daily Payment Reminder",
            "schedule": "Every day at 10:00 AM IST",
            "instruction": (
                "1. Call GET /api/cowork/due-list to get today's payment reminders. "
                "2. For each party in the list, use Voice Agents (Samvaad) to call their phone number "
                "   using the provided call_script. "
                "3. After each call, POST the result to /api/cowork/log-result. "
                "4. If debtor says paid → status=paid. "
                "   If they give a date → status=promise_date with the date. "
                "   If no answer → status=no_answer."
            ),
        },
    }
