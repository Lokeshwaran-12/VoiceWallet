import os
import httpx

SARVAM_API_KEY = os.getenv("SARVAM_API_KEY")
BASE_URL = "https://api.sarvam.ai"

HEADERS = {"api-subscription-key": SARVAM_API_KEY}

MIME_TYPES = {
    ".wav":  "audio/wav",
    ".mp3":  "audio/mpeg",
    ".webm": "audio/webm",
    ".ogg":  "audio/ogg",
    ".m4a":  "audio/mp4",
}


LANG_NORMALIZE = {
    "hi": "hi-IN", "ta": "ta-IN", "te": "te-IN",
    "ml": "ml-IN", "kn": "kn-IN", "en": "en-IN",
    "bn": "bn-IN", "gu": "gu-IN", "mr": "mr-IN", "pa": "pa-IN",
}


async def dictate_audio(audio_bytes: bytes, filename: str, language_code: str = "auto") -> dict:
    # Normalize short codes like "ta" → "ta-IN"; "unknown" → "auto" for Dictate
    language_code = LANG_NORMALIZE.get(language_code, language_code)
    if language_code in ("unknown", ""):
        language_code = "auto"
    ext = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ".webm"
    mime = MIME_TYPES.get(ext, "audio/webm")

    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.post(
            f"{BASE_URL}/v2/dictate",
            headers=HEADERS,
            files={"file": (filename, audio_bytes, mime)},
            data={
                "language_code": language_code,
            },
        )
        if not response.is_success:
            raise Exception(f"Dictate error {response.status_code}: {response.text}")

        data = response.json()
        return {
            "transcript": data.get("transcript", ""),
            "language_code": data.get("language_code", language_code),
        }
