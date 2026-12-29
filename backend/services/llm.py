import os
import json
import re
import asyncio
import httpx
from datetime import datetime, timedelta
from google import genai
from google.genai import types

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = "gemini-2.5-flash"

SARVAM_API_KEY = os.getenv("SARVAM_API_KEY")
TOKEN_FACTORY_API_KEY = os.getenv("TOKEN_FACTORY_API_KEY") or SARVAM_API_KEY
SARVAM_FALLBACK_MODEL = "sarvam-105b-conversations"

EXTRACT_PROMPT = """Extract all transactions from this Indian language text.
Return ONLY a JSON array. Each item must have these exact fields:
type, item, amount, category, payment_method, party, status, original_text, date_hint, plan

Rules for type + status:
- Completed expense (chai liya, auto diya, paid rent) → type: expense, status: paid
- Completed income (salary mila, Raju ne diya, sold saris) → type: income, status: paid
- Someone OWES ME money (X enaku tharananum, X should give me, X owes me, X kitta panam vaanga poren) → type: income, status: unpaid, plan: null
  * Tamil: "X enaku N tharananum" / "X enaku kodukanum" / "X kitta panam vaanga" → income, unpaid, NO plan
  * Hindi: "X ko dena hai mujhe" / "X se lena hai" → income, unpaid, NO plan
- I OWE someone money for a future date (will pay X next week, X ko dena hai on 5th) → type: expense, plan: due, status: paid

Rules for plan field — set ONLY for these exact cases:
- "emi" → user is setting up a NEW monthly loan/EMI they will track ("bike loan 4200 every month on 10th")
- "due" → I need to PAY someone on a future specific date ("will pay Raju 5000 on Dec 31")
- "goal" → user is saving up for something ("saving 50000 for phone by June")
- null → EVERYTHING ELSE including "X owes me", completed transactions, today's expenses

CRITICAL: "X enaku tharananum" (X needs to give me) = income + unpaid + plan: null — NOT plan: due
CRITICAL: plan: due is ONLY for expenses I need to PAY, never for money I need to COLLECT

- Default payment_method is Cash
- category: Sales, Stock, Food, Transport, Rent, Utilities, Wages, Shopping, Bills, Entertainment, Salary, Vehicle, Family, Other
- For date_hint:
  * "today" / aaj / innaiku / inru
  * "yesterday" / kal / nettru / nethe
  * "day_before_yesterday" / parson / munnadi
  * "N_days_ago" (e.g. "3_days_ago")
  * "this_month_DD" (e.g. "this_month_15")
  * "YYYY_MM_DD" (e.g. "2026_11_15") for specific month+day
  * "last_week"
  * null if no date

Examples:
- "nettru auto 80 diya" → type:expense, status:paid, date_hint:yesterday, plan:null
- "Raju enaku 2000 tharananum" → type:income, status:unpaid, party:Raju, plan:null
- "Monika enaku 10k tharananum" → type:income, status:unpaid, party:Monika, plan:null
- "bike loan 4200 har mahine 10 tarikh ko" → type:expense, plan:emi, amount:4200
- "Priya ko 5000 dena hai Dec 31 ko" → type:expense, plan:due, party:Priya
- "50000 save karna hai bike ke liye June tak" → type:expense, plan:goal, amount:50000

Transcript: {transcript}

Output (JSON array only):"""


def resolve_date_hint(date_hint: str | None) -> str:
    """Convert date hint string to ISO date string."""
    today = datetime.now().date()

    if not date_hint or date_hint == "today":
        return datetime.now().isoformat()

    if date_hint == "yesterday":
        d = today - timedelta(days=1)
        return datetime(d.year, d.month, d.day, 12, 0, 0).isoformat()

    if date_hint == "day_before_yesterday":
        d = today - timedelta(days=2)
        return datetime(d.year, d.month, d.day, 12, 0, 0).isoformat()

    if date_hint == "last_week":
        d = today - timedelta(days=7)
        return datetime(d.year, d.month, d.day, 12, 0, 0).isoformat()

    days_ago = re.match(r"(\d+)_days_ago", date_hint)
    if days_ago:
        n = int(days_ago.group(1))
        d = today - timedelta(days=n)
        return datetime(d.year, d.month, d.day, 12, 0, 0).isoformat()

    month_day = re.match(r"this_month_(\d+)", date_hint)
    if month_day:
        day = int(month_day.group(1))
        try:
            d = today.replace(day=day)
            return datetime(d.year, d.month, d.day, 12, 0, 0).isoformat()
        except ValueError:
            pass

    specific = re.match(r"(\d{4})_(\d{1,2})_(\d{1,2})", date_hint)
    if specific:
        try:
            year, month, day = int(specific.group(1)), int(specific.group(2)), int(specific.group(3))
            return datetime(year, month, day, 12, 0, 0).isoformat()
        except ValueError:
            pass

    return datetime.now().isoformat()


