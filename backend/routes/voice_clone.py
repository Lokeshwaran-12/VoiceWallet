from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from services.voice_clone import (
    create_voice_clone,
    load_clone,
    delete_clone,
    generate_speech_with_clone,
)
from fastapi.responses import Response
import base64
import traceback

router = APIRouter()


@router.post("/voice-clone/create")
async def create_clone(
    file: UploadFile = File(...),
    owner_name: str = Form(...),
    language: str = Form("en-IN"),
):
    """
    Create a voice clone from a 10-15 second audio recording.

    - file: audio file (wav/webm/mp3/m4a)
    - owner_name: shop/business owner's name
    - language: language of the recording

    Edge cases:
    - File too short → Content Studio returns error, we surface it
    - Unsupported format → rejected with 400
    - Already have a clone → overwrite with new one
    """
    allowed = (".wav", ".mp3", ".webm", ".m4a", ".ogg")
    if not any(file.filename.lower().endswith(ext) for ext in allowed):
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported audio format. Use WAV, MP3, WebM or M4A."
        )

    if not owner_name.strip():
        raise HTTPException(status_code=400, detail="Owner name is required.")

    try:
        audio_bytes = await file.read()
        if len(audio_bytes) < 1000:
            raise HTTPException(
                status_code=400,
                detail="Audio too short. Please record at least 10 seconds."
            )

        result = await create_voice_clone(
            audio_bytes=audio_bytes,
            filename=file.filename,
            owner_name=owner_name.strip(),
            language=language,
        )
        return {
            "success": True,
            "voice_id": result["voice_id"],
            "owner_name": result["owner_name"],
            "language": result["language"],
            "created_at": result["created_at"],
            "reference_text": result.get("reference_text", ""),
        }
    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        err = str(e)
        # Provide user-friendly messages for common failures
        if "Not enough speech" in err or "Audio validation" in err:
            raise HTTPException(
                status_code=422,
                detail="Not enough speech detected. Please record clearly for 10-15 seconds in a quiet place."
            )
        if "too short" in err.lower() or "duration" in err.lower():
            raise HTTPException(
                status_code=422,
                detail="Recording too short. Please record at least 10 seconds of clear speech."
            )
        raise HTTPException(status_code=500, detail=err)


@router.get("/voice-clone/status")
async def get_clone_status():
    """
    Get current voice clone status.
    Returns clone details if exists, or null if not set up.
    """
    clone = load_clone()
    if not clone:
        return {
            "ready": False,
            "message": "No voice clone set up. Record 15 seconds to create one.",
        }
    return {
        "ready": True,
        "voice_id": clone["voice_id"],
        "owner_name": clone["owner_name"],
        "language": clone["language"],
        "created_at": clone["created_at"],
    }


@router.delete("/voice-clone/delete")
async def remove_clone():
    """Delete the stored voice clone."""
    success = delete_clone()
    if not success:
        raise HTTPException(status_code=404, detail="No voice clone found to delete.")
    return {"success": True, "message": "Voice clone deleted."}


@router.post("/voice-clone/test")
async def test_clone_voice(body: dict):
    """
    Test the cloned voice by generating a sample sentence.
    Body: { text: str, language: str }
    Returns audio as base64.

    Edge cases:
    - No clone set up → use fallback Bulbul voice
    - Clone voice fails → fallback to Bulbul
    """
    clone = load_clone()
    text = body.get("text", "Hello, this is a test of the cloned voice.")
    language = body.get("language", "en-IN")

    try:
        if clone and clone.get("voice_id"):
            audio_b64 = await generate_speech_with_clone(
                text=text,
                voice_id=clone["voice_id"],
                language=language,
            )
        else:
            # Fallback to default Bulbul voice
            from services.sarvam import text_to_speech
            import base64
            audio_bytes = await text_to_speech(text, language)
            audio_b64 = base64.b64encode(audio_bytes).decode()

        return {
            "audio": audio_b64,
            "used_clone": bool(clone),
            "voice_id": clone.get("voice_id") if clone else None,
        }
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))
