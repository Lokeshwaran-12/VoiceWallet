import os
import httpx

SARVAM_API_KEY = os.getenv("SARVAM_API_KEY")
TOKEN_FACTORY_API_KEY = os.getenv("TOKEN_FACTORY_API_KEY") or SARVAM_API_KEY

BASE_URL = "https://api.sarvam.ai"

# Token Factory dedicated key for /v2/systemone (Decisions API)
TF_HEADERS = {
    "api-subscription-key": TOKEN_FACTORY_API_KEY,
    "Content-Type": "application/json",
}

HEADERS = {
    "api-subscription-key": SARVAM_API_KEY,
    "Content-Type": "application/json",
}

CATEGORIES = ["Food", "Transport", "Shopping", "Bills", "Entertainment", "Sales", "Other"]


# ─── 1. Smart Category Router ─────────────────────────────────────────────────
# Called BEFORE Gemini — classifies type + category from raw transcript

async def classify_transactions(transcript: str) -> dict:
    """
    Fast pre-classification using Prism before sending to Gemini.
    Returns: type (income/expense), category, confidence
    """
    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.post(
            f"{BASE_URL}/v2/systemone",  # Token Factory Decisions API
            headers=TF_HEADERS,  # Token Factory dedicated key
            json={
                "model": "sarvam-prism",
                "state": f"Transaction voice transcript: {transcript}",
                "questions": {
                    "has_income": {
                        "type": "noul",
                        "instructions": "Does this transcript mention receiving money, salary, payment received, or any income?",
                    },
                    "has_expense": {
                        "type": "noul",
                        "instructions": "Does this transcript mention spending money, buying something, paying for something, or any expense?",
                    },
                    "primary_category": {
                        "type": "choice",
                        "instructions": "What is the primary expense category mentioned in this transcript?",
                        "criteria": {
                            "Food": "Food, drinks, groceries, restaurant, chai, sabzi, rice",
                            "Transport": "Auto, petrol, diesel, bus, taxi, travel, cab",
                            "Shopping": "Clothes, electronics, shopping, purchase, shirt, phone",
                            "Bills": "Electricity, rent, EMI, insurance, recharge, mobile bill",
                            "Entertainment": "Movies, games, fun, outing, subscription",
                            "Sales": "Sold something, received payment, income from business",
                            "Other": "Anything else not covered above",
                        },
                    },
                },
            },
        )
        response.raise_for_status()
        answers = response.json()["answers"]
        return {
            "has_income": answers["has_income"]["noul"],
            "has_expense": answers["has_expense"]["noul"],
            "primary_category": answers["primary_category"]["choice"],
            "category_confidence": answers["primary_category"]["confidence"],
        }


# ─── 2. Smart Transaction Validator ───────────────────────────────────────────
# Called AFTER Gemini — validates each extracted transaction

async def validate_transaction(item: dict) -> dict:
    """
    Validate a single extracted transaction for correctness.
    Returns: is_suspicious, type_correct confidence, amount_realistic score
    """
    state = (
        f"Transaction: {item.get('item', '')} | "
        f"Amount: ₹{item.get('amount', 0)} | "
        f"Type: {item.get('type', 'expense')} | "
        f"Category: {item.get('category', 'Other')} | "
        f"Original text: {item.get('original_text', '')}"
    )

    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.post(
            f"{BASE_URL}/v2/systemone",  # Token Factory Decisions API
            headers=TF_HEADERS,  # Token Factory dedicated key
            json={
                "model": "sarvam-prism",
                "state": state,
                "questions": {
                    "is_suspicious": {
                        "type": "noul",
                        "instructions": (
                            "Is this transaction suspicious or potentially incorrect? "
                            "Consider: extremely high amount for the item type, "
                            "wrong type (income vs expense), duplicate-like entry, "
                            "or amount that doesn't match the item."
                        ),
                    },
                    "amount_realistic": {
                        "type": "score",
                        "instructions": "How realistic is this amount for this item in Indian rupees?",
                        "criteria": [
                            "completely unrealistic",
                            "very unlikely",
                            "questionable",
                            "somewhat unusual",
                            "plausible",
                            "realistic",
                            "very realistic",
                        ],
                    },
                    "type_correct": {
                        "type": "noul",
                        "instructions": (
                            "Is the income/expense classification correct? "
                            "Income = money received. Expense = money spent."
                        ),
                    },
                },
            },
        )
        response.raise_for_status()
        answers = response.json()["answers"]

        is_suspicious = answers["is_suspicious"]["noul"] > 0.7
        amount_score = answers["amount_realistic"]["score"]
        type_correct = answers["type_correct"]["noul"] > 0.5

        return {
            "is_suspicious": is_suspicious,
            "suspicion_score": round(answers["is_suspicious"]["noul"], 3),
            "amount_realistic_score": round(amount_score, 2),
            "type_correct": type_correct,
            "needs_review": is_suspicious or amount_score < 2.5,
        }


