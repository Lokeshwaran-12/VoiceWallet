from fastapi import APIRouter
from fastapi.responses import Response
from models import SpeakRequest
from services.sarvam import text_to_speech

router = APIRouter()


@router.post("/speak")
async def speak(req: SpeakRequest):
    audio = await text_to_speech(req.text, req.language)
    return Response(content=audio, media_type="audio/mpeg")
