import os
import json
from datetime import datetime
from typing import Optional

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "data")
TRACK_FILE = os.path.join(DATA_DIR, "track.json")


def _ensure():
    os.makedirs(DATA_DIR, exist_ok=True)


def load_track() -> list:
    try:
        with open(TRACK_FILE) as f:
            return json.load(f)
    except Exception:
        return []


def save_track(items: list):
    _ensure()
    with open(TRACK_FILE, "w") as f:
        json.dump(items, f, indent=2, default=str)


def get_items(kind: Optional[str] = None, done: Optional[bool] = None) -> list:
    items = load_track()
    if kind:
        items = [i for i in items if i.get("kind") == kind]
    if done is not None:
        items = [i for i in items if i.get("done", False) == done]
    return sorted(items, key=lambda x: x.get("date", ""), )


def create_item(item: dict) -> dict:
    items = load_track()
    import uuid
    item["id"] = item.get("id") or str(uuid.uuid4())
    item["created_at"] = item.get("created_at") or datetime.now().isoformat()
    item.setdefault("paid", 0)
    item.setdefault("done", False)
    item.setdefault("months", 0)
    items.append(item)
    save_track(items)
    return item


def update_item(item_id: str, updates: dict) -> Optional[dict]:
    items = load_track()
    for i, item in enumerate(items):
        if item.get("id") == item_id:
            items[i].update(updates)
            save_track(items)
            return items[i]
    return None


def delete_item(item_id: str) -> bool:
    items = load_track()
    filtered = [i for i in items if i.get("id") != item_id]
    if len(filtered) == len(items):
        return False
    save_track(filtered)
    return True


def pay_emi(item_id: str) -> Optional[dict]:
    """Record one EMI payment — increments paid count."""
    items = load_track()
    for i, item in enumerate(items):
        if item.get("id") == item_id and item.get("kind") == "emi":
            items[i]["paid"] = item.get("paid", 0) + 1
            # Auto-mark done if all months paid
            if item.get("months", 0) > 0 and items[i]["paid"] >= item["months"]:
                items[i]["done"] = True
            save_track(items)
            return items[i]
    return None


def add_to_goal(item_id: str, amount: float) -> Optional[dict]:
    """Add savings amount to a goal."""
    items = load_track()
    for i, item in enumerate(items):
        if item.get("id") == item_id and item.get("kind") == "goal":
            items[i]["paid"] = item.get("paid", 0) + amount
            if items[i]["paid"] >= item.get("amount", 0):
                items[i]["done"] = True
            save_track(items)
            return items[i]
    return None


def settle_item(item_id: str) -> Optional[dict]:
    """Mark a due/EMI/goal as done."""
    return update_item(item_id, {"done": True})


def track_summary(now=None) -> dict:
    """Summary stats for the Track dashboard."""
    from datetime import date, timedelta
    today = (now or date.today()).isoformat()
    week_later = (date.today() + timedelta(days=7)).isoformat()

    items = load_track()
    open_items = [i for i in items if not i.get("done")]

    due_this_week = [
        i for i in open_items
        if i.get("kind") in ("due", "emi") and
        i.get("direction") == "pay" and
        i.get("date", "") <= week_later
    ]
    goals = [i for i in open_items if i.get("kind") == "goal"]
    emis = [i for i in open_items if i.get("kind") == "emi"]

    return {
        "due_this_week": sum(i.get("amount", 0) for i in due_this_week),
        "due_this_week_count": len(due_this_week),
        "emi_per_month": sum(i.get("amount", 0) for i in emis),
        "goal_saved": sum(i.get("paid", 0) for i in goals),
        "goal_target": sum(i.get("amount", 0) for i in goals),
        "total_open": len(open_items),
    }
