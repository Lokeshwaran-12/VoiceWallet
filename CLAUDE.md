# VoiceWallet

## Project Overview
VoiceWallet is a multilingual voice-based expense tracker built for the Sarvam Year-End Hackathon 2026.

Speak your daily expenses in any Indian language — AI listens, confirms each item, categorizes and tracks them automatically.

## Hackathon Details
- **Hackathon:** Sarvam Year-End Hackathon 2026
- **Duration:** Dec 25 – Dec 30, 2026
- **Track:** Save More Money
- **Format:** Solo
- **Participant:** Lokeshwaran S
- **Registered Email:** lokeshwarans1221@gmail.com
- **Discord:** lokesh_60639
- **Team Name:** loki

## Project URLs
- **GitHub:** https://github.com/Lokeshwaran-12/VoiceWallet
- **Live Demo:** https://voicewallet-eight.vercel.app/
- **Hackathon Page:** https://www.sarvam.ai/year-end-hackathon

## Sarvam APIs Used
- **Saaras v4** — Speech to text, transcribes user speech in any Indian language
- **Sarvam 105B** — LLM, extracts expense items and amounts from transcribed text
- **Bulbul v4 Flash** — Text to speech, agent speaks confirmation questions back to user
- **Mayura / Sarvam Translate** — Handles cross-language translation

## Core User Flow
1. User speaks expenses in any Indian language
   - Example: "Aaj vegetable 150 liya, auto 80 diya, shirt 999 ka liya"
2. Saaras STT transcribes the speech
3. Sarvam 105B extracts each item with amount
4. Agent confirms each item one by one via voice (Bulbul TTS)
5. User confirms or corrects by voice
6. All confirmed items are categorized and saved
7. Daily/weekly summary delivered by voice

## 5-Day Build Plan
| Day | Task |
|-----|------|
| Dec 25 | Setup + Saaras STT integration, extract raw speech |
| Dec 26 | Sarvam 105B — parse items and amounts from speech |
| Dec 27 | Agentic confirmation loop (voice back and forth) |
| Dec 28 | Category engine + daily summary feature |
| Dec 29 | UI polish + README + demo video |
| Dec 30 | Final submission |

## Tech Stack
- **Frontend:** HTML / CSS / JavaScript (or React)
- **Backend:** Node.js / Python
- **APIs:** Sarvam AI (Saaras, 105B, Bulbul, Mayura)
- **Deployment:** Vercel (frontend), Railway/Render (backend)

## Supported Languages
Tamil, Hindi, Telugu, Malayalam, Kannada, Bengali, Marathi, Gujarati, Punjabi, and more (22 Indian languages via Saaras)

## Points Strategy
| Category | Points |
|----------|--------|
| Progress (Shipped) | 25 |
| Sarvam products x4 | 30 |
| Build streak (5 days) | 15 |
| Social posts x2 | 20 |
| Feedback form | 10 |
| **Total** | **100** |
