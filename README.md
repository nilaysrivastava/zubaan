# Zubaan

**A spoken promise, kept.** Voice-first work agreements between domestic workers and households. Two languages, independent approvals, one shared understanding.

React/TypeScript PWA, Express API and PostgreSQL. Warm ivory, forest green and saffron; self-hosted Fraunces and DM Sans. See [upgrade review](docs/UPGRADE-REVIEW.md) for priorities and hackathon deliverables.

Live demo: https://zubaan-voice.vercel.app

The frontend and private-account API are live. Signup/login, independent approvals and persistent PostgreSQL records have been verified through the Vercel frontend. API: https://zubaan-api-nilay.onrender.com. Public source: https://github.com/nilaysrivastava/zubaan.

## A conversation as the interface

After sign-in, Zubaan opens a focused voice workspace. Tap the microphone once to start a conversation; replies can alternate with listening automatically. Say “I am not coming tomorrow”, “explain my pay”, “I received 5000”, or “make a new promise”. The assistant asks for missing details and reads back important changes before saving. Say “yes”, “cancel”, “repeat”, or “stop listening”.

Explore records keeps the complete original interface available, with Back to voice for returning. Typed requests, buttons and Wispr Flow use the same task controller. Public demo cards now enter with one click. See [the voice experience design and boundaries](docs/VOICE-EXPERIENCE.md).

This is a task-focused conversational controller, not an unrestricted general-purpose AI. Browser speech support and installed voices vary. The user confirmed the repaired Groq microphone flow works in the in-app browser; broader device/noisy-room accuracy testing remains outstanding. This conversation transcribes requests without saving original voice clips. Original audio recording remains available in the records interface. Passwords stay in the secure sign-in form. Private accounts and the limited public demo can opt into Groq-hosted GPT-OSS 120B understanding and Whisper Large V3 transcription, using one server-side key on the provider Free plan. Device speech synthesis handles playback. See [AI integration](docs/AI-INTEGRATION.md).

## Try the demo

Public fictional accounts are shown on the sign-in screen:

| Username | Password | Role |
| --- | --- | --- |
| kamla_demo | VoiceDemo!2026 | Worker |
| sharma_demo | VoiceDemo!2026 | Employer |

Demo accounts open isolated browser data and cannot access private cloud records. The guided story shows the signature mismatch → agreement → disputed day → ₹5,800 payday sequence. These are fictional examples, not field results.

## Run without keys

Node 22.19+ recommended:

```sh
npm ci
npm run build
npm start
```

Open http://localhost:3001. No `.env` or secret keys are needed for the main screen and demo. For development use `npm run dev` and http://localhost:5173.

```sh
docker compose up --build
```

The exact `docker-compose.yml` publishes port 3001 and keeps local SQLite data in a named volume. It enables local account testing with non-Secure cookies for localhost only. Production uses HTTPS and Secure cookies. Docker execution has not been tested on this machine because Docker is unavailable.

## What is implemented

- Signup/login with private usernames and passwords; independent participant sessions.
- HttpOnly, SameSite, Secure production cookies, hashed session tokens, scrypt passwords, CSRF checks, input validation and rate limits.
- Participant-only PostgreSQL records and audio; no public database access or browser service keys.
- Username-bound invitations, seven-day expiry and single-use joining.
- Both participants consent, speak separately, review each populated term and finally approve. Server rejects forged counterpart approvals.
- Mismatch resolution, immutable sealed versions and fresh approvals after term changes.
- Opposite-party daily log confirmation, disputes excluded from pay, deterministic payday calculation and worker-reported receipts.
- Private cloud audio backups, account-scoped local caches, optimistic revisions, conflict recovery and JSON export.
- Responsive sign-in, multilingual read-back, Easy View, guided demo, printable receipts and expiring read-only links.
- Keyless conservative extraction, manual/Wispr text entry, browser speech and optional server speech/AI adapters.

## Hosting and configuration

Vercel can serve `dist`; Render runs the API and a private PostgreSQL database in Singapore. API requests are proxied through the frontend origin so session cookies remain same-origin. The server also serves the complete app independently.

| Variable | Use |
| --- | --- |
| DATABASE_URL | Server-only PostgreSQL connection; omit for local SQLite |
| DATABASE_SSL | true for externally hosted TLS databases; false for Render's private network |
| NODE_ENV | production for deployed servers |
| PORT | Default 3001; Render supplies its own |
| ALLOW_LOCAL_ACCOUNTS | Explicit opt-in for SQLite accounts; enabled outside production |
| SARVAM_API_KEY | Optional server transcription |
| SARVAM_STT_MODEL | Default saaras:v4 |
| LLM_API_KEY | Optional authenticated extraction |
| LLM_BASE_URL | OpenAI-compatible v1 endpoint |
| LLM_MODEL | Default gpt-4.1-mini |

Never commit `.env` or put secrets in `VITE_*` variables. Without PostgreSQL, production private signup fails closed while the demo remains usable. Free Render compute sleeps when idle. **The free database expires on 30 December 2026 IST. Export records and migrate PostgreSQL before expiry.** This is an evaluation deployment, not permanent free hosting. Existing Supabase projects were left unchanged because no free slot was available.

## Honest limits

A shared record of understanding, not a legal contract or verified identity. Username possession does not verify legal identity. There is no automated password recovery yet. Read-only receipt links reveal names and terms to anyone holding the link; create them deliberately. They expire after 30 days. Exported JSON is private and should be stored securely. Audio is sensitive and is accessible only to participants through authenticated endpoints. Browser speech may process audio through its vendor.

Without provider keys, extraction is a deliberately limited explicit-phrase parser. Unknown terms stay empty. AI never calculates pay or grants approval. Groq understanding and synthetic English transcription have been tested live; native-speaker translation quality and noisy-device speech accuracy remain unverified. TTS depends on available device voices. Full navigation translation and accessibility field testing remain future work.

No daily prorating, statutory payroll compliance, biometric verification, real money transfers or field-pilot results are claimed. Pending/disputed entries remain excluded and pay remains provisional where relevant.

## Validation and submission

`npm run check`: **121 passing tests**, TypeScript and production build. Tests cover deterministic rules, missing terms, mismatches, immutable approvals, account/session security, CSRF, private-data isolation, invitation binding/reuse, forged approvals, stale revisions and logout. Local tests use isolated SQLite. A separate live PostgreSQL check passed signup/session cookies, private data isolation, invitations, independent sealing, confirmed and disputed logs, server-calculated 5800 payday, exports, public receipts and logout through the Vercel proxy. The PostgreSQL JSONB key-order regression is covered by a dedicated test.

[Original product review](docs/PRODUCT-REVIEW.md) describes the earlier prototype; [upgrade review](docs/UPGRADE-REVIEW.md) supersedes its authentication/storage limitations. [Demo script](docs/DEMO.md) and [design system](design-system/zubaan/MASTER.md) are included.

Round 2 requires public GitHub source, a keyless Docker start, a text-readable pitch PDF and a public/unlisted YouTube video of at most three minutes. No final submission has been performed. The repository is public with the owner’s approval. The final event submission remains a user action.

Completed agent actions show their updated record, status and a direct link into the relevant household/section. Talk and Records share navigation; returning to Talk preserves the last result. Preferences and account controls are grouped in one dialog.
