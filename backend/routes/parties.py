from fastapi import APIRouter, Header, HTTPException
from typing import Optional
from models import Party
from services import storage
import uuid
from datetime import datetime

router = APIRouter()

def _user(x_user: Optional[str] = None) -> str:
    return (x_user or "default").strip() or "default"


@router.post("/parties")
async def create_party(party: Party, x_user: Optional[str] = Header(default=None)):
    user = _user(x_user)
    party.id = str(uuid.uuid4())
    party.created_at = datetime.now().isoformat()
    saved = storage.save_party(party.dict(), user_name=user)
    return saved


@router.get("/parties")
async def get_parties(x_user: Optional[str] = Header(default=None)):
    user = _user(x_user)
    parties = storage.get_parties(user_name=user)
    result = []
    for party in parties:
        txns = storage.get_transactions(user_name=user)
        party_txns = [t for t in txns if (t.get("party") or "").lower() == party["name"].lower()]
        to_collect = sum(t["amount"] for t in party_txns if t["type"]=="income" and t.get("status")=="unpaid")
        to_pay = sum(t["amount"] for t in party_txns if t["type"]=="expense" and t.get("status")=="unpaid")
        result.append({**party, "to_collect": to_collect, "to_pay": to_pay})
    return result


@router.get("/parties/{party_id}")
async def get_party(party_id: str, x_user: Optional[str] = Header(default=None)):
    user = _user(x_user)
    party = storage.get_party(party_id, user_name=user)
    if not party:
        raise HTTPException(status_code=404, detail="Party not found")
    return party


@router.put("/parties/{party_id}")
async def update_party(party_id: str, updates: dict, x_user: Optional[str] = Header(default=None)):
    user = _user(x_user)
    party = storage.update_party(party_id, updates, user_name=user)
    if not party:
        raise HTTPException(status_code=404, detail="Party not found")
    return party
