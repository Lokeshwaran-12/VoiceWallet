from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="VoiceWallet API", version="1.0.0")

# Warm up DB connection pool at startup so first login is instant
from db import warm_up
warm_up()

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:8080",
        "http://localhost:5173",
        "https://voicewallet-eight.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Phase 1 - Voice pipeline
from routes import stt, llm, tts, translate
app.include_router(stt.router, prefix="/api", tags=["Voice"])
app.include_router(llm.router, prefix="/api", tags=["Voice"])
app.include_router(tts.router, prefix="/api", tags=["Voice"])
app.include_router(translate.router, prefix="/api", tags=["Voice"])

# Phase 2 - Transactions
from routes import transactions
app.include_router(transactions.router, prefix="/api", tags=["Transactions"])

# Phase 3 - Parties
from routes import parties
app.include_router(parties.router, prefix="/api", tags=["Parties"])

# Phase 4 - Reports
from routes import reports
app.include_router(reports.router, prefix="/api", tags=["Reports"])

# Phase 5 - Voice Agent (Token Factory + Bulbul + Mayura + Dictate)
from routes import agent
app.include_router(agent.router, prefix="/api", tags=["Agent"])

# Phase 6 - Document AI (Receipt Scanner)
from routes import document_ai
app.include_router(document_ai.router, prefix="/api", tags=["Document AI"])

# Phase 7 - Sarvam Prism (Validator + Router + Health Score)
from routes import prism
app.include_router(prism.router, prefix="/api", tags=["Prism"])

# Token Factory — explicit endpoint (chat completions + decisions)
from routes import token_factory
app.include_router(token_factory.router, prefix="/api", tags=["Token Factory"])

# Track — Due payments, EMI, Savings Goals
from routes import track
app.include_router(track.router, prefix="/api", tags=["Track"])

# Phase 8 - Debt Collection Agent: Voice Clone (Content Studio)
from routes import voice_clone
app.include_router(voice_clone.router, prefix="/api", tags=["Voice Clone"])

# Phase 8 - Debt Collection Agent: Reminder Intelligence
from routes import reminder
app.include_router(reminder.router, prefix="/api", tags=["Reminders"])

# Phase 8 - Debt Collection Agent: Cowork Integration
from routes import cowork
app.include_router(cowork.router, prefix="/api", tags=["Cowork"])

# Phase 8 - Debt Collection Agent: Voice Agent Calls (Samvaad)
from routes import samvaad
app.include_router(samvaad.router, prefix="/api", tags=["Samvaad"])

# Phase 8 - Debt Collection Agent: Owner Alerts (Phase 5)
from routes import alerts
app.include_router(alerts.router, prefix="/api", tags=["Alerts"])

# Users — name-based auth + data fetch
from routes import users
app.include_router(users.router, prefix="/api", tags=["Users"])


@app.get("/")
def root():
    return {"status": "VoiceWallet API running", "version": "1.0.0"}


# Note: MCP server runs separately on port 8003 (see mcp_server.py)


@app.get("/tunnel-url")
def tunnel_url():
    """Returns current Cloudflare tunnel URL — useful when URL changes on restart."""
    import os
    url_file = os.path.join(os.path.dirname(__file__), "..", "tunnel_url.txt")
    try:
        with open(url_file) as f:
            url = f.read().strip()
        return {"tunnel_url": url}
    except Exception:
        return {"tunnel_url": None, "note": "Run get_tunnel_url.sh to update"}
