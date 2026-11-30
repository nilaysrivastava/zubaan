# Free-tier AI integration

## Selected stack

Groq Free plan, one server-side `GROQ_API_KEY`:

- `openai/gpt-oss-120b`: task/slot understanding for Hindi, Hinglish, Kannada and English; explicit deal-term extraction. JSON is validated, not trusted as an executable command.
- `whisper-large-v3`: multilingual turn transcription. Selected over Turbo for error-sensitive multilingual capture following the provider documentation.
- Device speech synthesis for playback: no extra paid account. Hindi/Kannada voice availability depends on the device. Groq's currently documented TTS choices are English and Arabic, so they do not solve this app's native-language playback requirement.

The provider's published free limits at verification include 30 requests/minute and 200k tokens/day for GPT-OSS 120B; Whisper has 20 requests/minute and 28,800 audio seconds/day. These are organization limits, not per Zubaan user. They can change; the account Limits page is authoritative. Stay on Free without a payment method. The app adds a 24/minute authenticated-user limit on AI routes and falls back when the provider is unavailable; this is evaluation capacity, not a production SLA.

Wispr Flow Pro remains useful as keyboard dictation into the text box. Wispr's API documentation currently says it is not offering API access to new partners. The subscription is not used as an embedded API entitlement.

Sources: [models](https://console.groq.com/docs/models), [limits](https://console.groq.com/docs/rate-limits), [speech](https://console.groq.com/docs/speech-to-text), [Wispr API status](https://api-docs.wisprflow.ai/introduction).

## Boundaries and consent

Cloud AI is opt-in per session. The public demo can use a separate AI-only scope (12 requests/minute per IP; 120 shared requests/day per running instance; 2 MB audio turns), while its fictional records stay in the browser. This header is not authentication and never grants private record access. No database identity or tools are exposed through the demo scope. Without a configured key or when its allowance is used, the keyless demo retains typed commands/manual controls. Enabling cloud AI sends request audio, request text and supplied deal terms to the configured provider. Full private records, partner usernames and passwords are not included in AI understanding context. A generic current-question category is sent for follow-ups. Audio uploads are memory-only in the conversation and are not stored by this route. Provider processing policies still apply. The detailed records UI retains its separately consented original clip feature.

The model cannot return approval, consent, dispute, database IDs, executable commands or arbitrary URLs. Raw yes/no and approval/review/identity flows bypass the model. Unknown output loses all proposed slots. Dates/amounts are checked against schemas. Every mutation still requires explicit read-back confirmation and passes the existing server authentication, CSRF, revision, ownership and independent-approval checks. Pay arithmetic remains deterministic. AI has no database tools.

Cloud recording uses MediaRecorder with a visible manual finish control, 2.2-second silence detection after at least 400 ms of detected voice, and a 29-second cap. It does not stop a quiet turn after seven seconds. The AudioContext is resumed during the user’s click before asynchronous microphone permission; it is reused for that session and closed on stop. Embedded browser speech failures offer an explicit Groq alternative. Mic tracks stop before upload and playback. Stop, visibility change and unmount cancel the capture/upload; stale callbacks cannot submit another turn. A noisy environment can prevent silence detection, so the time cap remains. Empty/high-no-speech transcriptions are rejected. Model or network failures remain visible, with browser speech/text/manual alternatives.

No additional package or paid resource was added. Keys are merged into Render environment variables; never set `VITE_GROQ_API_KEY`, commit a key, or expose it through API responses.

## Validation and limits

Automated checks include schema rejection of arbitrary actions/IDs, unknown-slot removal, approval-state bypass, auth/CSRF/consent checks and provider failure handling, alongside the existing record/pay tests. A live provider test interpreted a Hinglish leave, an English advance amount in words, a pay question, an out-of-scope approval/transfer instruction and an ambiguous date request. Whisper transcribed a synthetic English fixture. These examples are not a multilingual accuracy benchmark or evidence of real-device microphone testing. Native-speaker, accented/noisy audio and mobile microphone trials remain outstanding.

This is a bounded AI-assisted work-record agent. It does not claim unrestricted autonomous action, guaranteed accuracy, offline cloud speech, or universal native-language playback.

Deployed verification passed all 115 automated tests and GitHub CI. The live Vercel → Render → Groq path passed authenticated Hinglish interpretation, unknown-date slot removal, synthetic English Whisper upload and AI term extraction. In the live browser, the Hinglish request produced an explicit 1 December read-back and saved only after a raw confirmation, remaining pending for the partner. The microphone itself was not activated during automated UI testing.

The final audit repaired the user's embedded-browser speech failure by offering Groq explicitly in the public demo as well as private accounts. The user subsequently confirmed the microphone flow works in the in-app browser. This is a functional device check, not a general accuracy benchmark.

## Context upgrade

Default understanding and reply phrasing now use `qwen/qwen3.8-27b` on the existing Groq free-tier key, in instruct mode. This is a preview model. Understanding receives six bounded recent turns, the actual current question and the active task summary. Full records are not sent.

A dedicated status action answers from the last saved leave/entry, or asks which date when ambiguous. It never opens agreement terms for a leave-status question. Informational reply phrasing masks names and numbers in the browser; invented/duplicated placeholders, new numbers/URLs and loss of the pending-state distinction are rejected. Approval prompts remain deterministic. Stale phrasing responses cannot overwrite newer turns; speech is dispatched only after phrasing completes, with the canonical answer as fallback.

Live fictional Qwen checks covered the reported leave → status case, an amount follow-up retaining advance context, and concise English/Hindi pending replies. Tests cover status routing and protected reply facts. Gemini unpaid services were excluded because their terms prohibit sensitive/personal input.
