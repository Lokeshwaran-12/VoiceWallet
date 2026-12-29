"""
Samvaad (Voice Agents) integration for outbound debt reminder calls.

Setup required:
1. Go to https://indus.sarvam.ai/agents
2. Create a new agent with the VoiceWallet debt reminder prompt
3. Set language and voice (use cloned voice_id from Content Studio)
4. Get the agent_id and add to .env as SAMVAAD_AGENT_ID
5. Set webhook URL in agent settings to: {YOUR_BACKEND_URL}/api/reminder/samvaad-webhook
"""

import os
import httpx
from services.voice_clone import load_clone
from services.cowork import build_call_script

SARVAM_API_KEY = os.getenv("SARVAM_API_KEY")
SAMVAAD_AGENT_ID = os.getenv("SAMVAAD_AGENT_ID", "")
SAMVAAD_API_KEY = os.getenv("SAMVAAD_API_KEY", "")       # From Voice Agents → Deploy with code → Generate API key
SAMVAAD_ORG_ID = os.getenv("SAMVAAD_ORG_ID", "")         # From workspace URL
SAMVAAD_WORKSPACE_ID = os.getenv("SAMVAAD_WORKSPACE_ID", "")
SAMVAAD_CONNECTION_ID = os.getenv("SAMVAAD_CONNECTION_ID", "")   # Phone number connection
SAMVAAD_FROM_NUMBER = os.getenv("SAMVAAD_FROM_NUMBER", "")       # Agent phone number

# Correct Samvaad outbound API endpoint
SAMVAAD_BASE_URL = "https://apps.sarvam.ai"

LANG_NORMALIZE = {
    "hi": "hi-IN", "ta": "ta-IN", "te": "te-IN",
    "ml": "ml-IN", "kn": "kn-IN", "en": "en-IN",
    "mr": "mr-IN", "bn": "bn-IN", "gu": "gu-IN", "pa": "pa-IN",
}

# Samvaad agent system prompt template for debt reminders
AGENT_SYSTEM_PROMPT = """You are a polite payment reminder assistant for {shop_name}.
Call the customer and remind them about their pending payment.

Pending: ₹{amount} for {items_summary}

Instructions:
1. Greet them and identify yourself as calling from {shop_name}
2. Mention the pending amount and what it's for
3. Ask when they can make the payment
4. If they say "paid already" - note as PAID
5. If they give a date - note as PROMISE_DATE: [date]
6. If they don't answer - note as NO_ANSWER
7. If they dispute - note as DISPUTE
8. Keep the call under 2 minutes
9. Be polite and professional at all times
10. Speak in {language}"""


async def trigger_outbound_call(
    phone_number: str,
    party_name: str,
    total_amount: float,
    items_summary: str,
    language: str = "en-IN",
    transaction_ids: list = None,
) -> dict:
    """
    Trigger an outbound call via Samvaad Voice Agents.

    Returns: { call_id, status, message }
    """
    if not SAMVAAD_AGENT_ID:
        raise Exception("SAMVAAD_AGENT_ID not configured. Add to .env")
    if not SAMVAAD_API_KEY:
        raise Exception("SAMVAAD_API_KEY not configured. Generate from Voice Agents → Deploy with code")
    if not SAMVAAD_ORG_ID or not SAMVAAD_WORKSPACE_ID:
        raise Exception("SAMVAAD_ORG_ID and SAMVAAD_WORKSPACE_ID required. Check workspace URL")
    if not SAMVAAD_CONNECTION_ID:
        raise Exception("SAMVAAD_CONNECTION_ID required. Set up a phone connection in Voice Agents")

    language = LANG_NORMALIZE.get(language, language)
    clone = load_clone()

    endpoint = f"{SAMVAAD_BASE_URL}/api/outbounds/v1/orgs/{SAMVAAD_ORG_ID}/workspaces/{SAMVAAD_WORKSPACE_ID}/outbounds"

    payload = {
        "app_config": {
            "app_id": SAMVAAD_AGENT_ID,
            "app_type": "agent",
            "connection_config": {
                "connection_id": SAMVAAD_CONNECTION_ID,
                "agent_phone_number": SAMVAAD_FROM_NUMBER,
            },
            "agent_variables": {
                "party_name": party_name,
                "amount": str(int(total_amount)),
                "items_summary": items_summary,
                "language": language,
                "transaction_ids": ",".join(transaction_ids or []),
                # Pass voice_id if clone exists (Content Studio)
                **({"voice_id": clone["voice_id"]} if clone else {}),
            },
        },
        "user_config": {
            "user_phone_number": phone_number,
        },
        "webhook_config": {
            "url": f"{os.getenv('BACKEND_URL', 'https://coterminous-prebarbarous-zora.ngrok-free.dev')}/api/reminder/samvaad-webhook",
            "metadata": {
                "party_name": party_name,
                "transaction_ids": ",".join(transaction_ids or []),
            },
        },
    }

    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.post(
            endpoint,
            headers={"X-API-Key": SAMVAAD_API_KEY, "Content-Type": "application/json"},
            json=payload,
        )

        if not response.is_success:
            raise Exception(
                f"Samvaad call failed {response.status_code}: {response.text}"
            )

        data = response.json()
        return {
            "call_id": data.get("call_id") or data.get("id"),
            "status": "initiated",
            "phone": phone_number,
            "party_name": party_name,
            "message": f"Call initiated to {party_name} at {phone_number}",
        }


