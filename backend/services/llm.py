import os
import json
import re
import asyncio
from google import genai
from google.genai import types

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = "gemini-2.5-flash"

EXTRACT_PROMPT = """Extract all transactions from this Indian language text.
Return ONLY a JSON array (not an object). Each item must have these exact fields:
type (expense or income), item, amount, category, payment_method, party, original_text

Rules:
- "X ne diya" or "X paid" → income, party = X
- "X liya" or "X kharida" → expense
- Default payment_method is Cash
- Return array even if only one transaction

Transcript: {transcript}

Output (JSON array only):"""


def _clean_json(text: str) -> list:
    text = text.strip()
    # Try to find array first
    match = re.search(r'\[.*\]', text, re.DOTALL)
    if match:
        result = json.loads(match.group())
        # If it's a list return as is, if single dict wrap in list
        return result if isinstance(result, list) else [result]
    # Try parsing as-is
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
    return _clean_json(raw)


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
