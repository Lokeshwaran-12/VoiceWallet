import os
import json
import re
import asyncio
from datetime import datetime, timedelta
from google import genai
from google.genai import types

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = "gemini-2.5-flash"

EXTRACT_PROMPT = """Extract all transactions from this Indian language text.
Return ONLY a JSON array (not an object). Each item must have these exact fields:
type (expense or income), item, amount, category, payment_method, party, original_text, date_hint

Rules:
- "X ne diya" or "X paid" or "X se mila" → income, party = X
- "X liya" or "X kharida" → expense
- Default payment_method is Cash
- Return array even if only one transaction
- category must be one of: Sales, Stock, Food, Transport, Rent, Utilities, Wages, Shopping, Bills, Entertainment, Salary, Vehicle, Family, Other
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

    # N_days_ago
    days_ago = re.match(r"(\d+)_days_ago", date_hint)
    if days_ago:
        n = int(days_ago.group(1))
        d = today - timedelta(days=n)
        return datetime(d.year, d.month, d.day, 12, 0, 0).isoformat()

    # this_month_DD
    month_day = re.match(r"this_month_(\d+)", date_hint)
    if month_day:
        day = int(month_day.group(1))
        try:
            d = today.replace(day=day)
            return datetime(d.year, d.month, d.day, 12, 0, 0).isoformat()
        except ValueError:
            pass

    # YYYY_MM_DD — specific date with month (e.g. "2026_11_15" = Nov 15 2026)
    specific = re.match(r"(\d{4})_(\d{1,2})_(\d{1,2})", date_hint)
    if specific:
        try:
            year, month, day = int(specific.group(1)), int(specific.group(2)), int(specific.group(3))
            return datetime(year, month, day, 12, 0, 0).isoformat()
        except ValueError:
            pass

    # Default fallback
    return datetime.now().isoformat()


def _clean_json(text: str) -> list:
    text = text.strip()
    match = re.search(r'\[.*\]', text, re.DOTALL)
    if match:
        result = json.loads(match.group())
        return result if isinstance(result, list) else [result]
    result = json.loads(text)
    return result if isinstance(result, list) else [result]


def _call_gemini(transcript: str) -> list:
    client = genai.Client(api_key=GEMINI_API_KEY)
    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=EXTRACT_PROMPT.format(transcript=transcript),
        config=types.GenerateContentConfig(temperature=0.1),
    )
    raw = response.text.strip()
    print(f"Gemini raw response: {raw[:200]}")
    items = _clean_json(raw)

    # Resolve date hints to actual timestamps
    for item in items:
        date_hint = item.pop("date_hint", None)
        item["timestamp"] = resolve_date_hint(date_hint)

    return items


async def extract_transactions(transcript: str) -> list:
    try:
        result = await asyncio.to_thread(_call_gemini, transcript)
        print(f"Extracted {len(result)} transactions")
        return result
    except Exception as e:
        print(f"Gemini extraction error: {type(e).__name__}: {e}")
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
