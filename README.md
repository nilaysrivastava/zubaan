# Zubaan · ज़ुबान · ಮಾತು

**A spoken promise, kept.** Voice-first work agreements between domestic workers and the households they work for, in the language each person thinks in.

**[Try the live demo →](https://zubaan-voice.vercel.app)** No sign-up needed. Tap **Talk as Kamla** and say *“kal main nahi aaungi”*.

![Payday explained: ₹6,000 salary, one extra leave deducted, a disputed day left out, ₹5,800 undisputed](docs/payday-v2.jpg)

## The problem

India has millions of domestic workers. Almost none of them have anything in writing. The deal is spoken once, at the door: *“6,000 a month, Sundays off, two leaves.”* Months later, two people remember two different things. Was it two leaves or four? Does a half day count? Was the advance already cut? The person with less power usually loses that argument.

Paper contracts don't fix this. Many workers can't read them, the two people often speak different languages, and a form feels like a legal threat. They already have a voice. What's missing is a **shared memory** that both of them heard and agreed to.

## What Zubaan does

1. **Each person speaks the deal in their own language.** Kamla speaks Kannada and Mrs Sharma speaks Hindi. Zubaan pulls out each term: pay, hours, days off, paid leaves, deduction, extra-work rate, payday.
2. **Each term is read back to each person separately,** and each one approves it on their own. If they disagree (Kamla heard 4 leaves, Mrs Sharma said 2), Zubaan shows the difference so they can settle it, for example on 3. Nobody can approve for the other person; the server rejects forged approvals.
3. **Daily life is logged by voice.** *“Kal nahi aaungi”*, *“2 hazaar advance chahiye”*, *“extra kaam kiya”*. The other person confirms or disputes each entry, and a dispute keeps both people's own words side by side. With no connection, a day off or advance waits on the phone and is sent when it's back online.
4. **Payday is explained, rupee by rupee.** Code, not the AI, calculates pay from the agreed terms. Disputed days are left out and clearly marked, never assumed. The employer can open their own UPI app with the amount filled in; Zubaan never touches the money. Zubaan reminds both people near payday, and either can add a monthly payday reminder to their phone calendar.
5. **Invitations go out on WhatsApp,** where workers and households already talk.

### Why it's different
- **Two voices, equal say.** Each person consents, speaks and approves separately, on their own account.
- **The AI never decides.** It only interprets requests. It can't approve, calculate money, or save anything without a spoken “yes” after a read-back.
- **Built for how India speaks.** Hindi, Kannada, Tamil, Telugu and English, typed or spoken, in native script *or* romanized Hinglish. Replies follow the language you used.
- **Nothing is hidden.** Every change creates a new sealed version, and both people re-approve it.

## How it works

```mermaid
flowchart LR
  A[Voice or text<br/>Hindi · Kannada · English] --> B[Speech to text<br/>Whisper Large V3 or browser]
  B --> C{Understanding}
  C -->|AI on| D[Groq LLM<br/>schema-validated JSON]
  C -->|keyless| E[Rule parser<br/>Hinglish aware]
  D --> F[Read-back<br/>in the speaker's language]
  E --> F
  F -->|spoken “yes”| G[(Server: auth, CSRF,<br/>ownership, revisions)]
  G --> H[Partner confirms<br/>or disputes]
  G --> I[Deterministic payday<br/>TypeScript, no AI]
```

| Layer | Choice |
| --- | --- |
| App | React 19 + TypeScript PWA (Vite), installable, offline shell |
| API | Express 5, Zod validation, Helmet, rate limits |
| Data | PostgreSQL in production (Render), SQLite locally |
| Speech | Groq Whisper Large V3 (multilingual) or browser speech; replies are read aloud by the device, or by Sarvam Bulbul when the device has no Hindi/Kannada voice |
| Understanding | Groq-hosted LLM with JSON-schema checks, an automatic fallback to a stable model, and a rule parser when no key is set |
| Security | scrypt passwords, hashed HttpOnly session tokens, CSRF, username-bound single-use invitations |

## Try it

| | |
| --- | --- |
| Live demo | https://zubaan-voice.vercel.app |
| Demo accounts | Tap **Talk as Kamla** (worker) or **Talk as Mrs Sharma** (employer). Credentials are under “Demo usernames and password”. |
| Things to say | “kal main nahi aaungi” · “मार्च की तनख्वाह बताओ” · “ನಾಳೆ ರಜೆ ಬೇಕು” · “I received 5000” · “make a new promise” |

The demo uses fictional data that stays in your browser. Its smarter voice (Groq) is on by default and can be turned off in one tap; private accounts are always opt-in. The full walkthrough is in [docs/DEMO.md](docs/DEMO.md).

## Run it locally (no keys needed)

Node 22.13 or newer (below 23):

```sh
npm ci
npm run build
npm start
```

Open http://localhost:3001. Or use Docker:

```sh
docker compose up --build
```

Tested on 30 November 2026 with no `.env` and no keys: the image builds (running all 152 tests during the build), starts on port 3001 with local SQLite, and the public demo works.

Without keys, everything works except cloud speech and AI understanding: typed or browser-speech requests go through the rule parser. To enable the smarter voice, set `GROQ_API_KEY` (server-only, never `VITE_*`). See [.env.example](.env.example) for all options and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for hosting.

`npm run eval` scores request understanding on [72 sample requests](eval/utterances.json) in Hinglish, Hindi, Kannada, Tamil, Telugu and English (the rule parser currently gets all 72; `npm run eval -- --ai` scores the cloud model). The set was written by us, not recorded from real users, so treat it as a regression check rather than a field accuracy figure.

`npm run check` runs the tests (Vitest), the TypeScript check and the production build. The tests cover pay rules, mismatched terms, sealed versions, account and session security, CSRF, data isolation between accounts, forged approvals, AI output validation and Hinglish/Kannada understanding.

## Wispr Flow

[Wispr Flow](https://wisprflow.ai) works inside the app: dictate into the request box in any language and it goes through the same task controller as speech.

## Limits

- It's a shared record of what two people understood, not a legal contract or identity check.
- Native-speaker review of the Hindi and Kannada text, and accuracy testing on noisy phones, are still to do.
- Spoken replies depend on the voices installed on the device; Kannada voices are often missing.
- No real money moves. Payments are what the worker reports receiving.

More detail: [AI integration](docs/AI-INTEGRATION.md) · [Voice experience](docs/VOICE-EXPERIENCE.md) · [Design system](design-system/zubaan/MASTER.md) · [Development notes](docs/dev/)

## Roadmap

- WhatsApp voice notes in and out, not just invitations
- Phone number + OTP sign-in
- Bengali and Odia
- Voice-confirmed receipt of payment
- A gentle check against the state's minimum wage for domestic work, once official rates are confirmed
