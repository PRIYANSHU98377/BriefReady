# BriefReady

**Paste a vague client message. Get a clear brief, the client's own words as proof, and the exact questions to ask. Nothing is invented.**

Built for the TryHackingMe / Google BuildX hackathon - Round 2: The Build.
Team: **ProtoBusters** (Team Leader: Priyanshu Kumar)

## The problem
Freelancers and small teams get requests like *"build a modern website quickly"*. Pages, features, deadline, budget and "done" are never defined, so the builder guesses and the project ends in rework and disputes.

## What it does
1. Paste a client's chat or email.
2. **Gemini AI** proposes requirements, each with an **exact quote** from the message.
3. A **quote verifier** (our code) rejects any item whose quote is not really in the message.
4. A **rules layer** flags vague words (modern, simple, ASAP, flexible, jaldi, badiya ...) and can only make results *more* cautious.
5. Every item is labelled **Confirmed / Unclear / Missing**, with a **Brief Readiness Score (0-100)**.
6. You get prioritised **client questions**, a **ready-to-send message** (Friendly / Formal / Hinglish) and an **editable brief** (copy, download .md, print).

## Features shipped in this build
- Paste input + 5 sample requests (including Hinglish and a well-specified one)
- Gemini structured-JSON extraction + quote verification + rejection counter shown in the UI
- Click-to-highlight: select any row or vague word to see it in the client's message
- Brief Readiness Score with per-area breakdown
- Vague-term detector (about 70 English and Hinglish phrases)
- Prioritised questions with checkboxes, one-click Copy questions, tone selector, optional client name, one-click Copy message
- Editable brief, Markdown download, print-to-PDF
- Light / Dark mode toggle (persisted in `localStorage`) and 3-step empty-state guide
- **Offline fallback:** if there is no API key or the AI call fails, the rules engine still produces a full result (clearly labelled "Offline rules mode")
- Privacy: messages are processed in memory only; no database, no logging of content
- Basic rate limiting, input limits, responsive layout (44px+ mobile tap targets), keyboard-accessible tables

## Architecture

```mermaid
flowchart LR
  U[User pastes client message] --> API[POST /api/analyze]
  API --> K{GEMINI_API_KEY set?}
  K -- Yes --> G[Gemini REST JSON Schema]
  G --> V[Quote Verifier: exact match in text]
  V --> R[Rules Layer: vague terms + baseline]
  K -- No --> R
  R --> B[Score + Questions + Editable Brief]
```

## What changed since Round 1
- Added **Brief Readiness Score (0–100)** with per-area progress bars.
- Added **offline rules fallback** so the app works reliably even without an API key or if Gemini is unavailable.
- Built **click-to-highlight** and **Markdown / Print-to-PDF export** ahead of Round 3.
- Refined rule detection after testing 13 real-world messages (`docs/TEST_RESULTS.md`), including `"Budget is open"`, `"pricing"`, and preventing `"and more"` false positives.

## Known limitations
- English first; Hinglish is dictionary-based.
- Offline mode is keyword/regex-based and less nuanced than AI mode.
- Messages over 5,000 characters are rejected; no history is saved (in-memory only).

## Tech stack
Next.js 14 (App Router) - React 18 - TypeScript - Gemini API (REST, structured output) - plain CSS. No database.

```
app/page.tsx            UI (paste, results, highlights, questions, brief)
app/api/analyze         POST endpoint: validation, rate limit, calls analyze()
lib/gemini.ts           Gemini REST call with JSON schema + system prompt
lib/analyze.ts          Orchestrator: AI proposals -> quote verification -> rules -> score
lib/verify.ts           Quote locator (normalises case, spaces, curly quotes)
lib/rules.ts            Deterministic extractor (also the offline fallback)
lib/vagueTerms.ts       Vague-term dictionary and detector
lib/brief.ts            Questions, readiness score, brief and message builders
tests/core.test.ts      Unit tests (verifier, rules, anti-hallucination, fallback)
```

## Run locally
```bash
npm install
cp .env.example .env.local     # then paste your GEMINI_API_KEY (free key: https://aistudio.google.com/apikey)
npm run dev                    # http://localhost:3000
npm test                       # 12 unit tests
npm run build                  # production build check
```
Without a key the app still works in offline rules mode.

## Deploy (Vercel)
Import the GitHub repo in Vercel, add environment variables `GEMINI_API_KEY` and (optionally) `GEMINI_MODEL`, then deploy. Check `/api/health` to see which engine is active.

## Responsible design
- The model only *proposes*; code *verifies*. Unverifiable items are rejected, never shown as confirmed.
- Unknowns appear as "To be confirmed" with a question, never as guesses.
- The client message is passed to the model as data, not instructions (prompt-injection safe by design, and output is schema-validated).
- Everything is editable; nothing is sent automatically.
- Known limits: English first, Hinglish is dictionary-based; very long messages (over 5,000 characters) are rejected; offline mode is keyword-based and less nuanced than AI mode.

## AI assistance disclosure
Generative AI (Claude, and Antigravity/Gemini during development) was used to help design and write parts of this code, and Gemini powers the runtime extraction. All code was reviewed, tested and is understood by the team.
Third-party: Next.js, React, TypeScript, tsx (MIT). No external datasets.

## Round 3 commitments
1. **Reply-merge** - paste the client's answers and the brief updates statuses automatically.
2. **Project-type templates** - tuned question sets for website, logo, app, video.
3. **Hindi/Hinglish output + shareable client summary.**

## Team contributions
| Member | Contribution |
|---|---|
| Priyanshu Kumar (Team Leader) | Product plan, workflow, question logic, testing, documentation, deployment |
| [Member 2] | [fill in] |
| [Member 3] | [fill in] |
| [Member 4] | [fill in] |

## License
MIT
