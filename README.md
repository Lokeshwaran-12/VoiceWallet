# VoiceWallet

> **Speak your expenses in any Indian language. AI listens, confirms, and tracks — so you always know where your money goes.**

Built for the [Sarvam Year-End Hackathon 2026](https://www.sarvam.ai/year-end-hackathon) · Track: **Save More Money**

---

## What is VoiceWallet?

India has hundreds of millions of people who manage money daily — but every expense tracker assumes you think in English, type fast, and have time to fill forms.

VoiceWallet flips that. You just **speak** — in Tamil, Hindi, Telugu, Malayalam, Kannada, Marathi, Bengali, Gujarati, Punjabi, or English. The AI understands what you said, extracts each transaction, confirms it back to you, and saves it. No typing. No forms. No friction.

---

## Live Demo

- **App:** https://voicewallet-eight.vercel.app
- **GitHub:** https://github.com/Lokeshwaran-12/VoiceWallet

---

## Features

### Voice Expense Entry
Speak naturally in any Indian language. Say *"sabzi 150 liya, auto 80 diya, shirt 999 ka liya"* and VoiceWallet extracts three separate transactions, asks you to confirm each one, and saves them all.

### Smart Date Parsing
Mention a date in your speech and it's handled automatically.
- *"yesterday I paid 500 for food"* → saved as yesterday's date
- *"this month 15th movie ticket 550"* → saved as Dec 15
- *"3 days ago petrol 100"* → saved as 3 days back

### wallet.ai — Your Financial Agent
Tap the indigo button on any screen to open **wallet.ai** — a voice-powered financial agent that answers questions about your money in your language.
- *"இந்த மாதம் food-க்கு எவ்வளவு செலவு பண்ணினேன்?"* → answers in Tamil with voice
- *"Who owes me money?"* → pulls from your transaction history
- *"Can I afford a ₹5,000 purchase this month?"* → gives you a real answer

### Receipt Scanner
Tap the amber button to scan any bill, receipt, or invoice with your camera or upload from gallery. Sarvam Document AI reads the receipt and auto-fills the expense entries for you to confirm.

### Financial Health Score
Every time you open the app, Sarvam Prism evaluates your spending patterns and gives you a live health score (1–10) with a label — Excellent, Good, Average, or needs attention. It also flags suspicious transactions before you save them.

### Full Expense Management
- Home dashboard with today's money movement (received / paid / net)
- History with search, filters (income / expense / unpaid), and date grouping
- Parties — track people you give and receive money from
- Reports with monthly summary, category breakdown, and daily chart

---

## Sarvam Products Used

| Product | How it's used |
|---------|--------------|
| **Saaras v4** | Speech-to-text for voice expense entry — transcribes in 10 Indian languages |
| **Bulbul v4-flash** | Text-to-speech — wallet.ai speaks answers back in your language |
| **Dictate** | Polished STT for wallet.ai questions — removes filler words, cleaner transcript |
| **Token Factory (Sarvam 105B)** | Powers wallet.ai — understands your financial questions and generates answers |
| **Mayura** | Translates wallet.ai answers to the user's chosen language |
| **Document AI** | Parses receipt images — extracts items, amounts, and categories from bills |
| **Sarvam Prism** | Financial health scoring, smart transaction validation, category routing |

---

## Languages Supported

| Language | Code | Voice In | Voice Out | Agent |
|----------|------|----------|-----------|-------|
| Hindi | hi-IN | ✅ | ✅ | ✅ |
| Tamil | ta-IN | ✅ | ✅ | ✅ |
| Telugu | te-IN | ✅ | ✅ | ✅ |
| Malayalam | ml-IN | ✅ | ✅ | ✅ |
| Kannada | kn-IN | ✅ | ✅ | ✅ |
| English | en-IN | ✅ | ✅ | ✅ |
| Marathi | mr-IN | ✅ | ✅ | ✅ |
| Bengali | bn-IN | ✅ | ✅ | ✅ |
| Gujarati | gu-IN | ✅ | ✅ | ✅ |
| Punjabi | pa-IN | ✅ | ✅ | ✅ |

---

## Tech Stack

### Frontend
- **Vite** + **React 19** + **TypeScript**
- **TanStack Router** — file-based routing
- **Tailwind CSS v4** — styling
- **Radix UI** + **shadcn/ui** — accessible components
- **Framer Motion** — animations
- **Bun** — package manager

### Backend
- **FastAPI** (Python) — REST API
- **Gemini 2.5 Flash** — transaction extraction from transcripts
- **Sarvam AI** — STT, TTS, Agent, Document AI, Prism

### Storage
- **localStorage** — transactions and parties (frontend)
- **JSON files** — backend storage

---

## Architecture

```
User speaks
    │
    ▼
[Saaras v4 STT]          ← transcribes in any Indian language
    │
    ▼
[Sarvam Prism]           ← pre-classifies category (fast router)
    │
    ▼
[Gemini 2.5 Flash]       ← extracts items, amounts, dates, parties
    │
    ▼
[Sarvam Prism]           ← validates each item (flags suspicious)
    │
    ▼
Confirm screen           ← user reviews and edits
    │
    ▼
Saved to storage

---

wallet.ai flow:

User asks by voice
    │
    ▼
[Dictate STT]            ← polished transcription
    │
    ▼
[Sarvam 105B via Token Factory]  ← understands question + queries transaction data
    │
    ▼
[Mayura]                 ← translates answer to user's language
    │
    ▼
[Bulbul v4-flash TTS]    ← speaks the answer back
```

---

## Setup

### Prerequisites
- Python 3.11+
- Node.js 18+ or Bun
- API keys: Sarvam AI, Google Gemini

### 1. Clone the repo

```bash
git clone https://github.com/Lokeshwaran-12/VoiceWallet.git
cd VoiceWallet
```

### 2. Backend setup

```bash
cd backend

# Install dependencies
pip install -r requirements.txt

# Create environment file
cp .env.example .env
# Fill in your API keys in .env

# Start the server
uvicorn main:app --reload
# Backend runs at http://localhost:8000
# API docs at http://localhost:8000/docs
```

### 3. Frontend setup

```bash
cd frontend

# Install dependencies
bun install
# or: npm install

# Create environment file
echo "VITE_API_URL=http://localhost:8000" > .env

# Start the dev server
bun run dev
# or: npm run dev
# App runs at http://localhost:8080
```

### 4. Environment variables

**backend/.env**
```env
SARVAM_API_KEY=your_sarvam_api_key
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
```

**frontend/.env**
```env
VITE_API_URL=http://localhost:8000
```

Get your Sarvam API key at [dashboard.sarvam.ai](https://dashboard.sarvam.ai)
Get your Gemini API key at [aistudio.google.com](https://aistudio.google.com)

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/transcribe` | Saaras STT — audio → transcript |
| POST | `/api/extract` | Gemini + Prism — transcript → transactions |
| POST | `/api/speak` | Bulbul TTS — text → audio |
| POST | `/api/translate` | Mayura — translate text |
| POST | `/api/agent/ask` | wallet.ai text query |
| POST | `/api/agent/ask-voice` | wallet.ai voice query |
| POST | `/api/scan-receipt` | Document AI receipt scanner |
| POST | `/api/health-score` | Prism financial health score |
| GET | `/api/transactions` | List transactions |
| POST | `/api/transactions` | Save transaction |
| GET | `/api/parties` | List parties |
| POST | `/api/parties` | Create party |
| GET | `/api/reports/today` | Today's summary |
| GET | `/api/reports/monthly` | Monthly report |

---

## Project Structure

```
VoiceWallet/
├── backend/
│   ├── main.py                 # FastAPI app + CORS + route registration
│   ├── models.py               # Pydantic data models
│   ├── requirements.txt
│   ├── routes/
│   │   ├── stt.py              # Saaras STT endpoint
│   │   ├── llm.py              # Gemini extraction + Prism routing
│   │   ├── tts.py              # Bulbul TTS endpoint
│   │   ├── translate.py        # Mayura translation
│   │   ├── agent.py            # wallet.ai endpoints
│   │   ├── document_ai.py      # Receipt scanner
│   │   ├── transactions.py     # CRUD transactions
│   │   ├── parties.py          # CRUD parties
│   │   ├── reports.py          # Reports + insights
│   │   └── prism.py            # Health score endpoint
│   └── services/
│       ├── sarvam.py           # Saaras + Bulbul + Mayura
│       ├── llm.py              # Gemini extraction + date parsing
│       ├── agent.py            # wallet.ai pipeline
│       ├── dictate.py          # Dictate STT
│       ├── document_ai.py      # Document AI pipeline
│       ├── prism.py            # Sarvam Prism decisions
│       └── storage.py          # JSON file storage
│
└── frontend/
    ├── src/
    │   ├── routes/
    │   │   ├── index.tsx               # Landing page
    │   │   ├── _workspace/
    │   │   │   ├── dashboard.tsx       # Home — today's money
    │   │   │   ├── history.tsx         # Transaction history
    │   │   │   ├── parties.index.tsx   # Parties list
    │   │   │   ├── parties.$id.tsx     # Party detail
    │   │   │   └── reports.tsx         # Monthly reports
    │   ├── components/app/
    │   │   ├── recorder.tsx            # Voice recorder (Saaras)
    │   │   ├── AgentPanel.tsx          # wallet.ai panel
    │   │   ├── AgentOrb.tsx            # Floating agent button
    │   │   ├── ReceiptScanner.tsx      # Document AI scanner
    │   │   ├── HealthScore.tsx         # Prism health score card
    │   │   └── TransactionRow.tsx      # Transaction list item
    │   └── lib/
    │       ├── store.ts                # localStorage state
    │       ├── ledger.ts               # Data utilities
    │       ├── languages.ts            # 10 language configs
    │       └── prism.ts                # Health score helpers
```

---

## How to Use

1. **Open the app** and select your language (top right of home screen)
2. **Tap the green mic button** at the bottom center
3. **Speak your expenses** naturally — mention amounts, items, parties
4. **Review each entry** — edit anything that's off
5. **Tap Save** — entries appear in your dashboard

For wallet.ai:
1. **Tap the indigo button** (bottom right)
2. **Tap the mic** and ask any question about your finances
3. Listen to the voice answer

For Receipt Scanner:
1. **Tap the amber button** (bottom left)
2. **Take a photo** or upload a receipt image
3. **Confirm the extracted items** and save

---

## Hackathon

Built for **Sarvam Year-End Hackathon 2026** — Dec 25–30, 2026
- **Track:** Save More Money
- **Developer:** Lokeshwaran S (solo)
- **Discord:** lokesh_60639

---

*VoiceWallet — your money, in your voice.*
