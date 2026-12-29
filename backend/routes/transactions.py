from fastapi import APIRouter, Query, Header, HTTPException
from typing import Optional
from models import Transaction
from services import storage
import uuid
from datetime import datetime

router = APIRouter()

def _user(x_user: Optional[str] = None) -> str:
    return (x_user or "default").strip() or "default"


@router.post("/transactions")
async def create_transaction(transaction: Transaction, x_user: Optional[str] = Header(default=None)):
    user = _user(x_user)
    transaction.id = str(uuid.uuid4())
    transaction.timestamp = datetime.now().isoformat()
    saved = storage.save_transaction(transaction.dict(), user_name=user)
    return saved


@router.get("/transactions")
async def get_transactions(
    type: Optional[str] = Query(None),
    date: Optional[str] = Query(None),
    party_id: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    x_user: Optional[str] = Header(default=None),
):
    user = _user(x_user)
    results = storage.get_transactions(type_filter=type, date_filter=date, party_id=party_id, user_name=user)
    if search:
        q = search.lower()
        results = [t for t in results if q in t.get("item","").lower()
                   or q in t.get("category","").lower()
                   or q in t.get("original_text","").lower()
                   or q in (t.get("party") or "").lower()]
    if status:
        results = [t for t in results if t.get("status") == status]
    return results


@router.patch("/transactions/{transaction_id}")
async def update_transaction(transaction_id: str, updates: dict, x_user: Optional[str] = Header(default=None)):
    user = _user(x_user)
    updated = storage.update_transaction(transaction_id, updates, user_name=user)
    if not updated:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return updated


@router.delete("/transactions/{transaction_id}")
async def delete_transaction(transaction_id: str, x_user: Optional[str] = Header(default=None)):
    user = _user(x_user)
    success = storage.delete_transaction(transaction_id, user_name=user)
    if not success:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return {"deleted": True}
