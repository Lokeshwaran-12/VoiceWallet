from fastapi import APIRouter
from models import TranslateRequest
from services.sarvam import translate_text

router = APIRouter()


@router.post("/translate")
async def translate(req: TranslateRequest):
    result = await translate_text(req.text, req.source_language, req.target_language)
    return {"translated": result}
