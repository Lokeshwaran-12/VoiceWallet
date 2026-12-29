"""
Storage layer — Supabase PostgreSQL.
All functions accept an optional user_name (defaults to 'default').
Keeps the same interface as the old JSON-file version so no routes break.
"""
from datetime import datetime
from typing import Optional
from db import fetchall, fetchone, execute, upsert_user


def _user(user_name: str = "default") -> str:
    upsert_user(user_name)
    return user_name


# ─── Transactions ─────────────────────────────────────────────────────────────

def save_transaction(transaction: dict, user_name: str = "default") -> dict:
    _user(user_name)
    ts = transaction.get("timestamp", datetime.now().isoformat())
    execute("""
        INSERT INTO transactions
            (id, user_name, type, item, amount, category, payment_method, party, status, disputed, timestamp, original_text)
        VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
        ON CONFLICT (id) DO UPDATE SET
            type=EXCLUDED.type, item=EXCLUDED.item, amount=EXCLUDED.amount,
            category=EXCLUDED.category, payment_method=EXCLUDED.payment_method,
            party=EXCLUDED.party, status=EXCLUDED.status, disputed=EXCLUDED.disputed,
            original_text=EXCLUDED.original_text
    """, (
        transaction.get("id"),
        user_name,
        transaction.get("type", "expense"),
        transaction.get("item", ""),
        float(transaction.get("amount", 0)),
        transaction.get("category", ""),
        transaction.get("payment_method", "Cash"),
        transaction.get("party", ""),
        transaction.get("status", "unpaid"),
        bool(transaction.get("disputed", False)),
        ts,
        transaction.get("original_text", transaction.get("item", "")),
    ))
    return transaction


def get_transactions(
    type_filter: Optional[str] = None,
    date_filter: Optional[str] = None,
    party_id: Optional[str] = None,
    user_name: str = "default",
) -> list:
    sql = "SELECT * FROM transactions WHERE user_name = %s"
    params: list = [user_name]

    if type_filter:
        sql += " AND type = %s"
        params.append(type_filter)

    if date_filter == "today":
        sql += " AND DATE(timestamp) = CURRENT_DATE"
    elif date_filter == "this_month":
        sql += " AND DATE_TRUNC('month', timestamp) = DATE_TRUNC('month', NOW())"

    sql += " ORDER BY timestamp DESC"
    rows = fetchall(sql, params)

    return [_format_transaction(r) for r in rows]


def update_transaction(transaction_id: str, updates: dict, user_name: str = "default") -> Optional[dict]:
    sets = []
    params = []
    allowed = {"status", "disputed", "item", "amount", "category", "payment_method", "party", "type"}
    for k, v in updates.items():
        if k in allowed:
            sets.append(f"{k} = %s")
            params.append(v)
    if not sets:
        return None
    params += [transaction_id, user_name]
    execute(f"UPDATE transactions SET {', '.join(sets)} WHERE id = %s AND user_name = %s", params)
    return fetchone("SELECT * FROM transactions WHERE id = %s", (transaction_id,))


def delete_transaction(transaction_id: str, user_name: str = "default") -> bool:
    execute("DELETE FROM transactions WHERE id = %s AND user_name = %s", (transaction_id, user_name))
    return True


def _format_transaction(row: dict) -> dict:
    return {
        "id": row["id"],
        "type": row["type"] or "expense",
        "item": row["item"] or "",
        "amount": float(row["amount"] or 0),
        "category": row.get("category") or "",
        "payment_method": row.get("payment_method") or "Cash",
        "party": row.get("party") or "",
        "status": row.get("status") or "paid",
        "disputed": bool(row.get("disputed", False)),
        "timestamp": row["timestamp"].isoformat() if hasattr(row.get("timestamp"), "isoformat") else str(row.get("timestamp", "")),
    }


# ─── Parties ──────────────────────────────────────────────────────────────────

def save_party(party: dict, user_name: str = "default") -> dict:
    _user(user_name)
    execute("""
        INSERT INTO parties (id, user_name, name, phone)
        VALUES (%s, %s, %s, %s)
        ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, phone=EXCLUDED.phone
    """, (
        party.get("id"),
        user_name,
        party.get("name", ""),
        party.get("phone", ""),
    ))
    return party


def get_parties(user_name: str = "default") -> list:
    rows = fetchall("SELECT * FROM parties WHERE user_name = %s ORDER BY name", (user_name,))
    return [{"id": r["id"], "name": r["name"], "phone": r.get("phone", "")} for r in rows]


def get_party(party_id: str, user_name: str = "default") -> Optional[dict]:
    row = fetchone("SELECT * FROM parties WHERE id = %s AND user_name = %s", (party_id, user_name))
    if not row:
        return None
    return {"id": row["id"], "name": row["name"], "phone": row.get("phone", "")}


def update_party(party_id: str, updates: dict, user_name: str = "default") -> Optional[dict]:
    sets, params = [], []
    for k, v in updates.items():
        if k in {"name", "phone"}:
            sets.append(f"{k} = %s")
            params.append(v)
    if not sets:
        return None
    params += [party_id, user_name]
    execute(f"UPDATE parties SET {', '.join(sets)} WHERE id = %s AND user_name = %s", params)
    return get_party(party_id, user_name)
