import os
import base64
import httpx

SARVAM_API_KEY = os.getenv("SARVAM_API_KEY")
BASE_URL = "https://api.sarvam.ai"

HEADERS = {"api-subscription-key": SARVAM_API_KEY}

LANGUAGE_SPEAKERS = {
    "hi-IN": "sanchita_hi_assistant",    # Hindi — assistant voice, warm & clear
    "ta-IN": "vijay_ta_narration",        # Tamil — clear, warm male narration
    "te-IN": "kavitha_te_conversation",  # Telugu — natural conversation
    "ml-IN": "anagha_ml_companion",      # Malayalam — companion, warm
    "kn-IN": "spoorthi_kn_customer",     # Kannada — customer service, clear
    "en-IN": "aparna_en_companion",      # English — companion, natural
    "mr-IN": "rupali_mr_stories",        # Marathi — narrative, clear
    "bn-IN": "arnab_bn_conversation",    # Bengali — conversational
    "gu-IN": "bhavik_gu_conversation",   # Gujarati — conversational
    "pa-IN": "anand_pa_conversation",    # Punjabi — conversational
    "or-IN": "debasish_or_narration",    # Odia — narration
}

MIME_TYPES = {
    ".wav":  "audio/wav",
    ".mp3":  "audio/mpeg",
    ".webm": "audio/webm",
    ".ogg":  "audio/ogg",
    ".m4a":  "audio/mp4",
    ".mp4":  "audio/mp4",
}


async def transcribe_audio(audio_bytes: bytes, filename: str) -> dict:
    ext = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ".webm"
    mime = MIME_TYPES.get(ext, "audio/webm")

    async with httpx.AsyncClient(timeout=120) as client:  # 2min for long recordings
        response = await client.post(
            f"{BASE_URL}/speech-to-text",
            headers=HEADERS,
            files={"file": (filename, audio_bytes, mime)},
            data={
                "language_code": "unknown",
                "model": "saaras:v4",
            },
        )
        if not response.is_success:
            raise Exception(f"Sarvam STT error {response.status_code}: {response.text}")
        data = response.json()
        return {
            "transcript": data.get("transcript", ""),
            "language_code": data.get("language_code", "hi-IN"),
        }


async def text_to_speech(text: str, language: str = "hi-IN") -> bytes:
    speaker = LANGUAGE_SPEAKERS.get(language, "meera")
    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.post(
            f"{BASE_URL}/text-to-speech",
            headers={**HEADERS, "Content-Type": "application/json"},
            json={
                "inputs": [text],
                "target_language_code": language,
                "speaker": speaker,
                "pitch": 0,
                "pace": 0.9,
                "loudness": 1.5,
                "model": "bulbul:v4-flash",
                "enable_preprocessing": True,
            },
        )
        if not response.is_success:
            raise Exception(f"Sarvam TTS error {response.status_code}: {response.text}")
        data = response.json()
        return base64.b64decode(data["audios"][0])


async def translate_text(text: str, source: str = "unknown", target: str = "en-IN") -> str:
    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.post(
            f"{BASE_URL}/translate",
            headers={**HEADERS, "Content-Type": "application/json"},
            json={
                "input": text,
                "source_language_code": source,
                "target_language_code": target,
                "model": "mayura:v1",
                "enable_preprocessing": False,
            },
        )
        if not response.is_success:
            raise Exception(f"Sarvam Translate error {response.status_code}: {response.text}")
        return response.json().get("translated_text", "")
