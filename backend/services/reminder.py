"""Reminder service — Supabase PostgreSQL backed."""
from datetime import datetime
from collections import defaultdict
from db import fetchall, fetchone, execute

DEFAULT_SETTINGS = {"min_amount": 500, "days_before_call": 7, "max_retries": 3, "call_hour": 10, "enabled": True}

def load_settings(user_name="default"):
    row = fetchone("SELECT * FROM reminder_settings WHERE user_name = %s", (user_name,))
    if not row: return DEFAULT_SETTINGS.copy()
    return {"min_amount": float(row["min_amount"]), "days_before_call": row["days_before_call"],
            "max_retries": row["max_retries"], "call_hour": row["call_hour"], "enabled": bool(row["enabled"])}

def save_settings(settings, user_name="default"):
    merged = {**DEFAULT_SETTINGS, **settings}
    execute("""INSERT INTO reminder_settings (user_name,min_amount,days_before_call,max_retries,call_hour,enabled)
               VALUES (%s,%s,%s,%s,%s,%s) ON CONFLICT (user_name) DO UPDATE SET
               min_amount=EXCLUDED.min_amount,days_before_call=EXCLUDED.days_before_call,
               max_retries=EXCLUDED.max_retries,call_hour=EXCLUDED.call_hour,enabled=EXCLUDED.enabled,updated_at=NOW()""",
            (user_name,merged["min_amount"],merged["days_before_call"],merged["max_retries"],merged["call_hour"],merged["enabled"]))
    return merged

def _fmt_log(row):
    return {"party_name": row.get("party_name",""), "phone": row.get("phone",""),
            "total_amount": float(row["total_amount"]) if row.get("total_amount") else 0,
            "call_id": row.get("call_id",""), "result": row.get("result",""),
            "call_status": row.get("call_status",""), "debtor_response": row.get("debtor_response",""),
            "promise_date": row.get("promise_date",""),
            "transaction_ids": row.get("transaction_ids","").split(",") if row.get("transaction_ids") else [],
            "called_at": row["called_at"].isoformat() if hasattr(row.get("called_at"),"isoformat") else str(row.get("called_at",""))}

def load_call_log(user_name="default"):
    return [_fmt_log(r) for r in fetchall("SELECT * FROM call_log WHERE user_name=%s ORDER BY called_at DESC",(user_name,))]

def add_call_log_entry(entry, user_name="default"):
    txn_ids = entry.get("transaction_ids",[])
    if isinstance(txn_ids, list): txn_ids = ",".join(str(t) for t in txn_ids)
    execute("""INSERT INTO call_log (user_name,party_name,phone,total_amount,call_id,result,call_status,debtor_response,promise_date,transaction_ids)
               VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
            (user_name,entry.get("party_name",""),entry.get("phone",""),float(entry.get("total_amount",0) or 0),
             entry.get("call_id",""),entry.get("result",""),entry.get("call_status",""),
             entry.get("debtor_response",""),entry.get("promise_date",""),txn_ids))

def was_called_today(party_name, user_name="default"):
    return fetchone("SELECT 1 FROM call_log WHERE user_name=%s AND party_name=%s AND DATE(called_at)=CURRENT_DATE LIMIT 1",(user_name,party_name)) is not None

def get_retry_count(party_name, user_name="default"):
    row = fetchone("SELECT COUNT(*) as cnt FROM call_log WHERE user_name=%s AND party_name=%s",(user_name,party_name))
    return int(row["cnt"]) if row else 0

def get_call_summary(user_name="default"):
    rows = fetchall("SELECT result,COUNT(*) as cnt FROM call_log WHERE user_name=%s GROUP BY result",(user_name,))
    s = {"total_calls":0,"paid":0,"pending":0,"no_answer":0,"disputed":0}
    for row in rows:
        cnt=int(row["cnt"]); s["total_calls"]+=cnt; r=row["result"]
        if r=="paid": s["paid"]+=cnt
        elif r in("pending","promise_date"): s["pending"]+=cnt
        elif r=="no_answer": s["no_answer"]+=cnt
        elif r=="dispute": s["disputed"]+=cnt
    return s

def get_pending_reminders(transactions, parties, user_name="default"):
    settings = load_settings(user_name)
    if not settings.get("enabled"): return []
    min_amount=settings["min_amount"]; days_threshold=settings["days_before_call"]
    max_retries=settings["max_retries"]; today=datetime.now()
    party_phones={p["name"].strip().lower():p.get("phone","") for p in parties}
    party_dues=defaultdict(list)
    for txn in transactions:
        if txn.get("type")!="income" or txn.get("status")!="unpaid": continue
        party=(txn.get("party") or "").strip()
        if not party: continue
        try: days_overdue=(today-datetime.fromisoformat(txn["timestamp"])).days
        except: continue
        party_dues[party].append({"transaction_id":txn.get("id"),"item":txn.get("item",""),"amount":float(txn.get("amount",0)),"days_overdue":days_overdue})
    reminders=[]
    for party_name,dues in party_dues.items():
        total=sum(d["amount"] for d in dues); max_days=max(d["days_overdue"] for d in dues)
        if total<min_amount or max_days<days_threshold: continue
        if was_called_today(party_name,user_name) or get_retry_count(party_name,user_name)>=max_retries: continue
        phone=party_phones.get(party_name.lower(),"")
        if not phone: continue
        reminders.append({"party_name":party_name,"phone":phone,"total_amount":total,"transaction_count":len(dues),
            "items_summary":", ".join(f"{d['item']} ₹{int(d['amount'])}" for d in dues[:3]),
            "max_days_overdue":max_days,"retry_count":get_retry_count(party_name,user_name),
            "max_retries":max_retries,"transaction_ids":[d["transaction_id"] for d in dues],
            "priority_score":total*max_days})
    reminders.sort(key=lambda x:x["priority_score"],reverse=True)
    return reminders
