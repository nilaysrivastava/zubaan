# Zubaan: a conversation as the interface

The [AI integration](AI-INTEGRATION.md) adds opt-in Groq understanding/transcription to this original keyless design. Its provider and validation notes supersede the earlier browser-only description below.

## Product decisions

The worker should not have to translate a need into menu names, forms and tabs. “I am not coming tomorrow” is a task; a dashboard of leave counters is not the task. The employer should hear only what needs their answer. Both should be able to inspect the underlying record whenever they want.

The new default after sign-in is one speaking control, a short invitation, three example requests and a priority strip. Each response replaces the current question; the recent transcript is available in a collapsed section. A typed request and visible choices run the same controller. Explore records opens the complete previous interface, and Back to voice returns to the conversation. Public receipt links remain read-only and keep their original route.

## Conversation behavior

| Request | Result |
| --- | --- |
| “Explain March pay” | Reads the deterministic result and shows its breakdown; unresolved entries stay out |
| “I am not coming tomorrow” | Reads the household, explicit date and pending status; saves only after yes |
| “Log a day off” | Asks which date; never silently uses today |
| “I took an advance” | Asks household/date/amount as needed, then reads back before saving |
| “I received 5000” | Worker-only payment report; asks before saving, never transfers money |
| “Confirm the entry” / “Dispute the entry” | Selects an opposite-party pending entry; never confirms the user's own entry |
| “Make a new promise” | Guides consent, private username invitation, deal capture, per-term read-back and final approval |
| “Continue my promise” | Resumes the open draft and this participant's next unanswered term |
| “Change my agreement” | Creates a revision; asks its effective month and requires fresh independent approvals |
| “Download my promise” / “Share my receipt” | Explains privacy consequences and asks before exporting or making a bearer link |
| “Cancel” / “Repeat” / “Stop listening” | Cancels an uncommitted action, repeats a reply, or ends the voice session |

Names, dates and amounts are shown as well as read aloud. Multiple matching households are a choice, not a guess. “Yes, but…” and interim recognition results cannot confirm an action. A changed server revision requires a fresh review. A timed-out save is not described as definitely failed; people are told to inspect the record before repeating it.

## Engineering boundaries

This is a task-focused conversational controller, with explicit supported intents and deterministic business rules. It is not an unrestricted general-purpose AI agent. Real account changes use the existing authenticated, CSRF-protected, revision-checked API and account-bound approval rules. The keyless demo uses the same domain rules on isolated fictional browser records. A role switch is available only in the labelled demo.

The browser Web Speech API handles recognition and device speech synthesis handles read-back. After an opt-in tap, replies can alternate with listening without another tap for every turn. Only final recognition results are dispatched; generation checks discard stopped recognizers' late callbacks. There is no always-on wake word. A new session needs a user gesture. Voice requests are transcribed; this conversation does not claim to save original audio clips. Original clip recording and replay remain available in the full records interface.

The optional existing extraction endpoint can assist deal-term extraction for real accounts when configured; the keyless conservative parser remains usable. No new paid service or model key was added. The routing vocabulary, Hindi/Kannada navigation and common phrases are intentionally limited. Some detailed transaction prompts remain English. Native-speaker review and live noisy-device microphone accuracy testing remain outstanding; do not claim universal or flawless voice-only support. Browser errors, absent voices and denied permission produce clear fallback text.

Browser speech compatibility and vendor processing behavior were checked against [MDN's SpeechRecognition documentation](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition). Do not claim offline speech recognition. Text and the cached app shell can work without a recognition connection; private cloud writes still require connectivity.

## Validation

91 tests cover existing security/pay rules plus voice intent negation, ambiguous dates/amounts/households, final vs interim speech, qualified yes, unchanged partner approvals, changed-term invalidation, consent, locked finals, demo revision continuity and income ownership. Browser testing exercises clarification → read-back → pending save, both demo participants' per-term/final agreement, sealing, records navigation, and responsive layouts. Browser testing with typed utterances validates the shared conversation controller; it is not evidence of real microphone accuracy.