# ─── 3. Financial Health Score ────────────────────────────────────────────────
# Called on demand — scores overall financial health

async def score_financial_health(transactions: list) -> dict:
    """
    Score financial health 1-10 based on transaction patterns.
    Returns: score, risk level, primary concern, advice
    """
    if not transactions:
        return {
            "score": 5.0,
            "risk": "unknown",
            "concern": "no_data",
            "label": "No data yet",
        }

    total_income = sum(t["amount"] for t in transactions if t.get("type") == "income")
    total_expense = sum(t["amount"] for t in transactions if t.get("type") == "expense")
    txn_count = len(transactions)
    unpaid_count = sum(1 for t in transactions if t.get("status") == "unpaid")

    from collections import Counter
    categories = Counter(t.get("category", "Other") for t in transactions if t.get("type") == "expense")
    top_category = categories.most_common(1)[0][0] if categories else "None"
    top_category_amount = categories.most_common(1)[0][1] if categories else 0

    savings = total_income - total_expense
    savings_rate = (savings / total_income * 100) if total_income > 0 else 0

    state = (
        f"Financial summary: "
        f"Total income ₹{total_income}, Total expenses ₹{total_expense}, "
        f"Net savings ₹{savings}, Savings rate {savings_rate:.1f}%, "
        f"Transactions: {txn_count}, Unpaid dues: {unpaid_count}, "
        f"Top expense category: {top_category} (₹{top_category_amount})"
    )

    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.post(
            f"{BASE_URL}/v2/systemone",  # Token Factory Decisions API
            headers=TF_HEADERS,  # Token Factory dedicated key
            json={
                "model": "sarvam-prism",
                "state": state,
                "questions": {
                    "health_score": {
                        "type": "score",
                        "instructions": "Rate the overall financial health of this person.",
                        "criteria": [
                            "critical — severe overspending, no savings",
                            "poor — overspending most months",
                            "below average — barely breaking even",
                            "average — some savings, some overspend",
                            "above average — consistent savings",
                            "good — healthy savings rate",
                            "very good — strong financial discipline",
                            "excellent — well managed finances",
                        ],
                    },
                    "overspending_risk": {
                        "type": "noul",
                        "instructions": "Is this person at risk of running out of money before next income?",
                    },
                    "primary_concern": {
                        "type": "choice",
                        "instructions": "What is the most important financial concern to address?",
                        "criteria": {
                            "overspending": "Total expenses exceed income",
                            "high_single_category": "One category dominates spending",
                            "unpaid_dues": "Too many unpaid transactions",
                            "no_savings": "No savings being accumulated",
                            "healthy": "Finances look healthy, no major concern",
                        },
                    },
                },
            },
        )
        response.raise_for_status()
        answers = response.json()["answers"]

        raw_score = answers["health_score"]["score"]
        # Normalize to 1-10
        normalized = round(1 + (raw_score / 7) * 9, 1)
        normalized = max(1.0, min(10.0, normalized))

        risk = answers["overspending_risk"]["noul"]
        concern = answers["primary_concern"]["choice"]

        labels = {
            "critical": (1, 2),
            "poor": (2, 4),
            "average": (4, 6),
            "good": (6, 8),
            "excellent": (8, 10),
        }
        label = "Excellent" if normalized >= 8 else \
                "Good" if normalized >= 6 else \
                "Average" if normalized >= 4 else \
                "Poor" if normalized >= 2 else "Critical"

        return {
            "score": normalized,
            "label": label,
            "overspending_risk": round(risk, 3),
            "primary_concern": concern,
            "savings_rate": round(savings_rate, 1),
            "total_income": total_income,
            "total_expense": total_expense,
        }
