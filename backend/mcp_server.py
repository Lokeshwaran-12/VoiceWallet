"""
VoiceWallet MCP Server — minimal implementation
Runs on port 8003 via: python mcp_server.py
"""
import sys, os, json, asyncio, uuid
sys.path.insert(0, os.path.dirname(__file__))
from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, StreamingResponse
import uvicorn

app = FastAPI()

SESSIONS = {}

TOOLS = [
    {
        "name": "get_due_list",
        "description": "Get today's list of customers with unpaid dues who need a reminder call. Returns name, phone, amount, days overdue, and call script.",
        "inputSchema": {"type": "object", "properties": {}, "required": []},
    },
    {
        "name": "log_call_result",
        "description": "Record the outcome of a payment reminder call. Updates transaction status automatically.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "party_name": {"type": "string", "description": "Customer name from due list"},
                "call_status": {"type": "string", "enum": ["paid", "promise_date", "no_answer", "dispute", "failed"]},
                "debtor_response": {"type": "string", "description": "What customer said"},
                "promise_date": {"type": "string", "description": "Date promised YYYY-MM-DD (for promise_date status)"},
                "transaction_ids": {"type": "array", "items": {"type": "string"}},
            },
            "required": ["party_name", "call_status"],
        },
    },
]


def run_get_due_list():
    from services.reminder import get_pending_reminders
    from services.storage import get_transactions, get_parties
    from services.cowork import build_call_script
    from services.voice_clone import load_clone

    transactions = get_transactions()
    parties = get_parties()
    reminders = get_pending_reminders(transactions, parties)
    clone = load_clone()
    language = clone.get("language", "en-IN") if clone else "en-IN"

    tasks = []
    for rem in reminders:
        script = build_call_script(rem["party_name"], rem["total_amount"], rem["items_summary"], language)
        tasks.append({
            "party_name": rem["party_name"],
            "phone": rem["phone"],
            "total_amount": rem["total_amount"],
            "days_overdue": rem["max_days_overdue"],
            "items_summary": rem["items_summary"],
            "transaction_ids": rem["transaction_ids"],
            "call_script": script,
        })
    return {"total_calls": len(tasks), "call_tasks": tasks,
            "message": f"{len(tasks)} customers need reminder calls today." if tasks else "No pending dues today."}


def run_log_call_result(party_name, call_status, debtor_response="", promise_date=None, transaction_ids=None):
    from services.cowork import process_call_result
    valid = {"paid", "promise_date", "no_answer", "dispute", "failed"}
    if call_status not in valid:
        return {"error": f"Invalid status. Use: {valid}"}
    if call_status == "promise_date" and not promise_date:
        return {"error": "promise_date required"}
    return process_call_result(party_name, call_status, debtor_response, promise_date, transaction_ids or [])


@app.get("/")
async def root():
    return {"name": "VoiceWallet", "version": "1.0.0", "protocol": "mcp"}


@app.get("/sse")
async def sse(request: Request):
    session_id = str(uuid.uuid4()).replace("-", "")

    async def stream():
        yield f"event: endpoint\ndata: /messages/?session_id={session_id}\n\n"
        # Keep alive
        while True:
            await asyncio.sleep(15)
            yield ": keepalive\n\n"

    return StreamingResponse(stream(), media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@app.post("/messages/")
async def messages(request: Request):
    body = await request.json()
    method = body.get("method", "")
    msg_id = body.get("id")

    if method == "initialize":
        return JSONResponse({"jsonrpc": "2.0", "id": msg_id, "result": {
            "protocolVersion": "2024-11-05",
            "capabilities": {"tools": {"listChanged": False}},
            "serverInfo": {"name": "VoiceWallet", "version": "1.0.0"},
        }})

    elif method == "notifications/initialized":
        return JSONResponse({"jsonrpc": "2.0", "result": {}})

    elif method == "tools/list":
        return JSONResponse({"jsonrpc": "2.0", "id": msg_id, "result": {"tools": TOOLS}})

    elif method == "tools/call":
        name = body.get("params", {}).get("name")
        args = body.get("params", {}).get("arguments", {})
        try:
            if name == "get_due_list":
                result = run_get_due_list()
            elif name == "log_call_result":
                result = run_log_call_result(**args)
            else:
                result = {"error": f"Unknown tool: {name}"}
            return JSONResponse({"jsonrpc": "2.0", "id": msg_id, "result": {
                "content": [{"type": "text", "text": json.dumps(result, indent=2)}]
            }})
        except Exception as e:
            return JSONResponse({"jsonrpc": "2.0", "id": msg_id, "error": {"code": -32603, "message": str(e)}})

    return JSONResponse({"jsonrpc": "2.0", "id": msg_id, "result": {}})


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8003)
