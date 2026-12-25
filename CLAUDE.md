# VoiceWallet

## Project Overview
VoiceWallet is a multilingual voice-based expense tracker built for the Sarvam Year-End Hackathon 2026.
Speak your daily expenses in any Indian language — AI listens, confirms, categorizes and tracks automatically.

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

---

## Scoring Rules (Complete)

### Progress (max 50 pts — keep highest stage)
| Stage | Points | Requirement |
|-------|--------|-------------|
| Started | 10 | Public repo + at least one Sarvam API call in code |
| Building | 30 | Core feature works — live link does its job OR demo clip shows it |
| Shipped | 50 | README with setup steps + working live link OR demo video submitted |

### Sarvam Products
- First 3 products: **10 pts each** = 30 pts
- 4th product onwards: **5 pts each**
- Product must be genuinely used in a feature (not just imported)

### Build Streak
- **5 pts per day** you commit to the repo
- **15 pt bonus** for committing all 5 days (Dec 25–29)
- Total possible: 5×5 + 15 = **40 pts**

### Languages, Live Link, Demo, README
| Item | Points |
|------|--------|
| Each Indian language working in app | 2 pts (up to 10 languages = 20 pts) |
| Live link anyone can open and use | 10 pts |
| Demo video of project working | 10 pts |
| README with clear setup steps | 5 pts |

### Project Score (Judges review — 0 to 50 pts)
| Question | Points |
|----------|--------|
| Does it work? (start to finish usable) | 0–10 |
| Sarvam depth (at the heart, not one small call) | 0–10 |
| Usefulness (solves real problem for the track) | 0–10 |
| Originality (fresh idea or new take) | 0–10 |
| Polish (easy to use, clear README and demo) | 0–10 |

### Posts
- **4 pts per post** (up to 5 posts per day)
- Tag @SarvamAI and @SarvamForDevs
- Submit each via "Add a social post" form on hackathon page
- Counter resets at 12 AM IST daily

### Product Feedback
- **10 pts** once — fill Sarvam product feedback form with registered email

### Tiebreaker
Same points → **first come first served** — whoever sent first update/post earlier ranks higher.

### How Final Score Works
- Leaderboard = **10%** of final score
- Judges full review = **90%** of final score

---

## Current Score (Dec 25)
| Category | Current | Notes |
|----------|---------|-------|
| Progress | 0 | Need to submit update — currently "Not started" |
| Sarvam products | 0 | Need to submit update with GitHub repo |
| Build streak | 5 | 1 day done |
| Languages/Live/Demo/README | 0 | Need live backend + demo video |
| Project score | 0 | Not scored yet |
| Posts | 20 | 5 posts approved |
| Product feedback | 0 | Form submitted but pending |
| **Total** | **25** | |

---

## What to do DAILY to maximize score

1. **Commit to GitHub every day** (Dec 25–29) → streak points
2. **Post on X daily** (up to 5 posts) → 4 pts each → submit via form
3. **Fill daily update form** on hackathon page with progress
4. **Move progress stage**: Started → Building → Shipped ASAP

---

## Sarvam Products Used (Current)
| # | Product | Feature | Points |
|---|---------|---------|--------|
| 1 | Saaras v4 | Voice expense entry STT | 10 |
| 2 | Dictate | Agent question STT | 10 |
| 3 | Bulbul v4-flash | Agent TTS answers | 10 |
| 4 | Token Factory | sarvam-105b-conversations for agent | 5 |
| 5 | Sarvam 105B | Agent Q&A | 5 |
| 6 | Mayura | Multilingual translation | 5 |
| 7 | Document AI | Receipt scanner | 5 |
| 8 | Sarvam Prism | Health score + validator + router | 5 |
| **Total** | | | **55** |

### Pending Products
| Product | Plan | Points |
|---------|------|--------|
| Voice Agents | Guardian Agent | +5 |
| Content Studio | Multilingual report | +5 |
| Cowork | Finance Chief of Staff (limited access) | +5 |

---

## Languages Supported (2 pts each, max 10 languages = 20 pts)
- Hindi (hi-IN)
- Tamil (ta-IN)
- Telugu (te-IN)
- Malayalam (ml-IN)
- Kannada (kn-IN)
- Bengali (bn-IN)
- Gujarati (gu-IN)
- Marathi (mr-IN)
- Punjabi (pa-IN)
- English (en-IN)

**= 10 languages × 2 pts = 20 pts**

---

## Tech Stack
- **Frontend:** Vite + TanStack Router + React 19 + Radix UI + Tailwind + Framer Motion (port 8080)
- **Backend:** FastAPI Python (port 8000)
- **LLM Extraction:** Gemini 2.5 Flash
- **Agent LLM:** Sarvam 105B Conversations (Token Factory)
- **Storage:** localStorage (frontend) + JSON files (backend)
- **Deployment:** Vercel (frontend landing) + Railway/Render (backend — pending)

---

## Remaining Tasks
- [ ] Deploy backend to Railway or Render
- [ ] Deploy real Vite frontend to Vercel
- [ ] Record demo video
- [ ] Write proper README with setup steps
- [ ] Submit final update (Shipped stage = 50 pts)
- [ ] Post daily on X (4 pts each)
- [ ] Commit to GitHub daily
- [ ] Add Voice Agents feature
- [ ] Add Content Studio feature
- [ ] Request Cowork access on Discord
