<div align="center">

# Zubaan

### ज़ुबान · ಮಾತು · சொல் · మాట

**A spoken promise, kept.**

Voice-first work agreements for India's domestic workers and the households they work for,<br/>in whichever language each person thinks in.

**[▶ Walk into the story](https://zubaan-voice.vercel.app)** &nbsp;·&nbsp; **[Skip straight to the live demo](https://zubaan-voice.vercel.app/?app=1)**

*No sign-up. Tap **Talk as Kamla** and say “kal main nahi aaungi”.*

</div>

---

## Two people. One promise. Two memories.

It's a Monday morning in Bengaluru *(a fictional scene, the same one the demo uses)*. Kamla stands at Mrs Sharma's door and they agree the job the way millions of Indians do: out loud, in a minute, in two languages.

> **Mrs Sharma** (हिन्दी): *“Kamla ji, subah 7 se 10, ₹6,000 mahina, Sunday chhutti, do paid leave.”*
>
> **Kamla** (ಕನ್ನಡ): *“Tingala sambala aaru saavira, bhanuvara raje, naalku raje.”*

Both nod. Both walk away certain.

Three months later it's payday. Kamla took four days off. Mrs Sharma remembers *two* paid leaves; Kamla remembers *four*. Nobody is lying. Two people heard two different things, and nothing was written down because neither of them would have signed a paper contract anyway.

Kamla usually loses that argument. She has less power, and there's no record.

**Zubaan is that record.** Each person says the deal in their own language, hears it read back in their own language, and approves it with their own voice. When the two of them remember it differently, Zubaan catches it *before* it becomes a fight over money.

![Payday explained: ₹6,000 salary, one extra leave deducted, a disputed day left out, ₹5,800 undisputed](docs/payday-v2.jpg)

---

## Try it in 60 seconds

1. Open **[zubaan-voice.vercel.app](https://zubaan-voice.vercel.app)** and scroll through the story, or hit **Enter the live demo**.
2. Tap **Talk as Kamla**.
3. Tap the mic, or type any of these:

| Say this | What happens |
| --- | --- |
| `kal main nahi aaungi` | Reads back “छुट्टी, *(tomorrow’s date)*, Mrs Sharma के साथ” in Hindi and waits for a “haan” |
| `मार्च की तनख्वाह बताओ` | ₹5,800, line by line, with the disputed day left out |
| `ನಾಳೆ ರಜೆ ಬೇಕು` | The same day off, in Kannada |
| `naalai leevu venum` · `రేపు సెలవు కావాలి` | Tamil and Telugu work the same way |
| `2 hazaar advance chahiye` | Logs an advance of ₹2,000 for Mrs Sharma to confirm |
| `I disagree` (as Mrs Sharma) | Asks for her side, then keeps both people's words side by side |

Switch sides by saying **“switch to employer”**. Everything in the demo is fictional and stays in your browser.

---

## What makes it different

### 🗣 Speak the way you actually speak
Hindi, Kannada, Tamil, Telugu and English, in native script **or** romanized: *“kal nahi aaungi”*, *“naale barolla”*, *“repu selavu kavali”*. Zubaan answers in whichever language you used. You never pick from a menu.

### 👂 Each person hears the deal for themselves
Every term is read back to each person separately, in their own language. Each approves it independently, from their own account. The server rejects any attempt to approve on someone else's behalf.

### ⚖️ Mismatches are caught, not settled
When Kamla heard 4 leaves and Mrs Sharma said 2, Zubaan doesn't pick a winner. It shows both values side by side until the two of them agree on one, for example 3, and both approve again.

### 🧮 The AI never touches the money
Language models only interpret what people say. Pay is calculated by plain, tested TypeScript from the terms both people approved. A disputed day stays visible and is **left out** of pay. It's never quietly counted.

### 📜 Nothing gets overwritten
Every change makes a new sealed version that both people approve. The old version stays readable.

### 📱 Built for the phones people actually have
- Replies are read aloud, even when you type.
- Logging works offline and sends once the phone is back online.
- Invitations go out over WhatsApp.
- Near payday you get a nudge, plus a calendar reminder.
- The employer can open their own UPI app with the agreed amount filled in. Zubaan never handles the money itself.

---

## Under the hood

```mermaid
flowchart LR
  A["Voice or text<br/>5 languages, any script"] --> B["Speech to text<br/>Whisper Large V3 or browser"]
  B --> C{Understanding}
  C -->|cloud AI on| D["Groq LLM<br/>schema-checked JSON"]
  C -->|no keys| E["Rule parser<br/>Hinglish, romanized aware"]
  D --> F["Read-back in the<br/>speaker's language"]
  E --> F
  F -->|spoken “yes”| G[("API: auth, CSRF,<br/>ownership, revisions")]
  G --> H["Other person<br/>confirms or disputes"]
  G --> I["Payday maths<br/>TypeScript, no AI"]
```

| | |
| --- | --- |
| **App** | React 19 + TypeScript PWA (Vite), installable, works offline |
| **Story page** | Hand-built scroll story at [`/story/`](public/story/), with smooth scrolling (Lenis) and no framework |
| **API** | Express 5, Zod validation, Helmet, rate limits |
| **Data** | PostgreSQL in production, SQLite locally, both tested in CI |
| **Speech** | Groq Whisper Large V3, or the browser's own speech recognition; Sarvam Bulbul reads Indian-language replies aloud when the device has no voice for that language |
| **Understanding** | Groq-hosted LLM, with a stable fallback model and a deterministic rule parser when no key is set |
| **Security** | scrypt passwords, hashed HttpOnly sessions, CSRF tokens, single-use invitations bound to a username |

**The AI is boxed in.** It can propose a task (*“log leave on 2 Dec”*), but it can't:
- approve anything or grant consent
- move money or calculate pay
- touch the database or open URLs
- save anything without a read-back and a spoken “yes”

Ambiguous words like Hindi *parso*, which means both “day before yesterday” and “day after tomorrow”, are settled by the verb. If the verb doesn't settle it, Zubaan asks.

---

## By the numbers

| | |
| --- | --- |
| **187** | automated tests: pay rules, mismatches, sealed versions, security, data isolation between accounts, AI output validation, and language understanding |
| **72 / 72** | sample requests understood correctly by the rule parser across 6 language styles (`npm run eval`)* |
| **5** | languages, each in native script and romanized form |
| **0** | rupees ever handled by Zubaan |

<sub>*We wrote this set ourselves; it isn't recorded from real users. Treat it as a check that nothing regresses, not as field accuracy.</sub>

---

## Run it yourself (no keys needed)

```sh
npm ci && npm run build && npm start      # http://localhost:3001
```

```sh
docker compose up --build                 # tested with no .env and no keys
```

Without keys, everything works except cloud speech and AI understanding; requests then go through the rule parser. To turn on the smarter voice, set `GROQ_API_KEY` on the server (never as a `VITE_*` variable). See [.env.example](.env.example) and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

```sh
npm run check    # tests + TypeScript + production build
npm run eval     # language-understanding scorecard
```

---

## Built hands-free

Made for the **Scaler × Wispr Flow** hackathon, *India Runs on Voice*. [Wispr Flow](https://wisprflow.ai) works right inside the app: dictate into the request box in any language, and it goes through the same path as speech.

**Team:** Nilay Srivastava · Shreya

---

## Honest limits

- Zubaan is a shared record of what two people understood. It isn't a legal contract or an identity check.
- The Hindi, Kannada, Tamil and Telugu text still needs review by native speakers. Accuracy in noisy rooms on real phones is still untested.
- Spoken replies depend on the voices installed on the device.
- No money moves through Zubaan. A payment is whatever the worker reports receiving.

## What's next

- **WhatsApp voice notes, both ways**, so nobody needs to install an app
- **Phone number + OTP sign-in**
- **Bengali and Odia**
- **A gentle minimum-wage check**, once the official rates for domestic work are confirmed

<div align="center">
<br/>

*Two voices. One promise. Nobody left out.*

</div>

More: [AI integration](docs/AI-INTEGRATION.md) · [Voice experience](docs/VOICE-EXPERIENCE.md) · [Demo walkthrough](docs/DEMO.md) · [Design system](design-system/zubaan/MASTER.md) · [Development notes](docs/dev/)
