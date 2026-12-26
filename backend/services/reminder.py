import os
import json
from datetime import datetime, timedelta
from collections import defaultdict

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "data")
SETTINGS_FILE = os.path.join(DATA_DIR, "reminder_settings.json")
CALL_LOG_FILE = os.path.join(DATA_DIR, "call_log.json")

DEFAULT_SETTINGS = {
    "min_amount": 500,
    "days_before_call": 7,
    "max_retries": 3,
    "call_hour": 10,
    "enabled": True,
}


def _ensure_data_dir():
    os.makedirs(DATA_DIR, exist_ok=True)


# ─── Settings ─────────────────────────────────────────────────────────────────

def load_settings() -> dict:
    try:
        with open(SETTINGS_FILE) as f:
            saved = json.load(f)
            return {**DEFAULT_SETTINGS, **saved}
    except Exception:
        return DEFAULT_SETTINGS.copy()


def save_settings(settings: dict):
    _ensure_data_dir()
    merged = {**DEFAULT_SETTINGS, **settings}
    with open(SETTINGS_FILE, "w") as f:
        json.dump(merged, f, indent=2)
    return merged


# ─── Call Log ─────────────────────────────────────────────────────────────────

def load_call_log() -> list:
    try:
        with open(CALL_LOG_FILE) as f:
            return json.load(f)
    except Exception:
        return []


def save_call_log(log: list):
    _ensure_data_dir()
    with open(CALL_LOG_FILE, "w") as f:
        json.dump(log, f, indent=2, default=str)


def was_called_today(party_name: str) -> bool:
    today = datetime.now().date().isoformat()
    log = load_call_log()
    return any(
        entry.get("party_name") == party_name and
        str(entry.get("called_at", ""))[:10] == today
        for entry in log
    )


def get_retry_count(party_name: str) -> int:
    log = load_call_log()
    return sum(1 for e in log if e.get("party_name") == party_name)


def add_call_log_entry(entry: dict):
    log = load_call_log()
    log.append({**entry, "called_at": datetime.now().isoformat()})
    save_call_log(log)


# ─── Debt Intelligence ────────────────────────────────────────────────────────

def get_pending_reminders(transactions: list, parties: list) -> list:
    """
    Analyze unpaid transactions and return a prioritized call list.

    Filters:
    - type == expense (we owe them) → NOT included
    - type == income AND status == unpaid → someone owes US → include
    - amount >= min_amount threshold
    - days overdue >= days_before_call
    - party has phone number
    - not already called today
    - retry count < max_retries
    """
    settings = load_settings()
    if not settings.get("enabled"):
        return []

    min_amount = settings["min_amount"]
    days_threshold = settings["days_before_call"]
    max_retries = settings["max_retries"]
    today = datetime.now()

    # Build party phone lookup
    party_phones = {p["name"].strip().lower(): p.get("phone", "") for p in parties}

    # Group unpaid income transactions by party
    party_dues: dict = defaultdict(list)
    for txn in transactions:
        if txn.get("type") != "income":
            continue
        if txn.get("status") != "unpaid":
            continue

        party = (txn.get("party") or "").strip()
        if not party:
            continue

        try:
            txn_date = datetime.fromisoformat(txn["timestamp"])
            days_overdue = (today - txn_date).days
        except Exception:
            continue

        party_dues[party].append({
            "transaction_id": txn.get("id"),
            "item": txn.get("item", ""),
            "amount": float(txn.get("amount", 0)),
            "days_overdue": days_overdue,
            "timestamp": txn.get("timestamp"),
        })

    # Build reminder list
    reminders = []
    for party_name, dues in party_dues.items():
        total_amount = sum(d["amount"] for d in dues)
        max_days_overdue = max(d["days_overdue"] for d in dues)

        # Apply filters
        if total_amount < min_amount:
            continue  # Too small to call about
        if max_days_overdue < days_threshold:
            continue  # Not overdue enough yet
        if was_called_today(party_name):
            continue  # Already called today
        if get_retry_count(party_name) >= max_retries:
            continue  # Max retries reached

        phone = party_phones.get(party_name.lower(), "")
        if not phone:
            continue  # No phone number

        # Build call script data
        transaction_ids = [d["transaction_id"] for d in dues]
        items_summary = ", ".join(
            f"{d['item']} ₹{int(d['amount'])}" for d in dues[:3]
        )

        reminders.append({
            "party_name": party_name,
            "phone": phone,
            "total_amount": total_amount,
            "transaction_count": len(dues),
            "items_summary": items_summary,
            "max_days_overdue": max_days_overdue,
            "retry_count": get_retry_count(party_name),
            "max_retries": max_retries,
            "transaction_ids": transaction_ids,
            "priority_score": total_amount * max_days_overdue,  # higher = call first
        })

    # Sort by priority: highest amount × most overdue first
    reminders.sort(key=lambda x: x["priority_score"], reverse=True)
    return reminders


def get_call_summary() -> dict:
    """Summary stats for the call log."""
    log = load_call_log()
    if not log:
        return {"total_calls": 0, "paid": 0, "pending": 0, "no_answer": 0, "disputed": 0}

    return {
        "total_calls": len(log),
        "paid": sum(1 for e in log if e.get("result") == "paid"),
        "pending": sum(1 for e in log if e.get("result") == "pending"),
        "no_answer": sum(1 for e in log if e.get("result") == "no_answer"),
        "disputed": sum(1 for e in log if e.get("result") == "dispute"),
    }
