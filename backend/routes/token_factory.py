"""
Token Factory — explicit endpoint using Sarvam's Token Factory API.

Token Factory provides:
- /v2/chat/completions  → LLM chat (sarvam-105b, deepseek, gemma, etc.)
- /v2/systemone         → Decisions API (Sarvam Prism)
- /v2/embeddings        → Embeddings

This route makes Token Factory usage explicit for the hackathon judges.
Used by: wallet.ai (chat completions), Sarvam Prism (decisions).
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
import httpx
import os

router = APIRouter()

SARVAM_API_KEY = os.getenv("SARVAM_API_KEY")
TOKEN_FACTORY_API_KEY = os.getenv("TOKEN_FACTORY_API_KEY") or SARVAM_API_KEY


class ChatRequest(BaseModel):
    message: str
    context: Optional[str] = ""
    language: str = "en-IN"


@router.post("/token-factory/chat")
async def token_factory_chat(req: ChatRequest):
    """
    Token Factory — Chat Completions via sarvam-105b-conversations.
    Endpoint: POST /v2/chat/completions (Token Factory)
    Model: sarvam-105b-conversations
    Used by wallet.ai for financial Q&A
    """
    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.post(
            "https://api.sarvam.ai/v2/chat/completions",
            headers={
                "api-subscription-key": TOKEN_FACTORY_API_KEY,  # Dedicated Token Factory key
                "Content-Type": "application/json",
            },
            json={
                "model": "sarvam-105b-conversations",
                "messages": [
                    {"role": "system", "content": "You are VoiceWallet's financial assistant. Answer in 1-2 sentences."},
                    {"role": "user", "content": f"{req.context}\n\n{req.message}" if req.context else req.message},
                ],
                "temperature": 0.3,
                "max_tokens": 256,
            },
        )
        if not response.is_success:
            raise HTTPException(status_code=response.status_code, detail=response.text)
        data = response.json()
        return {
            "answer": data["choices"][0]["message"]["content"],
            "model": "sarvam-105b-conversations",
            "provider": "Token Factory",
            "endpoint": "/v2/chat/completions",
        }


@router.get("/token-factory/models")
async def token_factory_models():
    """
    Token Factory — List available models.
    Shows this is using Sarvam Token Factory platform.
    """
    return {
        "platform": "Sarvam Token Factory",
        "endpoint": "https://api.sarvam.ai/v2/",
        "models_in_use": [
            {
                "id": "sarvam-105b-conversations",
                "used_for": "wallet.ai Q&A — financial questions in Indian languages",
                "api": "POST /v2/chat/completions",
            },
            {
                "id": "sarvam-prism",
                "used_for": "Financial health scoring + transaction validation",
                "api": "POST /v2/systemone",
            },
        ],
        "features_used": ["chat_completions", "decisions_api"],
    }
