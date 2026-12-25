from fastapi import APIRouter, UploadFile, File, HTTPException
from services.document_ai import parse_receipt
from services.llm import extract_transactions
import traceback

router = APIRouter()

RECEIPT_PROMPT_PREFIX = """This is text extracted from a receipt or bill.
Extract all expense items from it.
"""


@router.post("/scan-receipt")
async def scan_receipt(file: UploadFile = File(...)):
    """
    Receipt scanner pipeline:
    Image → Document AI (parse) → Gemini (extract items) → structured transactions
    """
    allowed = (".jpg", ".jpeg", ".png", ".pdf", ".webp", ".heic")
    if not any(file.filename.lower().endswith(ext) for ext in allowed):
        raise HTTPException(status_code=400, detail="Unsupported file format. Use JPG, PNG or PDF.")

    try:
        image_bytes = await file.read()

        # Step 1: Document AI — extract text from receipt image
        receipt_text = await parse_receipt(image_bytes, file.filename)

        if not receipt_text.strip():
            raise HTTPException(status_code=422, detail="Could not extract text from image.")

        # Step 2: Gemini — extract structured transaction items from receipt text
        transcript = f"{RECEIPT_PROMPT_PREFIX}\n{receipt_text}"
        items = await extract_transactions(transcript)

        return {
            "items": items,
            "raw_text": receipt_text[:500],  # preview of extracted text
        }

    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))
