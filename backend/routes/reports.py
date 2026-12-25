from fastapi import APIRouter
from services.storage import get_transactions
from datetime import datetime, timedelta
from collections import defaultdict
import httpx
import os

router = APIRouter()

SARVAM_API_KEY = os.getenv("SARVAM_API_KEY")


@router.get("/reports/today")
async def today_report():
    txns = get_transactions(date_filter="today")
    received = sum(t["amount"] for t in txns if t["type"] == "income")
    paid = sum(t["amount"] for t in txns if t["type"] == "expense")
    return {
        "received": received,
        "paid": paid,
        "net": received - paid,
        "transactions": txns,
    }


@router.get("/reports/monthly")
async def monthly_report():
    txns = get_transactions(date_filter="this_month")
    sales = sum(t["amount"] for t in txns if t["type"] == "income")
    expenses = sum(t["amount"] for t in txns if t["type"] == "expense")

    category_breakdown = defaultdict(float)
    payment_breakdown = defaultdict(float)

    for t in txns:
        if t["type"] == "expense":
            category_breakdown[t.get("category", "Other")] += t["amount"]
        payment_breakdown[t.get("payment_method", "Cash")] += t["amount"]

    top_category = max(category_breakdown, key=category_breakdown.get) if category_breakdown else None
    top_payment = max(payment_breakdown, key=payment_breakdown.get) if payment_breakdown else "Cash"

    now = datetime.now()
    period_start = now.replace(day=1).strftime("%-d")
    period_end = now.strftime("%-d %b")

    return {
        "period": f"{period_start} to {period_end} {now.strftime('%b')}",
        "month": now.strftime("%B %Y"),
        "sales": sales,
        "money_received": sales,
        "expenses": expenses,
        "money_paid": expenses,
        "running_costs": expenses,
        "profit": sales - expenses,
        "top_category": top_category,
        "top_payment": top_payment,
        "category_breakdown": dict(category_breakdown),
        "payment_breakdown": dict(payment_breakdown),
        "transaction_count": len(txns),
    }


@router.get("/reports/insights")
async def get_insights():
    txns = get_transactions(date_filter="this_month")
    if not txns:
        return {"insights": [
            "No transactions recorded this month yet.",
            "Tap the mic to start tracking your expenses.",
        ]}

    sales = sum(t["amount"] for t in txns if t["type"] == "income")
    expenses = sum(t["amount"] for t in txns if t["type"] == "expense")
    profit = sales - expenses

    category_breakdown = defaultdict(float)
    payment_breakdown = defaultdict(float)
    for t in txns:
        if t["type"] == "expense":
            category_breakdown[t.get("category", "Other")] += t["amount"]
        payment_breakdown[t.get("payment_method", "Cash")] += t["amount"]

    top_category = max(category_breakdown, key=category_breakdown.get) if category_breakdown else "various"
    top_payment = max(payment_breakdown, key=payment_breakdown.get) if payment_breakdown else "Cash"

    insights = []

    if sales > 0:
        insights.append(f"You received ₹{sales:,.0f} this month.")
    if expenses > 0:
        insights.append(f"₹{expenses:,.0f} came out as {top_payment}.")
    if top_category:
        insights.append(f"Most spending was on {top_category}.")
    if profit > 0:
        insights.append(f"You are ahead by ₹{profit:,.0f} this month.")
    elif profit < 0:
        insights.append(f"You spent ₹{abs(profit):,.0f} more than you received.")
    else:
        insights.append("Income and expenses are balanced this month.")

    return {"insights": insights}


@router.get("/reports/daily-chart")
async def daily_chart():
    txns = get_transactions(date_filter="this_month")
    daily = defaultdict(lambda: {"income": 0.0, "expense": 0.0})

    for t in txns:
        day = t.get("timestamp", "")[:10]
        if t["type"] == "income":
            daily[day]["income"] += t["amount"]
        else:
            daily[day]["expense"] += t["amount"]

    today = datetime.now().date()
    chart = []
    for i in range(30):
        date = (today - timedelta(days=29 - i)).isoformat()
        chart.append({
            "date": date,
            "day": int(date.split("-")[2]),
            "income": daily[date]["income"],
            "expense": daily[date]["expense"],
        })
    return chart
