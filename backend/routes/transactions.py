from fastapi import APIRouter, Query, HTTPException
from typing import Optional
from models import Transaction
from services import storage
import uuid
from datetime import datetime

router = APIRouter()


@router.post("/transactions")
async def create_transaction(transaction: Transaction):
    transaction.id = str(uuid.uuid4())
    transaction.timestamp = datetime.now().isoformat()
    saved = storage.save_transaction(transaction.dict())
    return saved


@router.get("/transactions")
async def get_transactions(
    type: Optional[str] = Query(None),
    date: Optional[str] = Query(None),
    party_id: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
):
    results = storage.get_transactions(
        type_filter=type,
        date_filter=date,
        party_id=party_id,
    )
    if search:
        q = search.lower()
        results = [
            t for t in results
            if q in t.get("item", "").lower()
            or q in t.get("category", "").lower()
            or q in t.get("original_text", "").lower()
            or q in (t.get("party") or "").lower()
        ]
    if status:
        results = [t for t in results if t.get("status") == status]
    return results


@router.patch("/transactions/{transaction_id}")
async def update_transaction(transaction_id: str, updates: dict):
    updated = storage.update_transaction(transaction_id, updates)
    if not updated:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return updated


@router.delete("/transactions/{transaction_id}")
async def delete_transaction(transaction_id: str):
    success = storage.delete_transaction(transaction_id)
    if not success:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return {"deleted": True}
