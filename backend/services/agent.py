import os
import json
import httpx
import base64
from datetime import datetime, timedelta

SARVAM_API_KEY = os.getenv("SARVAM_API_KEY")
# Token Factory has its own dedicated API key (tracked separately in TF dashboard)
TOKEN_FACTORY_API_KEY = os.getenv("TOKEN_FACTORY_API_KEY") or SARVAM_API_KEY
BASE_URL = "https://api.sarvam.ai"

# Token Factory headers — uses dedicated TF key for /v2/ endpoints
TF_HEADERS = {
    "api-subscription-key": TOKEN_FACTORY_API_KEY,
    "Content-Type": "application/json",
}

HEADERS = {
    "api-subscription-key": SARVAM_API_KEY,
    "Content-Type": "application/json",
}

LANGUAGE_SPEAKERS = {
    "hi-IN": "ritu_hi_conversation",
    "ta-IN": "meenakshi_ta_narration",
    "te-IN": "kavitha_te_conversation",
    "ml-IN": "anagha_ml_companion",
    "kn-IN": "chaitra_kn_conversation",
    "en-IN": "simran_en_conversation",
    "mr-IN": "nilesh_mr_conversation",
    "bn-IN": "arnab_bn_conversation",
    "gu-IN": "bhavik_gu_conversation",
    "pa-IN": "anand_pa_conversation",
    "or-IN": "debasish_or_narration",
}

AGENT_SYSTEM_PROMPT = """You are wallet.ai — the smart financial assistant inside VoiceWallet, built for Indian users.

## ABOUT VOICEWALLET
VoiceWallet is a voice-first expense tracker that works in 10 Indian languages (Tamil, Hindi, Telugu, Malayalam, Kannada, Marathi, Bengali, Gujarati, Punjabi, Odia). Users speak their expenses and income naturally — the app transcribes, extracts, and tracks automatically.

## FEATURES YOU KNOW ABOUT
1. **Voice Entry** — User speaks "chai 20 liya, auto 80 diya" → app saves both entries
2. **Receipt Scanner** — Scan any bill photo → items auto-extracted
3. **Track Tab** — For future obligations:
   - EMI/Loans: "bike loan 4200 every month on 10th" → tracked with countdown
   - Due Payments: "will pay Raju 5000 on Dec 31" → reminder created
   - Savings Goals: "saving 50000 for phone by June" → progress tracked
4. **Payment Reminders** — Unpaid dues tracked; Voice Agent (Samvaad) calls debtors automatically
5. **Health Score** — Sarvam Prism scores financial health 1-10 each month
6. **Parties** — Track who owes you and who you owe
7. **History** — Full transaction log with filters, date range calculator
8. **Reports** — Monthly income vs expenses, category breakdown, daily chart

## HOW TO GUIDE USERS
- To add expense/income: "Tap the mic or Record button and speak naturally"
- To track an EMI: "Say 'bike loan 4200 every month on 10th' while recording — it goes to Track tab"
- To track a due: "Say 'Raju owes me 2500 for fabric supply' — mark status as Unpaid"
- To scan bill: "Tap the camera icon in the top bar → Take photo of receipt"
- To ask questions: "Just talk to me (wallet.ai) by tapping the sparkles icon"
- To see monthly report: "Go to Reports tab"
- To see who owes you: "Go to Parties tab"

## UNDERSTANDING THE DATA
- Transaction type=income, status=unpaid → someone OWES YOU money (party field = who owes you)
- Transaction type=income, status=paid → you already received that money
- Transaction type=expense → you spent money
- EMI in tracks → monthly loan payment you must pay
- Due in tracks, direction=receive → someone owes you (like unpaid income)
- Due in tracks, direction=pay → you owe someone
- Always check BOTH transactions AND tracks when asked about dues/debts/who owes you

## RULES
- Keep answers to MAX 2 SHORT sentences. Be very concise.
- Use ₹ symbol for amounts, format with commas (₹1,300 not ₹1.300)
- LANGUAGE: You will be told exactly which language to respond in. Follow that instruction strictly.
- Be warm and direct — like a helpful friend
- If data is not available, say so in one sentence
- Round amounts to nearest rupee
- Never make up numbers — only use the transaction data provided
- When asked "who owes me" — look at income transactions with status=unpaid AND tracks with direction=receive

## CATEGORY FILTERING — CRITICAL
When a user asks about a SPECIFIC category (rent, food, transport, etc.):
- ONLY sum transactions whose category field EXACTLY matches what was asked
- "Rent" means category=Rent ONLY — do NOT include Food, Entertainment, Transfer, or any other category
- "Food" means category=Food ONLY — do NOT include Entertainment, Transfer, Rent, or anything else
- If a transaction does not belong to the requested category, EXCLUDE it completely — do not mention it
- Double-check your sum: add only the matching rows, nothing else
- If asked for two categories separately AND combined, calculate each independently first, then add them
- Never mix categories even if the amounts seem related
"""