async def get_call_status(call_id: str) -> dict:
    """Check the status of an ongoing or completed call."""
    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.get(
            f"{BASE_URL}/v1/calls/{call_id}",
            headers=HEADERS,
        )
        if not response.is_success:
            raise Exception(f"Failed to get call status: {response.text}")
        return response.json()


def parse_call_outcome(transcript: str) -> dict:
    """
    Parse the call transcript to extract the outcome.
    Returns: { call_status, promise_date, response_summary }
    """
    transcript_lower = transcript.lower()

    # Check for PAID indicators
    paid_keywords = ["paid", "already paid", "done payment", "sent money",
                     "transferred", "gpay", "upi done", "already paid"]
    if any(kw in transcript_lower for kw in paid_keywords):
        return {"call_status": "paid", "promise_date": None,
                "response_summary": "Customer confirmed payment"}

    # Check for PROMISE_DATE indicators
    import re
    date_patterns = [
        r"(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})",      # dd/mm/yyyy
        r"(tomorrow|kal|naal|naale)",                    # tomorrow
        r"(monday|tuesday|wednesday|thursday|friday|saturday|sunday)",  # day name
        r"(this week|next week|is hafte|agli hafte)",
    ]

    promise_date = None
    for pattern in date_patterns:
        if re.search(pattern, transcript_lower):
            # Extract approximate promise date
            from datetime import datetime, timedelta
            if "tomorrow" in transcript_lower or "kal" in transcript_lower:
                promise_date = (datetime.now() + timedelta(days=1)).date().isoformat()
            elif "this week" in transcript_lower:
                promise_date = (datetime.now() + timedelta(days=3)).date().isoformat()
            elif "next week" in transcript_lower:
                promise_date = (datetime.now() + timedelta(days=7)).date().isoformat()
            break

    if promise_date:
        return {"call_status": "promise_date", "promise_date": promise_date,
                "response_summary": f"Promised payment by {promise_date}"}

    # Check for DISPUTE
    dispute_keywords = ["already paid", "dispute", "wrong", "not my due",
                        "nahi liya", "galat", "paid long ago"]
    if any(kw in transcript_lower for kw in dispute_keywords):
        return {"call_status": "dispute", "promise_date": None,
                "response_summary": "Customer disputes the payment"}

    # Check for NO_ANSWER
    no_answer_keywords = ["no answer", "not reachable", "busy", "switched off",
                          "voicemail", "not connected"]
    if any(kw in transcript_lower for kw in no_answer_keywords):
        return {"call_status": "no_answer", "promise_date": None,
                "response_summary": "Call not answered"}

    # Default: treat as no_answer if unclear
    return {"call_status": "no_answer", "promise_date": None,
            "response_summary": "Outcome unclear from transcript"}


def get_agent_setup_prompt(shop_name: str = "VoiceWallet Shop", language: str = "en-IN") -> str:
    """
    Returns the system prompt to configure in Samvaad dashboard.
    """
    return AGENT_SYSTEM_PROMPT.format(
        shop_name=shop_name,
        amount="{amount}",
        items_summary="{items_summary}",
        language=language,
    )
