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

AGENT_SYSTEM_PROMPT = """You are VoiceWallet's friendly financial assistant for Indian users.
You have access to the user's complete transaction history below.
Answer questions about their income, expenses, and spending patterns.

Rules:
- Keep answers SHORT (2-3 sentences max)
- Use ₹ symbol for amounts
- Respond in the SAME language as the question (Tamil/Hindi/Telugu/Malayalam/Kannada/English)
- Be conversational and helpful
- If data is not available, say so clearly
- Round amounts to nearest rupee
"""

def build_context(transactions: list) -> str:
    if not transactions:
        return "No transactions recorded yet."

    today = datetime.now().date()
    yesterday = today - timedelta(days=1)
    week_ago = today - timedelta(days=7)
    month_start = today.replace(day=1)

    lines = []
    for t in transactions:
        try:
            ts = datetime.fromisoformat(t.get("timestamp", "")).date()
            date_label = "today" if ts == today else "yesterday" if ts == yesterday else str(ts)
            lines.append(
                f"{date_label} | {t['type']} | {t['item']} | ₹{t['amount']} | {t['category']} | {t.get('payment_method','Cash')} | party:{t.get('party') or 'none'}"
            )
        except Exception:
            continue

    return "\n".join(lines) if lines else "No valid transactions found."


LANG_NORMALIZE = {
    "hi": "hi-IN", "ta": "ta-IN", "te": "te-IN",
    "ml": "ml-IN", "kn": "kn-IN", "en": "en-IN",
    "bn": "bn-IN", "gu": "gu-IN", "mr": "mr-IN", "pa": "pa-IN",
}

async def ask_agent(
    question: str,
    transactions: list,
    language_code: str = "hi-IN",
    conversation_history: list | None = None,
) -> dict:
    language_code = LANG_NORMALIZE.get(language_code, language_code)
    context = build_context(transactions)
    today_str = datetime.now().strftime("%d %B %Y")

    # Build conversation context from previous Q&A
    convo_context = ""
    if conversation_history:
        past = conversation_history[-4:]  # keep last 4 exchanges to stay within context
        convo_context = "\n\nPrevious conversation:\n" + "\n".join(
            f"User: {qa['question']}\nAssistant: {qa['answer']}"
            for qa in past
        )

    prompt = f"""Today is {today_str}.

Transaction history (format: date | type | item | amount | category | payment | party):
{context}{convo_context}

User question: {question}"""

    # Step 1: Token Factory (sarvam-105b) to generate answer
    answer_text = await _ask_token_factory(prompt, language_code)

    # Step 2: Mayura to translate if language is not English
    if language_code not in ("en-IN", "en-US") and answer_text:
        answer_text = await _translate_answer(answer_text, language_code)

    # Step 3: Bulbul TTS to convert answer to speech
    audio_b64 = await _speak_answer(answer_text, language_code)

    return {
        "answer": answer_text,
        "audio": audio_b64,
        "language_code": language_code,
    }


async def _ask_token_factory(prompt: str, language_code: str) -> str:
    lang_instruction = {
        "hi-IN": "Respond in Hindi.",
        "ta-IN": "Respond in Tamil.",
        "te-IN": "Respond in Telugu.",
        "ml-IN": "Respond in Malayalam.",
        "kn-IN": "Respond in Kannada.",
    }.get(language_code, "Respond in English.")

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
