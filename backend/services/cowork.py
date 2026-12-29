"""Cowork service — Supabase PostgreSQL backed."""
import os
from datetime import datetime
from db import fetchall, fetchone, execute
from services.reminder import get_pending_reminders, add_call_log_entry, load_call_log, load_settings
from services.storage import get_transactions, get_parties, update_transaction
from services.voice_clone import load_clone

def load_followups(user_name="default"):
    rows = fetchall("SELECT * FROM followups WHERE user_name=%s ORDER BY created_at DESC",(user_name,))
    return [{"party_name":r["party_name"],"promise_date":r["promise_date"],"amount":float(r["amount"] or 0),"done":bool(r["done"]),"created_at":str(r["created_at"])} for r in rows]

def save_followup(party_name, promise_date, amount, user_name="default"):
    execute("INSERT INTO followups (user_name,party_name,promise_date,amount) VALUES (%s,%s,%s,%s)",
            (user_name,party_name,promise_date,float(amount)))

def get_due_followups(user_name="default"):
    today = datetime.now().date().isoformat()
    rows = fetchall("SELECT * FROM followups WHERE user_name=%s AND done=FALSE AND promise_date<=%s",(user_name,today))
    return [{"party_name":r["party_name"],"promise_date":r["promise_date"],"amount":float(r["amount"] or 0)} for r in rows]

def build_call_script(party_name, total_amount, items_summary, language):
    scripts = {
        "hi-IN": f"Aap {party_name} se baat kar rahe hain. ₹{int(total_amount)} pending hai ({items_summary}). Poochein: 'Aap kab payment karenge?'",
        "ta-IN": f"{party_name} kitta pesungal. ₹{int(total_amount)} pending irruku ({items_summary}). Kelunga: 'Eppadi settle pannuvinga?'",
        "en-IN": f"You are calling {party_name}. ₹{int(total_amount)} is pending ({items_summary}). Ask: 'When will you settle this payment?'",
    }
    return scripts.get(language, scripts["en-IN"])

def process_call_result(party_name, call_status, debtor_response, promise_date, transaction_ids, user_name="default"):
    transactions = get_transactions(user_name=user_name)
    total_amount = sum(t["amount"] for t in transactions if t.get("id") in transaction_ids)
    log_entry = {"party_name":party_name,"call_status":call_status,"debtor_response":debtor_response,
                 "promise_date":promise_date,"transaction_ids":transaction_ids,"result":call_status}
    if call_status == "paid":
        for txn_id in transaction_ids:
            update_transaction(txn_id, {"status":"paid"}, user_name)
        add_call_log_entry({**log_entry,"result":"paid"}, user_name)
        return {"action_taken":"marked_paid","next_step":"none","message":f"₹{int(total_amount)} from {party_name} marked as received."}
    elif call_status == "promise_date" and promise_date:
        save_followup(party_name, promise_date, total_amount, user_name)
        add_call_log_entry({**log_entry,"result":"pending"}, user_name)
        return {"action_taken":"followup_scheduled","next_step":f"Call again on {promise_date}","message":f"{party_name} promised to pay by {promise_date}."}
    elif call_status == "no_answer":
        add_call_log_entry({**log_entry,"result":"no_answer"}, user_name)
        return {"action_taken":"logged_no_answer","next_step":"retry_tomorrow","message":f"{party_name} did not answer."}
    elif call_status == "dispute":
        for txn_id in transaction_ids:
            update_transaction(txn_id, {"status":"unpaid","disputed":True}, user_name)
        add_call_log_entry({**log_entry,"result":"dispute"}, user_name)
        return {"action_taken":"flagged_dispute","next_step":"owner_review","message":f"{party_name} disputes the payment."}
    else:
        add_call_log_entry({**log_entry,"result":"failed"}, user_name)
        return {"action_taken":"logged_failure","next_step":"retry_tomorrow","message":f"Call to {party_name} failed."}

def get_cowork_setup_config(base_url):
    return {"custom_api":{"base_url":base_url,"endpoints":{"get_due_list":f"GET {base_url}/api/cowork/due-list","log_result":f"POST {base_url}/api/cowork/log-result"}}}
