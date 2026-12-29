from fastapi import APIRouter
from models import ExtractRequest
from services.llm import extract_transactions, build_confirmation_text
from services.prism import classify_transactions, validate_transaction
import asyncio

router = APIRouter()


@router.post("/extract")
async def extract(req: ExtractRequest):
    """
    Smart extraction pipeline:
    1. Prism (category router) — fast pre-classification
    2. Gemini — extract items + amounts
    3. Prism (validator) — validate each item
    """

    # Step 1: Prism — Smart Category Router (runs in parallel with Gemini)
    prism_task = asyncio.create_task(classify_transactions(req.transcript))
    gemini_task = asyncio.create_task(extract_transactions(req.transcript))

    prism_result, items = await asyncio.gather(prism_task, gemini_task, return_exceptions=True)

    # Handle prism failure gracefully
    if isinstance(prism_result, Exception):
        prism_result = None

    # Step 2: Validate all items in PARALLEL (not one-by-one)
    async def safe_validate(item):
        try:
            return {**item, "validation": await validate_transaction(item)}
        except Exception:
            return {**item, "validation": None}

    raw_items = items if isinstance(items, list) else []
    validated_items = list(await asyncio.gather(*[safe_validate(i) for i in raw_items]))

    return {
        "items": validated_items,
        "language_code": req.language_code,
        "prism_classification": prism_result if not isinstance(prism_result, Exception) else None,
    }


@router.post("/confirm-text")
async def confirm_text(item: dict, language: str = "hi-IN"):
    text = await build_confirmation_text(item, language)
    return {"text": text}
