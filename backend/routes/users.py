"""User management and data fetch endpoints."""
from fastapi import APIRouter, Header, HTTPException
from db import fetchall, fetchone, execute, upsert_user

router = APIRouter()

def _get_user(x_user: str = "default") -> str:
    return (x_user or "default").strip() or "default"


@router.get("/users/{user_name}/data")
async def get_user_data(user_name: str):
    """Fetch all data for a user — called when selecting test user or switching accounts."""
    transactions = fetchall("""
        SELECT id,type,item,amount::float,category,payment_method,party,status,disputed,
               original_text,
               to_char(timestamp,'YYYY-MM-DD"T"HH24:MI:SS') as timestamp
        FROM transactions WHERE user_name=%s ORDER BY timestamp DESC
    """, (user_name,))

    parties = fetchall("""
        SELECT id,name,phone FROM parties WHERE user_name=%s ORDER BY name
    """, (user_name,))

    tracks = fetchall("""
        SELECT id,kind,title,amount::float,paid::float,due_date as date,done,direction,party,months
        FROM tracks WHERE user_name=%s ORDER BY created_at
    """, (user_name,))

    call_log = fetchall("""
        SELECT party_name,phone,total_amount::float,call_id,result,call_status,debtor_response,
               promise_date,transaction_ids,
               to_char(called_at,'YYYY-MM-DD"T"HH24:MI:SS') as called_at
        FROM call_log WHERE user_name=%s ORDER BY called_at DESC
    """, (user_name,))

    clone = fetchone("SELECT voice_id,owner_name,language FROM voice_clone WHERE user_name=%s", (user_name,))

    user_row = fetchone("SELECT language FROM users WHERE name=%s", (user_name,))
    user_language = (user_row or {}).get("language") or "ta-IN"

    def clean_txn(r):
        item = r["item"] or ""
        return {
            "id": r["id"], "type": r["type"] or "expense", "item": item,
            "amount": float(r["amount"] or 0), "category": r.get("category") or "",
            "payment_method": r.get("payment_method") or "Cash", "party": r.get("party") or "",
            "status": r.get("status") or "paid", "disputed": bool(r.get("disputed", False)),
            "timestamp": r.get("timestamp") or "",
            "original_text": r.get("original_text") or item,
        }

    def clean_track(r):
        return {
            "id": r["id"], "kind": r["kind"] or "due", "title": r["title"] or "",
            "amount": float(r["amount"] or 0), "paid": float(r["paid"] or 0),
            "date": r.get("date") or "", "done": bool(r.get("done", False)),
            "direction": r.get("direction") or "pay", "party": r.get("party") or "",
            "months": int(r.get("months") or 0),
        }

    return {
        "user_name": user_name,
        "language": user_language,
        "transactions": [clean_txn(r) for r in transactions],
        "parties": [{"id": r["id"], "name": r["name"] or "", "phone": r.get("phone") or ""} for r in parties],
        "tracks": [clean_track(r) for r in tracks],
        "call_log": [dict(r) for r in call_log],
        "voice_clone": dict(clone) if clone else None,
    }


@router.post("/users/{user_name}/login")
async def login_user(user_name: str):
    """
    Single-shot login: upsert user + return all their data in one request.
    Replaces the old GET /users/{name} → GET /users/{name}/data two-step.
    """
    from db import get_conn
    import psycopg2.extras

    with get_conn() as conn:
        cur = conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)

        # 1. Check if user already exists
        cur.execute("SELECT id, name, language, created_at FROM users WHERE name=%s", (user_name,))
        existing = cur.fetchone()
        is_new = existing is None
        if is_new:
            cur.execute(
                "INSERT INTO users (name) VALUES (%s) RETURNING id, name, language, created_at",
                (user_name,)
            )
            user_row = cur.fetchone()
        else:
            user_row = existing
        language = user_row.get("language") or "en-IN"

        # 2. All queries in one connection (no extra round-trip)
        cur.execute("""
            SELECT id,type,item,amount::float,category,payment_method,party,status,disputed,
                   original_text, to_char(timestamp,'YYYY-MM-DD"T"HH24:MI:SS') as timestamp
            FROM transactions WHERE user_name=%s ORDER BY timestamp DESC
        """, (user_name,))
        txn_rows = cur.fetchall()

        cur.execute("SELECT id,name,phone FROM parties WHERE user_name=%s ORDER BY name", (user_name,))
        party_rows = cur.fetchall()

        cur.execute("""
            SELECT id,kind,title,amount::float,paid::float,due_date as date,done,direction,party,months
            FROM tracks WHERE user_name=%s ORDER BY created_at
        """, (user_name,))
        track_rows = cur.fetchall()

    def clean_txn(r):
        item = r["item"] or ""
        return {
            "id": r["id"], "type": r["type"] or "expense", "item": item,
            "amount": float(r["amount"] or 0), "category": r.get("category") or "",
            "payment_method": r.get("payment_method") or "Cash", "party": r.get("party") or "",
            "status": r.get("status") or "paid", "disputed": bool(r.get("disputed", False)),
            "timestamp": r.get("timestamp") or "",
            "original_text": r.get("original_text") or item,
        }

    def clean_track(r):
        return {
            "id": r["id"], "kind": r["kind"] or "due", "title": r["title"] or "",
            "amount": float(r["amount"] or 0), "paid": float(r["paid"] or 0),
            "date": r.get("date") or "", "done": bool(r.get("done", False)),
            "direction": r.get("direction") or "pay", "party": r.get("party") or "",
            "months": int(r.get("months") or 0),
        }

    return {
        "user_name": user_name,
        "is_new": is_new,
        "language": language,
        "transactions": [clean_txn(r) for r in txn_rows],
        "parties": [{"id": r["id"], "name": r["name"] or "", "phone": r.get("phone") or ""} for r in party_rows],
        "tracks": [clean_track(r) for r in track_rows],
    }


@router.post("/users")
async def create_user(body: dict):
    """Create a new user. Body: { name: str }"""
    name = (body.get("name") or "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="Name is required")
    if len(name) < 2:
        raise HTTPException(status_code=400, detail="Name must be at least 2 characters")
    upsert_user(name)
    row = fetchone("SELECT id, name, created_at FROM users WHERE name=%s", (name,))
    return {"id": row["id"], "name": row["name"], "created_at": str(row["created_at"])}


@router.get("/users/{user_name}")
async def get_user(user_name: str):
    """Check if user exists."""
    row = fetchone("SELECT id, name, created_at FROM users WHERE name=%s", (user_name,))
    if not row:
        raise HTTPException(status_code=404, detail="User not found")
    return {"id": row["id"], "name": row["name"], "created_at": str(row["created_at"])}
