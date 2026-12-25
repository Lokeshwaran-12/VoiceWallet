from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="VoiceWallet API", version="1.0.0")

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


@app.get("/")
def root():
    return {"status": "VoiceWallet API running", "version": "1.0.0"}
