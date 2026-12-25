from fastapi import APIRouter, UploadFile, File, HTTPException
from services.document_ai import parse_receipt
from services.llm import extract_transactions
import traceback

router = APIRouter()

RECEIPT_PROMPT_PREFIX = """This is text extracted from a receipt or bill.
Extract all expense items from it.
"""

# iOS may send HEIC as image/heic or image/heif — rename to jpg for Document AI
HEIC_TYPES = {"image/heic", "image/heif", "image/heic-sequence", "image/heif-sequence"}


@router.post("/scan-receipt")
async def scan_receipt(file: UploadFile = File(...)):
    """
    Receipt scanner pipeline:
    Image → Document AI (parse) → Gemini (extract items) → structured transactions
    """
    filename = file.filename.lower()
    content_type = (file.content_type or "").lower()

    # Treat HEIC/HEIF as JPEG (iOS converts before serving in modern browsers,
    # but handle edge cases where it still comes through as HEIC)
    if filename.endswith((".heic", ".heif")) or content_type in HEIC_TYPES:
        filename = filename.rsplit(".", 1)[0] + ".jpg"

    allowed = (".jpg", ".jpeg", ".png", ".pdf", ".webp")
    if not any(filename.endswith(ext) for ext in allowed):
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported format '{file.filename}'. Use JPG, PNG, WebP or PDF."
        )

    try:
        image_bytes = await file.read()
        if len(image_bytes) == 0:
            raise HTTPException(status_code=400, detail="Empty file received.")

        receipt_text = await parse_receipt(image_bytes, filename)

        if not receipt_text.strip():
            raise HTTPException(status_code=422, detail="Could not read text from this image. Try a clearer photo.")

        transcript = f"{RECEIPT_PROMPT_PREFIX}\n{receipt_text}"
        items = await extract_transactions(transcript)

        return {
            "items": items,
            "raw_text": receipt_text[:500],
        }

    except HTTPException:
        raise
    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Scan failed: {str(e)}")
