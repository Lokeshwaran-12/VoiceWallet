from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from pydantic import BaseModel
from typing import Optional
from services.agent import ask_agent
from services.sarvam import transcribe_audio
from services.dictate import dictate_audio
import json
import traceback

router = APIRouter()


class AskRequest(BaseModel):
    question: str
    transactions: list
    language_code: str = "hi-IN"


@router.post("/agent/ask")
async def ask(req: AskRequest):
    """Ask a question about transactions — text input"""
    try:
        result = await ask_agent(req.question, req.transactions, req.language_code)
        return result
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/agent/ask-voice")
async def ask_voice(
    file: UploadFile = File(...),
    transactions: str = Form(...),
    language_code: str = Form("unknown"),
):
    """Ask a question by voice — audio input pipeline:
    Dictate (STT) → Sarvam 105B (understand) → Mayura (translate) → Bulbul (TTS)
    """
    try:
        audio_bytes = await file.read()

        # Step 1: Dictate — polished STT
        dictate_result = await dictate_audio(audio_bytes, file.filename, language_code)
        question = dictate_result["transcript"]
        detected_lang = dictate_result["language_code"]

        if not question.strip():
            raise HTTPException(status_code=400, detail="No speech detected")

        # Step 2-4: Token Factory (105B) → Mayura → Bulbul
        txns = json.loads(transactions)
        result = await ask_agent(question, txns, detected_lang)
        result["question"] = question
        result["detected_language"] = detected_lang
        return result

    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))
