# Zubaan

**A spoken promise, kept.** Voice-first work agreements for domestic workers and the households that employ them. Two people, two languages, one shared understanding.

A React + TypeScript PWA and Express/SQLite prototype based on the team's Zubaan product plan. Designed in warm ivory, forest green and saffron, with self-hosted Fraunces and DM Sans typography.

## Run locally

Requires Node 22.13+ (22.19 recommended) and npm.

```sh
npm ci
cp .env.example .env
npm run dev
```

Open http://127.0.0.1:5173. The API listens on port 3001. No API keys are needed for the conservative parser, manual entry, browser speech, local recordings, or payday calculations.

```sh
npm run check     # rules tests + TypeScript + production build
npm run build
npm start         # serves built UI and API on http://localhost:3001
```

Or run `docker compose up --build`, then open http://localhost:3001. SQLite receipt storage persists in a named volume. HTTPS is required for microphone access outside localhost. Docker configuration is provided; see validation notes below for what was actually tested.

## What works

- Two-party recording consent, names and separate speaking turns.
- Browser speech recognition, MediaRecorder clips in IndexedDB, text/Wispr Flow fallback.
- Conservative explicit-term extraction; optional server-side AI extraction adapter.
- Per-person, per-term confirmation; mismatch resolution; both final approvals before sealing.
- Immutable versions and fresh approvals for revisions.
- Pending daily logs, confirmation by the other selected role, disputes excluded from pay.
- Deterministic pay with half-days, weekly-off exclusion, explicit deduction/extra-work rules and advances.
- Full/partial/not-received payment reports and monthly income timeline.
- Export, replay, original recorded clips, read-only receipt sharing and owner revocation.
- Responsive 360px+ app layout, cached offline shell, local draft recovery, reduced motion and keyboard-accessible dialogs.

## Voice / AI setup

All keys remain in the server environment. Never put keys in `VITE_*` variables or commit `.env`.

| Variable           | Purpose                                                                    |
| ------------------ | -------------------------------------------------------------------------- |
| `SARVAM_API_KEY`   | Enables server transcription. Optional.                                    |
| `SARVAM_STT_MODEL` | Defaults to `saaras:v4`.                                                   |
| `LLM_API_KEY`      | Enables JSON term extraction from transcripts. Optional.                   |
| `LLM_BASE_URL`     | OpenAI-compatible `/v1` base URL. Defaults to `https://api.openai.com/v1`. |
| `LLM_MODEL`        | JSON-capable model. Defaults to `gpt-4.1-mini`; change for your provider.  |
| `PORT`             | Server port, default 3001.                                                 |
| `DATA_DIR`         | Persistent SQLite directory, default `./data`.                             |

The Sarvam adapter uses [the official transcription API](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe): multipart `file`, `model`, `language_code`, `mode=transcribe`, and the `api-subscription-key` header. The adapter requires your key and has **not** been verified against a paid/live Sarvam account. The LLM adapter is also key-dependent and unverified live. Provider errors fall back to the conservative parser/text entry.

Without an LLM key, the deliberately limited parser supports explicit phrases such as “salary 6000”, “2 paid leaves”, “deduct 200”, “extra work 150”, “payday 5”, “Sunday off”, and “from 7 to 10”. It is not general natural-language understanding. All extracted or manually corrected values remain unconfirmed until both people approve them.

The UI accurately discloses whether cloud speech is configured. Browser speech availability depends on the browser. TTS uses installed device voices; matching voices may be absent. Hindi/Kannada translations require native-speaker review. Navigation and key read-backs are multilingual; operational UI labels are not all translated yet.

## Architecture

```mermaid
flowchart LR
  U[Two participants] --> UI[React PWA]
  UI --> LOCAL[LocalStorage drafts and records]
  UI --> AUDIO[IndexedDB original audio]
  UI --> WEB[Browser speech / device TTS]
  UI --> API[Express API]
  API --> STT[Sarvam STT when configured]
  API --> AI[JSON extraction provider when configured]
  API --> SQL[SQLite read-only receipt snapshots]
  UI --> RULES[Deterministic TypeScript rules]
```

`src/lib/rules.ts` owns equality, sealing and payday. AI never calculates pay or grants approval. `src/components/PromiseFlow.tsx` owns the five-stage agreement flow. `server/index.ts` validates shared receipts again before storing them. Shared links use random bearer keys in the fragment, with only hashes in SQLite; receipt responses are `no-store`.

## Privacy and prototype limits

This is a **shared record, not a legal contract**. Role selection on a shared device is not authentication. A link is accessible to anyone holding it. No identity or biometric verification is claimed. Shared snapshots omit audio and daily logs, but contain names and agreed terms; users must explicitly choose to create a link. Audio stays on device, except speech-provider processing when used. Browser recognition may send audio to its browser vendor. Clearing browser data removes local records and recordings; export first.

Drafts and records are local to one browser; there is no authenticated multi-device edit sync. Production deployment requires a persistent server disk or a proper database, authentication, backup/recovery, abuse controls, encryption and a reviewed retention policy. The app has a rate limit, input validation, security headers and hashed receipt capabilities; those are not a claim of production readiness.

Pay is selected by the version effective for a month. Daily prorating, partial-month employment, overtime duration rules, withholding, statutory compliance and retroactive corrections are not automated. Disputed/pending items remain separate and make the figure provisional. This is not financial or legal advice.

## Demo and product detail

- [Product review and scope decisions](docs/PRODUCT-REVIEW.md)
- [Two-minute demo walkthrough](docs/DEMO.md)
- [Design system](design-system/zubaan/MASTER.md)

Kamla/Mrs Sharma data is fictional and labelled Demo. Seeded approvals have no real voice clips. Creating your own promise records real clips only when you actually record and accept speech. Tapped approvals do not fabricate audio.

## Validation

`npm run check` runs 27 deterministic and API tests covering the 5800 demo calculation, missing rules, missing salary, fractional advances, half-days, weekly offs, duplicate dates, pending/disputed exclusion, mismatches, fresh approvals, immutable history, effective versions, number normalisation and conservative extraction. Browser QA covers the two-person text fallback flow, mismatch resolution, saved receipt, daily log/other-role confirmation, and responsive layouts. The production app shell also loaded successfully after the local server was stopped. Receipt API tests cover validation, bearer access, no-store responses, and owner-only revocation. Live microphone recognition, cloud API calls, Docker execution and real low-end phones are not claimed as tested unless documented in the final delivery.

No hackathon submissions are performed by this app or repository setup. Verify the event's common Round 2 problem statement before submission.

## Interface preview

![Zubaan desktop workspace](docs/desktop.jpg)

[Mobile preview](docs/mobile.jpg)
