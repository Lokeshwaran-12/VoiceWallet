from fastapi import APIRouter
from models import ExtractRequest
from services.llm import extract_transactions, build_confirmation_text

router = APIRouter()


@router.post("/extract")
async def extract(req: ExtractRequest):
    items = await extract_transactions(req.transcript)
    return {"items": items, "language_code": req.language_code}


@router.post("/confirm-text")
async def confirm_text(item: dict, language: str = "hi-IN"):
    text = await build_confirmation_text(item, language)
    return {"text": text}