def _clean_json(text: str) -> list:
    text = text.strip()
    match = re.search(r'\[.*\]', text, re.DOTALL)
    if match:
        result = json.loads(match.group())
        return result if isinstance(result, list) else [result]
    result = json.loads(text)
    return result if isinstance(result, list) else [result]


def _resolve_items(items: list) -> list:
    """Keep date_hint as-is so the frontend can resolve using local timezone."""
    # We do NOT resolve dates on the server (server is UTC, user may be IST/other)
    # Frontend will resolve date_hint using local time for correct date
    return items


# ─── Primary: Gemini 2.5 Flash ───────────────────────────────────────────────

def _call_gemini(transcript: str) -> list:
    client = genai.Client(api_key=GEMINI_API_KEY)
    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=EXTRACT_PROMPT.format(transcript=transcript),
        config=types.GenerateContentConfig(temperature=0.1),
    )
    raw = response.text.strip()
    print(f"[Gemini] raw: {raw[:150]}")
    return _resolve_items(_clean_json(raw))


# ─── Fallback: Sarvam 105B via Token Factory ─────────────────────────────────

async def _call_sarvam_fallback(transcript: str) -> list:
    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.post(
            "https://api.sarvam.ai/v2/chat/completions",  # Token Factory
            headers={
                "api-subscription-key": TOKEN_FACTORY_API_KEY,  # Token Factory dedicated key
                "Content-Type": "application/json",
            },
            json={
                "model": SARVAM_FALLBACK_MODEL,
                "messages": [
                    {
                        "role": "system",
                        "content": "You are a financial data extraction assistant. Always return valid JSON array only.",
                    },
                    {
                        "role": "user",
                        "content": EXTRACT_PROMPT.format(transcript=transcript),
                    },
                ],
                "temperature": 0.1,
                "max_tokens": 1024,
            },
        )
        response.raise_for_status()
        content = response.json()["choices"][0]["message"]["content"]
        print(f"[Sarvam fallback] raw: {content[:150]}")
        return _resolve_items(_clean_json(content))


# ─── Main: Gemini first, Sarvam fallback ────────────────────────────────────

async def extract_transactions(transcript: str) -> list:
    # Primary: Gemini 2.5 Flash
    try:
        result = await asyncio.to_thread(_call_gemini, transcript)
        print(f"[Gemini] extracted {len(result)} transactions")
        return result
    except Exception as e:
        print(f"[Gemini] failed: {type(e).__name__}: {e} — trying Sarvam fallback")

    # Fallback: Sarvam 105B
    try:
        result = await _call_sarvam_fallback(transcript)
        print(f"[Sarvam fallback] extracted {len(result)} transactions")
        return result
    except Exception as e:
        print(f"[Sarvam fallback] also failed: {type(e).__name__}: {e}")
        return []


async def build_confirmation_text(item: dict, language: str = "hi-IN") -> str:
    templates = {
        "hi-IN": "{item} ke liye {amount} rupaye — sahi hai?",
        "ta-IN": "{item} kooda {amount} rupai — sari ya?",
        "te-IN": "{item} kosam {amount} rupayalu — sari ga?",
        "ml-IN": "{item} kku {amount} roopa — ശരിയാണോ?",
        "kn-IN": "{item} ge {amount} rupai — sari ya?",
    }
    template = templates.get(language, templates["hi-IN"])
    return template.format(item=item.get("item", ""), amount=int(item.get("amount", 0)))
