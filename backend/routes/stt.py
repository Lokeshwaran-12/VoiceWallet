from fastapi import APIRouter, UploadFile, File, HTTPException
from services.sarvam import transcribe_audio
import traceback

router = APIRouter()

ALLOWED_FORMATS = (".wav", ".mp3", ".webm", ".ogg", ".m4a")


@router.post("/transcribe")
async def transcribe(file: UploadFile = File(...)):
    if not any(file.filename.endswith(fmt) for fmt in ALLOWED_FORMATS):
        raise HTTPException(status_code=400, detail=f"Unsupported format: {file.filename}")
    try:
        audio_bytes = await file.read()
        result = await transcribe_audio(audio_bytes, file.filename)
        return result
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))
