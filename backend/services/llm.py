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
Return ONLY a JSON array (not an object). Each item must have these exact fields:
type (expense or income), item, amount, category, payment_method, party, original_text, date_hint, plan

Rules:
- "X ne diya" or "X paid" or "X se mila" → income, party = X
- "X liya" or "X kharida" → expense
- Default payment_method is Cash
- Return array even if only one transaction
- category must be one of: Sales, Stock, Food, Transport, Rent, Utilities, Wages, Shopping, Bills, Entertainment, Salary, Vehicle, Family, Other
- plan field: set ONLY for future obligations (goes to Track tab, not ledger):
  * "emi" if monthly loan/EMI ("EMI every month", "monthly installment", "loan payment on Nth")
  * "due" if one-time future payment ("will pay on Dec 31", "need to pay next week")
  * "goal" if savings target ("saving for bike by June", "want to save 50000")
  * null for all regular past/present transactions
- For date_hint: extract any date reference from text. Use these exact values:
  * "today" if today / aaj / innaiku / inru
  * "yesterday" if yesterday / kal / nettru / nethe
  * "day_before_yesterday" if two days ago / parson / munnadi
  * "N_days_ago" (e.g. "3_days_ago") if N days ago
  * "this_month_DD" (e.g. "this_month_15") if they say 15th this month / this month 15
  * "YYYY_MM_DD" (e.g. "2026_11_15") if they say a specific month: Nov 15, November 15, 15th November
  * "last_week" if last week
  * null if no date mentioned (default to today)

Month name mapping: Jan=01, Feb=02, Mar=03, Apr=04, May=05, Jun=06, Jul=07, Aug=08, Sep=09, Oct=10, Nov=11, Dec=12

Examples:
- "yesterday I paid 500 for food" → date_hint: "yesterday"
- "this month 15th I bought movie ticket 550" → date_hint: "this_month_15"
- "November 15 petrol 100" → date_hint: "2026_11_15"
- "15th November movie ticket" → date_hint: "2026_11_15"
- "3 days ago petrol 100" → date_hint: "3_days_ago"
- "nettru auto 80 diya" → date_hint: "yesterday"
- "innaiku sabzi 150 liya" → date_hint: "today"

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
