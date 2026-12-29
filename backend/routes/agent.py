from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from pydantic import BaseModel
from typing import Optional
from services.agent import ask_agent, _speak_answer
from services.dictate import dictate_audio
import json
import traceback

router = APIRouter()


class AskRequest(BaseModel):
    question: str
    transactions: list
    language_code: str = "hi-IN"
    conversation_history: Optional[list] = None
    tracks: Optional[list] = None


@router.post("/agent/ask")
async def ask(req: AskRequest):
    """Ask a question about transactions — text input with optional conversation history"""
    try:
        result = await ask_agent(
            req.question,
            req.transactions,
            req.language_code,
            req.conversation_history,
            req.tracks,
        )
        return result
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/agent/ask-voice")
async def ask_voice(
    file: UploadFile = File(...),
    transactions: str = Form(...),
    language_code: str = Form("unknown"),
    conversation_history: str = Form("[]"),
    tracks: str = Form("[]"),
):
    """Ask a question by voice — Dictate → 105B → Mayura → Bulbul"""
    try:
        audio_bytes = await file.read()

        dictate_result = await dictate_audio(audio_bytes, file.filename, language_code)
        question = dictate_result["transcript"]
        detected_lang = dictate_result["language_code"]

        if not question.strip():
            raise HTTPException(status_code=400, detail="No speech detected. Speak clearly and try again.")

        txns = json.loads(transactions)
        history = json.loads(conversation_history)
        track_items = json.loads(tracks)
        result = await ask_agent(question, txns, detected_lang, history, track_items)
        result["question"] = question
        result["detected_language"] = detected_lang
        return result

    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


class SpeakRequest(BaseModel):
    text: str
    language_code: str = "en-IN"


@router.post("/agent/speak")
async def speak(req: SpeakRequest):
    """Generate Bulbul audio for already-answered text. Called after text is shown."""
    try:
        audio = await _speak_answer(req.text, req.language_code)
        return {"audio": audio}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
