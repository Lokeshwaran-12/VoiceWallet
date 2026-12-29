"""Voice clone service — Supabase PostgreSQL backed."""
import os
import httpx
from db import fetchone, execute

SARVAM_API_KEY = os.getenv("SARVAM_API_KEY")
BASE_URL = "https://api.sarvam.ai"
HEADERS = {"api-subscription-key": SARVAM_API_KEY}

MIME_TYPES = {".wav":"audio/wav",".mp3":"audio/mpeg",".webm":"audio/webm",".m4a":"audio/mp4",".ogg":"audio/ogg"}
LANG_NORMALIZE = {"hi":"hi-IN","ta":"ta-IN","te":"te-IN","ml":"ml-IN","kn":"kn-IN","en":"en-IN","mr":"mr-IN","bn":"bn-IN","gu":"gu-IN","pa":"pa-IN"}
LANG_FALLBACK_SPEAKERS = {"ta-IN":"vijay_ta_narration","hi-IN":"sanchita_hi_assistant","te-IN":"kavitha_te_narration",
    "ml-IN":"anagha_ml_companion","kn-IN":"spoorthi_kn_customer","mr-IN":"neha_mr_narration",
    "bn-IN":"arnab_bn_conversation","gu-IN":"bhavik_gu_conversation","pa-IN":"anand_pa_conversation","en-IN":"aparna_en_companion"}

def load_clone(user_name="default"):
    row = fetchone("SELECT * FROM voice_clone WHERE user_name=%s",(user_name,))
    if not row: return None
    return {"voice_id":row["voice_id"],"owner_name":row["owner_name"],"language":row["language"],
            "created_at":str(row["created_at"]),"reference_text":row.get("reference_text",""),"filename":row.get("filename","")}

def save_clone(data, user_name="default"):
    execute("""INSERT INTO voice_clone (user_name,voice_id,owner_name,language,reference_text,filename)
               VALUES (%s,%s,%s,%s,%s,%s) ON CONFLICT (user_name) DO UPDATE SET
               voice_id=EXCLUDED.voice_id,owner_name=EXCLUDED.owner_name,language=EXCLUDED.language,
               reference_text=EXCLUDED.reference_text,filename=EXCLUDED.filename,created_at=NOW()""",
            (user_name,data["voice_id"],data["owner_name"],data["language"],data.get("reference_text",""),data.get("filename","")))

def delete_clone(user_name="default"):
    execute("DELETE FROM voice_clone WHERE user_name=%s",(user_name,))
    return True

async def create_voice_clone(audio_bytes, filename, owner_name, language="en-IN", user_name="default"):
    language = LANG_NORMALIZE.get(language, language)
    ext = "."+filename.rsplit(".",1)[-1].lower() if "." in filename else ".webm"
    mime = MIME_TYPES.get(ext,"audio/webm")
    async with httpx.AsyncClient(timeout=60) as client:
        response = await client.post(f"{BASE_URL}/voices/create", headers=HEADERS,
            files={"file":(filename,audio_bytes,mime)},
            data={"name":f"voicewallet-{owner_name.lower().replace(' ','-')}","language":language})
        if not response.is_success:
            raise Exception(f"Voice clone creation failed {response.status_code}: {response.text}")
        result = response.json()
        voice_id = result.get("data",{}).get("voice_id") or result.get("voice_id")
        if not voice_id:
            raise Exception(f"No voice_id in response: {result}")
        from datetime import datetime
        clone_data = {"voice_id":voice_id,"owner_name":owner_name,"language":language,
                      "created_at":datetime.now().isoformat(),"reference_text":result.get("data",{}).get("reference_text",""),"filename":filename}
        save_clone(clone_data, user_name)
        return clone_data

async def generate_speech_with_clone(text, voice_id, language="en-IN"):
    language = LANG_NORMALIZE.get(language, language)
    fallback = LANG_FALLBACK_SPEAKERS.get(language,"ishita_en_customer")
    async with httpx.AsyncClient(timeout=30) as client:
        for speaker in [voice_id, fallback]:
            response = await client.post(f"{BASE_URL}/text-to-speech",
                headers={**HEADERS,"Content-Type":"application/json"},
                json={"inputs":[text],"target_language_code":language,"speaker":speaker,
                      "pitch":0,"pace":0.9,"loudness":1.5,"model":"bulbul:v4-flash","enable_preprocessing":True})
            if response.is_success:
                return response.json()["audios"][0]
            if speaker == voice_id: continue
        raise Exception(f"TTS failed: {response.text}")
