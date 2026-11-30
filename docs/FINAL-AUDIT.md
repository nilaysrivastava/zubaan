# Final release audit — 30 November 2026 IST

## Passed

- 115 automated checks: account/session/CSRF protections, private access, independent approvals, deterministic pay, stale revisions, receipt capabilities, conservative parsing, AI schema/consent boundaries and microphone lifecycle.
- Production TypeScript and Vite build.
- npm dependency audit: zero known vulnerabilities at this check.
- Live PostgreSQL workflow: synthetic sign-up/login/logout, private invitations, independent approvals/sealing, confirmed/disputed logs, 5800 payday, export and read-only receipt.
- Additional live checks: read token cannot revoke, owner token revokes; consented private audio is replayable by the other participant, anonymous reads denied, opposite-role writes denied, export preserves exact audio bytes; old sealed version survives a revision.
- Live Groq requests: Hinglish leave, number-word advance, ambiguous date, synthetic English Whisper and validated term extraction.
- Isolated keyless production runtime with the final Docker stage's application file layout: starts with SQLite, serves HTML, exposes no private records, does not require provider keys.

## Defects corrected in this audit

The in-app browser's built-in SpeechRecognition service failed to connect in the user's test. The previous public demo depended on it. The default microphone flow now offers Groq speech explicitly, including an AI-only shared demo scope with separate quotas. It never grants private-record access. A manual finish-speaking button, longer silence pause, accurate opening/transcribing states and audio initialization during a user gesture improve capture control. No seven-second quiet cutoff remains. A late native recognizer event cannot cancel a newer turn's timer.

Session restoration avoids flashing the sign-in form for a known private session while leaving the keyless demo immediately accessible to first-time visitors. Sign-in/sign-up cannot be switched or replaced by a demo login mid-request. Password length matches the server cap. Private AI limits support conversational turns. Docker Compose forwards the optional Groq variables and Docker build context excludes secret environment files and Vercel metadata.

The test launcher explicitly uses the test environment even when a build host sets NODE_ENV=production; production builds and runtime retain their own environment.

The frontend project is renamed to `zubaan-voice`; its intended public URL is https://zubaan-voice.vercel.app.

## Verification boundaries

After deployment, the user retested the Groq voice flow in the in-app browser and confirmed: “Voice now works.” This verifies the reported embedded-browser failure is resolved on that device; it is not a cross-device accuracy benchmark. Mocked capture lifecycle tests and synthetic provider audio are not device/noisy-room accuracy tests. Native Hindi/Kannada voice availability and translation review remain outstanding. Unsupported device playback has an on-screen fallback.

Docker CLI/engine is unavailable locally; the actual container image build was not executed here. The isolated production file-layout smoke check is narrower evidence.

Automatic password recovery is not implemented. Free API compute may sleep; cloud AI has provider and application quotas. The current free PostgreSQL database expires on 30 December 2026 IST, so long-term migration is still required. These constraints prevent any honest promise of “no shortcomings.”