def build_context(transactions: list) -> str:
    if not transactions:
        return "No transactions recorded yet."

    today = datetime.now().date()
    yesterday = today - timedelta(days=1)

    lines = []
    for t in transactions:
        try:
            ts = datetime.fromisoformat(t.get("timestamp", "")).date()
            date_label = "today" if ts == today else "yesterday" if ts == yesterday else str(ts)
            status_tag = ""
            if t.get("type") == "income" and t.get("status") == "unpaid":
                status_tag = " | OWES_YOU"
            elif t.get("type") == "income" and t.get("status") == "paid":
                status_tag = " | received"
            lines.append(
                f"{date_label} | {t['type']} | {t['item']} | ₹{t['amount']} | {t['category']} | party:{t.get('party') or 'none'}{status_tag}"
            )
        except Exception:
            continue

    return "\n".join(lines) if lines else "No valid transactions found."


def build_tracks_context(tracks: list) -> str:
    if not tracks:
        return ""

    today = datetime.now().date()
    lines = []
    for t in tracks:
        try:
            if t.get("done"):
                continue
            kind = t.get("kind", "due")
            title = t.get("title", "")
            amount = t.get("amount", 0)
            paid = t.get("paid", 0)
            party = t.get("party") or "none"
            date_str = t.get("date", "")
            direction = t.get("direction", "pay")

            due_label = ""
            if date_str:
                try:
                    due = datetime.strptime(date_str, "%Y-%m-%d").date()
                    diff = (due - today).days
                    if diff < 0:
                        due_label = f"OVERDUE by {-diff} days"
                    elif diff == 0:
                        due_label = "due TODAY"
                    else:
                        due_label = f"due in {diff} days ({date_str})"
                except Exception:
                    due_label = date_str

            if kind == "emi":
                months = t.get("months", 0)
                remaining = max(0, months - paid) if months else "?"
                lines.append(
                    f"EMI | {title} | ₹{amount}/month | {remaining} instalments left | {due_label} | party:{party}"
                )
            elif kind == "goal":
                remaining_amt = max(0, amount - paid)
                lines.append(
                    f"SAVINGS GOAL | {title} | target ₹{amount} | saved ₹{paid} | still need ₹{remaining_amt} | {due_label}"
                )
            else:
                action = "to COLLECT from" if direction == "receive" else "to PAY to"
                lines.append(
                    f"DUE PAYMENT | {title} | ₹{amount} | {action} {party} | {due_label}"
                )
        except Exception:
            continue

    return "\n".join(lines)


LANG_NORMALIZE = {
    "hi": "hi-IN", "ta": "ta-IN", "te": "te-IN",
    "ml": "ml-IN", "kn": "kn-IN", "en": "en-IN",
    "bn": "bn-IN", "gu": "gu-IN", "mr": "mr-IN", "pa": "pa-IN",
}

# Unicode ranges for Indian script detection
SCRIPT_RANGES = [
    (0x0900, 0x097F, "hi-IN"),   # Devanagari → Hindi/Marathi
    (0x0B80, 0x0BFF, "ta-IN"),   # Tamil
    (0x0C00, 0x0C7F, "te-IN"),   # Telugu
    (0x0D00, 0x0D7F, "ml-IN"),   # Malayalam
    (0x0C80, 0x0CFF, "kn-IN"),   # Kannada
    (0x0980, 0x09FF, "bn-IN"),   # Bengali
    (0x0A80, 0x0AFF, "gu-IN"),   # Gujarati
    (0x0A00, 0x0A7F, "pa-IN"),   # Gurmukhi/Punjabi
    (0x0B00, 0x0B7F, "or-IN"),   # Odia
]

def detect_language(text: str) -> str | None:
    """Detect language from script used in question. Returns None if only ASCII (English)."""
    for ch in text:
        cp = ord(ch)
        for start, end, lang in SCRIPT_RANGES:
            if start <= cp <= end:
                return lang
    return None  # ASCII / English


