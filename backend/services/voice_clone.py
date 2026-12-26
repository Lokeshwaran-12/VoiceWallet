import os
import json
import httpx

SARVAM_API_KEY = os.getenv("SARVAM_API_KEY")
BASE_URL = "https://api.sarvam.ai"
HEADERS = {"api-subscription-key": SARVAM_API_KEY}

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "data")
CLONE_FILE = os.path.join(DATA_DIR, "voice_clone.json")

MIME_TYPES = {
    ".wav": "audio/wav",
    ".mp3": "audio/mpeg",
    ".webm": "audio/webm",
    ".m4a": "audio/mp4",
    ".ogg": "audio/ogg",
}

LANG_NORMALIZE = {
    "hi": "hi-IN", "ta": "ta-IN", "te": "te-IN",
    "ml": "ml-IN", "kn": "kn-IN", "en": "en-IN",
    "mr": "mr-IN", "bn": "bn-IN", "gu": "gu-IN", "pa": "pa-IN",
}


def _ensure_data_dir():
    os.makedirs(DATA_DIR, exist_ok=True)


def load_clone() -> dict | None:
    """Load saved voice clone data from storage."""
    try:
        with open(CLONE_FILE) as f:
            return json.load(f)
    except Exception:
        return None


def save_clone(data: dict):
    """Save voice clone data to storage."""
    _ensure_data_dir()
    with open(CLONE_FILE, "w") as f:
        json.dump(data, f, indent=2)


def delete_clone():
    """Delete the stored voice clone."""
    try:
        os.remove(CLONE_FILE)
        return True
    except Exception:
        return False


async def create_voice_clone(
    audio_bytes: bytes,
    filename: str,
    owner_name: str,
    language: str = "en-IN",
) -> dict:
    """
    Create a voice clone via Content Studio API.
    Returns: { voice_id, name, language, created_at, reference_text }
    """
    language = LANG_NORMALIZE.get(language, language)
    ext = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ".webm"
    mime = MIME_TYPES.get(ext, "audio/webm")

    async with httpx.AsyncClient(timeout=60) as client:
        response = await client.post(
            f"{BASE_URL}/voices/create",
            headers=HEADERS,
            files={"file": (filename, audio_bytes, mime)},
            data={
                "name": f"voicewallet-{owner_name.lower().replace(' ', '-')}",
                "language": language,
            },
        )
        if not response.is_success:
            raise Exception(
                f"Voice clone creation failed {response.status_code}: {response.text}"
            )

        result = response.json()
        voice_id = result.get("data", {}).get("voice_id") or result.get("voice_id")
        if not voice_id:
            raise Exception(f"No voice_id in response: {result}")

        from datetime import datetime
        clone_data = {
            "voice_id": voice_id,
            "owner_name": owner_name,
            "language": language,
            "created_at": datetime.now().isoformat(),
            "reference_text": result.get("data", {}).get("reference_text", ""),
            "filename": filename,
        }
        save_clone(clone_data)
        return clone_data


async def generate_speech_with_clone(
    text: str,
    voice_id: str,
    language: str = "en-IN",
) -> str:
    """
    Generate speech using cloned voice via Bulbul.
    Returns: base64 encoded audio string.
    """
    language = LANG_NORMALIZE.get(language, language)

    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.post(
            f"{BASE_URL}/text-to-speech",
            headers={**HEADERS, "Content-Type": "application/json"},
            json={
                "inputs": [text],
                "target_language_code": language,
                "speaker": voice_id,
                "pitch": 0,
                "pace": 0.9,
                "loudness": 1.5,
                "model": "bulbul:v4-flash",
                "enable_preprocessing": True,
            },
        )
        if not response.is_success:
            raise Exception(
                f"TTS with clone failed {response.status_code}: {response.text}"
            )
        data = response.json()
        return data["audios"][0]  # base64 string
