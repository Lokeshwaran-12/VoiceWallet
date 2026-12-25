from fastapi import APIRouter, HTTPException
from models import Party
from services import storage
from services.storage import get_transactions
import uuid
from datetime import datetime

router = APIRouter()


@router.post("/parties")
async def create_party(party: Party):
    party.id = str(uuid.uuid4())
    party.created_at = datetime.now().isoformat()
    saved = storage.save_party(party.dict())
    return saved


@router.get("/parties")
async def get_parties():
    parties = storage.get_parties()
    result = []
    for party in parties:
        txns = get_transactions(party_id=party["id"])
        to_collect = sum(t["amount"] for t in txns if t["type"] == "income" and t.get("status") == "unpaid")
        to_pay = sum(t["amount"] for t in txns if t["type"] == "expense" and t.get("status") == "unpaid")
        total_sales = sum(t["amount"] for t in txns if t["type"] == "income")
        total_expenses = sum(t["amount"] for t in txns if t["type"] == "expense")
        result.append({
            **party,
            "to_collect": to_collect,
            "to_pay": to_pay,
            "total_sales": total_sales,
            "total_expenses": total_expenses,
        })
    return result


@router.get("/parties/{party_id}")
async def get_party(party_id: str):
    party = storage.get_party(party_id)
    if not party:
        raise HTTPException(status_code=404, detail="Party not found")
    txns = get_transactions(party_id=party_id)
    return {**party, "transactions": txns}


@router.put("/parties/{party_id}")
async def update_party(party_id: str, updates: dict):
    party = storage.update_party(party_id, updates)
    if not party:
        raise HTTPException(status_code=404, detail="Party not found")
    return party


@router.delete("/parties/{party_id}")
async def delete_party(party_id: str):
    parties = storage.get_parties()
    filtered = [p for p in parties if p.get("id") != party_id]
    if len(filtered) == len(parties):
        raise HTTPException(status_code=404, detail="Party not found")
    storage._write_file(storage.PARTIES_FILE, filtered)
    return {"deleted": True}