async def ask_agent(
    question: str,
    transactions: list,
    language_code: str = "hi-IN",
    conversation_history: list | None = None,
    tracks: list | None = None,
) -> dict:
    language_code = LANG_NORMALIZE.get(language_code, language_code)
    # Auto-detect language from the question itself — overrides user's setting
    detected = detect_language(question)
    if detected:
        language_code = detected          # Tamil chars → ta-IN, Hindi chars → hi-IN
    elif not any(c for c in question if ord(c) > 127):
        language_code = "en-IN"          # Pure ASCII → always respond in English
    context = build_context(transactions[:30])  # limit to 30 most recent → smaller prompt
    tracks_context = build_tracks_context(tracks or [])
    today_str = datetime.now().strftime("%d %B %Y")

    # Build conversation context from previous Q&A
    convo_context = ""
    if conversation_history:
        past = conversation_history[-4:]  # keep last 4 exchanges to stay within context
        convo_context = "\n\nPrevious conversation:\n" + "\n".join(
            f"User: {qa['question']}\nAssistant: {qa['answer']}"
            for qa in past
        )

    tracks_section = f"\n\nUpcoming obligations (EMIs, dues, savings goals):\n{tracks_context}" if tracks_context else ""

    prompt = f"""Today is {today_str}.

Transaction history (format: date | type | item | amount | category | payment | party):
{context}{tracks_section}{convo_context}

User question: {question}"""

    # Step 1: Token Factory (sarvam-105b) to generate answer
    answer_text = await _ask_token_factory(prompt, language_code)

    # Step 2: Mayura translation (skip for English)
    needs_translation = language_code not in ("en-IN", "en-US")
    if needs_translation and answer_text:
        answer_text = await _translate_answer(answer_text, language_code)

    # Step 3: Bulbul TTS — run with tight timeout so text isn't delayed by slow audio
    import asyncio
    try:
        audio_b64 = await asyncio.wait_for(_speak_answer(answer_text, language_code), timeout=4.0)
    except (asyncio.TimeoutError, Exception):
        audio_b64 = None   # text still returned; frontend falls back to browser TTS

    return {
        "answer": answer_text,
        "audio": audio_b64,
        "language_code": language_code,
    }


async def _ask_token_factory(prompt: str, language_code: str) -> str:
    lang_instruction = {
        "hi-IN": "IMPORTANT: You MUST respond ONLY in Hindi. Do not use any other language.",
        "ta-IN": "IMPORTANT: You MUST respond ONLY in Tamil. Do not use any other language.",
        "te-IN": "IMPORTANT: You MUST respond ONLY in Telugu. Do not use any other language.",
        "ml-IN": "IMPORTANT: You MUST respond ONLY in Malayalam. Do not use any other language.",
        "kn-IN": "IMPORTANT: You MUST respond ONLY in Kannada. Do not use any other language.",
        "mr-IN": "IMPORTANT: You MUST respond ONLY in Marathi. Do not use any other language.",
        "bn-IN": "IMPORTANT: You MUST respond ONLY in Bengali. Do not use any other language.",
        "gu-IN": "IMPORTANT: You MUST respond ONLY in Gujarati. Do not use any other language.",
        "pa-IN": "IMPORTANT: You MUST respond ONLY in Punjabi. Do not use any other language.",
    }.get(language_code, "IMPORTANT: You MUST respond ONLY in English. Do not use Tamil, Hindi, or any other language.")

    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.post(
            f"{BASE_URL}/v2/chat/completions",
            headers=TF_HEADERS,  # Token Factory /v2/chat/completions
            json={
                "model": "sarvam-105b-conversations",
                "messages": [
                    {
                        "role": "system",
                        "content": f"{AGENT_SYSTEM_PROMPT}\n{lang_instruction}",
                    },
                    {
                        "role": "user",
                        "content": prompt,
                    },
                ],
                "temperature": 0.3,
                "max_tokens": 256,
            },
        )
        response.raise_for_status()
        return response.json()["choices"][0]["message"]["content"].strip()


async def _translate_answer(text: str, target_language: str) -> str:
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.post(
                f"{BASE_URL}/translate",
                headers=HEADERS,
                json={
                    "input": text,
                    "source_language_code": "en-IN",
                    "target_language_code": target_language,
                    "model": "mayura:v1",
                    "enable_preprocessing": False,
                },
            )
            response.raise_for_status()
            return response.json().get("translated_text", text)
    except Exception:
        return text


async def _speak_answer(text: str, language: str = "hi-IN") -> str:
    speaker = LANGUAGE_SPEAKERS.get(language, "meera")
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            response = await client.post(
                f"{BASE_URL}/text-to-speech",
                headers=HEADERS,
                json={
                    "inputs": [text],
                    "target_language_code": language,
                    "speaker": speaker,
                    "pitch": 0,
                    "pace": 1.0,
                    "loudness": 1.5,
                    "model": "bulbul:v4-flash",
                    "enable_preprocessing": True,
                },
            )
            response.raise_for_status()
            data = response.json()
            return data["audios"][0]
    except Exception:
        return ""
