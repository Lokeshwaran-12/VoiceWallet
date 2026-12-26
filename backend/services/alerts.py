"""
Phase 5: Owner Alerts & Response Processing

Monitors call results and unpaid dues to surface
actionable alerts for the shop owner.
"""

import os
import json
from datetime import datetime, timedelta
from services.storage import get_transactions, get_parties
from services.reminder import load_call_log, load_settings, get_retry_count
from services.cowork import load_followups

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "data")


def get_owner_alerts() -> list:
    """
    Generate actionable alerts for the shop owner.

    Alert types:
    1. DISPUTE    — customer disputed a payment, needs verification
    2. MAX_RETRIES — exhausted all call attempts, manual follow-up needed
    3. PROMISE_DUE — customer promised to pay today, check if received
    4. NO_PHONE   — unpaid dues but no phone number to call
    5. LARGE_DUE  — high-value unpaid amount overdue
    6. PAID       — payment received (positive notification)
    """
    transactions = get_transactions()
    parties = get_parties()
    call_log = load_call_log()
    settings = load_settings()
    followups = load_followups()
    today = datetime.now().date().isoformat()
    party_phones = {p["name"].strip().lower(): p.get("phone", "") for p in parties}

    alerts = []

    # 1. DISPUTE alerts — from call log
    disputed = [e for e in call_log if e.get("result") == "dispute"]
    for d in disputed:
        alerts.append({
            "type": "DISPUTE",
            "severity": "high",
            "party_name": d.get("party_name"),
            "message": f"{d['party_name']} disputed the payment. Verify if already paid.",
            "action": "Review transaction manually",
            "timestamp": d.get("called_at"),
        })

    # 2. MAX_RETRIES alerts
    for txn in transactions:
        if txn.get("type") != "income" or txn.get("status") != "unpaid":
            continue
        party = (txn.get("party") or "").strip()
        if not party:
            continue
        retries = get_retry_count(party)
        if retries >= settings.get("max_retries", 3):
            # Check not already alerted
            if not any(a["party_name"] == party and a["type"] == "MAX_RETRIES" for a in alerts):
                alerts.append({
                    "type": "MAX_RETRIES",
                    "severity": "high",
                    "party_name": party,
                    "amount": txn.get("amount"),
                    "message": f"{party} has not answered after {retries} calls. Manual follow-up needed.",
                    "action": "Call manually or visit in person",
                    "timestamp": datetime.now().isoformat(),
                })

    # 3. PROMISE_DUE — follow-ups due today
    for fu in followups:
        if fu.get("done"):
            continue
        promise_date = fu.get("promise_date", "")
        if promise_date <= today:
            alerts.append({
                "type": "PROMISE_DUE",
                "severity": "medium",
                "party_name": fu["party_name"],
                "amount": fu["amount"],
                "message": f"{fu['party_name']} promised ₹{int(fu['amount'])} by {promise_date}. Check if received.",
                "action": "Verify payment or trigger follow-up call",
                "promise_date": promise_date,
                "timestamp": datetime.now().isoformat(),
            })

    # 4. NO_PHONE alerts
    for txn in transactions:
        if txn.get("type") != "income" or txn.get("status") != "unpaid":
            continue
        party = (txn.get("party") or "").strip()
        if not party:
            continue
        phone = party_phones.get(party.lower(), "")
        if not phone:
            amount = txn.get("amount", 0)
            if amount >= settings.get("min_amount", 500):
                if not any(a["party_name"] == party and a["type"] == "NO_PHONE" for a in alerts):
                    alerts.append({
                        "type": "NO_PHONE",
                        "severity": "low",
                        "party_name": party,
                        "amount": amount,
                        "message": f"{party} owes ₹{int(amount)} but has no phone number.",
                        "action": "Add phone number in Parties page to enable automatic reminders",
                        "timestamp": datetime.now().isoformat(),
                    })

    # 5. LARGE_DUE — high value overdue
    large_threshold = settings.get("min_amount", 500) * 10  # 10x threshold
    for txn in transactions:
        if txn.get("type") != "income" or txn.get("status") != "unpaid":
            continue
        amount = txn.get("amount", 0)
        if amount < large_threshold:
            continue
        party = (txn.get("party") or "").strip()
        try:
            days_overdue = (datetime.now() - datetime.fromisoformat(txn["timestamp"])).days
        except Exception:
            days_overdue = 0
        if days_overdue >= 7:
            if not any(a["party_name"] == party and a["type"] == "LARGE_DUE" for a in alerts):
                alerts.append({
                    "type": "LARGE_DUE",
                    "severity": "high",
                    "party_name": party,
                    "amount": amount,
                    "days_overdue": days_overdue,
                    "message": f"Large payment: {party} owes ₹{int(amount)} for {days_overdue} days.",
                    "action": "Prioritize this collection",
                    "timestamp": datetime.now().isoformat(),
                })

    # 6. PAID — recent payments received (last 24 hours)
    yesterday = (datetime.now() - timedelta(hours=24)).isoformat()
    recent_paid = [
        e for e in call_log
        if e.get("result") == "paid"
        and e.get("called_at", "") >= yesterday
    ]
    for p in recent_paid:
        alerts.append({
            "type": "PAID",
            "severity": "info",
            "party_name": p.get("party_name"),
            "message": f"Payment confirmed from {p['party_name']}.",
            "action": "Mark as settled in your records",
            "timestamp": p.get("called_at"),
        })

    # Sort: high severity first, then by timestamp desc
    severity_order = {"high": 0, "medium": 1, "low": 2, "info": 3}
    alerts.sort(key=lambda x: (severity_order.get(x["severity"], 9), x.get("timestamp", "")))
    return alerts


def mark_followup_done(party_name: str):
    """Mark a follow-up as completed."""
    followups = load_followups()
    for fu in followups:
        if fu["party_name"] == party_name and not fu.get("done"):
            fu["done"] = True
            fu["done_at"] = datetime.now().isoformat()
    _save_followups(followups)


def _save_followups(followups: list):
    import os
    followup_file = os.path.join(DATA_DIR, "followups.json")
    with open(followup_file, "w") as f:
        json.dump(followups, f, indent=2)


def get_collection_report() -> dict:
    """
    Generate a comprehensive collection report.
    Shows total collected, pending, and efficiency rate.
    """
    transactions = get_transactions()
    call_log = load_call_log()

    total_unpaid = sum(
        t["amount"] for t in transactions
        if t.get("type") == "income" and t.get("status") == "unpaid"
    )
    total_collected_via_calls = sum(
        e.get("total_amount", 0) for e in call_log
        if e.get("result") == "paid"
    )
    total_calls = len(call_log)
    successful_calls = sum(1 for e in call_log if e.get("result") == "paid")
    success_rate = round((successful_calls / total_calls * 100) if total_calls > 0 else 0, 1)

    return {
        "total_unpaid": total_unpaid,
        "collected_via_reminders": total_collected_via_calls,
        "total_calls_made": total_calls,
        "successful_collections": successful_calls,
        "success_rate_percent": success_rate,
        "followups_pending": len([f for f in load_followups() if not f.get("done")]),
    }
