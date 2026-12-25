import json
import os
from datetime import datetime
from typing import Optional

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "data")
TRANSACTIONS_FILE = os.path.join(DATA_DIR, "transactions.json")
PARTIES_FILE = os.path.join(DATA_DIR, "parties.json")


def _ensure_data_dir():
    os.makedirs(DATA_DIR, exist_ok=True)


def _read_file(filepath: str) -> list:
    if not os.path.exists(filepath):
        return []
    with open(filepath, "r") as f:
        return json.load(f)


def _write_file(filepath: str, data: list):
    _ensure_data_dir()
    with open(filepath, "w") as f:
        json.dump(data, f, indent=2, default=str)


# --- Transactions ---

def save_transaction(transaction: dict) -> dict:
    transactions = _read_file(TRANSACTIONS_FILE)
    transactions.append(transaction)
    _write_file(TRANSACTIONS_FILE, transactions)
    return transaction


def get_transactions(
    type_filter: Optional[str] = None,
    date_filter: Optional[str] = None,
    party_id: Optional[str] = None,
) -> list:
    transactions = _read_file(TRANSACTIONS_FILE)

    if type_filter:
        transactions = [t for t in transactions if t.get("type") == type_filter]

    if date_filter == "today":
        today = datetime.now().date().isoformat()
        transactions = [t for t in transactions if t.get("timestamp", "").startswith(today)]

    if date_filter == "this_month":
        month = datetime.now().strftime("%Y-%m")
        transactions = [t for t in transactions if t.get("timestamp", "").startswith(month)]

    if party_id:
        transactions = [t for t in transactions if t.get("party_id") == party_id]

    return sorted(transactions, key=lambda x: x.get("timestamp", ""), reverse=True)


def update_transaction(transaction_id: str, updates: dict) -> Optional[dict]:
    transactions = _read_file(TRANSACTIONS_FILE)
    for i, t in enumerate(transactions):
        if t.get("id") == transaction_id:
            transactions[i].update(updates)
            _write_file(TRANSACTIONS_FILE, transactions)
            return transactions[i]
    return None


def delete_transaction(transaction_id: str) -> bool:
    transactions = _read_file(TRANSACTIONS_FILE)
    filtered = [t for t in transactions if t.get("id") != transaction_id]
    if len(filtered) == len(transactions):
        return False
    _write_file(TRANSACTIONS_FILE, filtered)
    return True


# --- Parties ---

def save_party(party: dict) -> dict:
    parties = _read_file(PARTIES_FILE)
    parties.append(party)
    _write_file(PARTIES_FILE, parties)
    return party


def get_parties() -> list:
    return _read_file(PARTIES_FILE)


def get_party(party_id: str) -> Optional[dict]:
    parties = _read_file(PARTIES_FILE)
    for p in parties:
        if p.get("id") == party_id:
            return p
    return None


def update_party(party_id: str, updates: dict) -> Optional[dict]:
    parties = _read_file(PARTIES_FILE)
    for i, p in enumerate(parties):
        if p.get("id") == party_id:
            parties[i].update(updates)
            _write_file(PARTIES_FILE, parties)
            return parties[i]
    return None
