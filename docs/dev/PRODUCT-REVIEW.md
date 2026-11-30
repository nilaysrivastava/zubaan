> Historical review of the initial prototype. The implemented account security, cloud storage and current deployment are documented in [the upgrade review](UPGRADE-REVIEW.md) and [deployment status](../DEPLOYMENT.md).

# Product reading and implementation decisions

The supplied 23-page product plan defines a shared memory of a spoken agreement between a domestic worker and employer, with asymmetric power and potentially different languages. The core unit is not a document or a chat message: it is a term, understood and confirmed separately by two people.

## Protected principles

1. Each populated term must have the same value confirmed by both people.
2. Every confirmation is attached to a person, term, version, and timestamp.
3. Unsaid terms remain null and display “Not agreed”.
4. A revision starts with fresh consent and empty approvals; previous versions remain unchanged.
5. A disputed or pending daily entry does not affect calculations.
6. Pay is calculated by TypeScript, never by a language model.
7. The receipt is described as a shared record, never as a legal contract.

## Signature story

The plan's fictional Kamla/Sharma household is seeded explicitly as demo data. March pay is 6000, paid leave allowance 3, confirmed leave days 4, agreed deduction 200/day. A disputed extra-work day adds nothing. Result: 5800, displayed as provisional while the dispute remains. A new promise can reproduce “2 leaves vs 4 leaves”, propose 3, and obtain separate approvals.

## Added product value

- Recoverable local drafts and browser-local audio recordings.
- Detailed receipt exports, income exports, and immutable-version replay.
- Clearly disclosed speech modes and missing-device-voice states.
- Read-only receipt links with a random bearer key in the URL fragment, hashed on the server; owner revocation.
- A role handoff, rather than a silent “confirm for everyone” action.
- Self-hosted fonts, responsive app navigation, printable receipts, offline shell, large primary controls, keyboard focus and reduced-motion support.

## Scope boundaries and unresolved product questions

This is a working prototype, not production identity verification. Shared-device role selection is a trust handoff, not authentication. Links grant access to their holders; they do not verify that a holder is one of the parties. Cross-device editing/sync and authenticated separate-party signing need a later backend milestone. Local draft approvals are not fraud-resistant evidence.

Sarvam transcription and an OpenAI-compatible extraction adapter are implemented but require server environment keys. They are not represented as tested live integrations. Browser STT is provider-dependent; Kannada/Hindi playback requires installed voices. A native speaker must review all translated lines before real use. The entire interface is not fully translated: navigation, key speech prompts and term read-backs have three-language support, with English operational labels as fallback.

Real audio clips are recorded and replayable only when the person actually records and accepts them. Tapped approvals never pretend to be original “haan” recordings. Seed data has no real voices. There is no biometric verification.

This implementation deliberately avoids payment movement, legal claims, automatic dispute resolution, employment eligibility decisions, marketplace features, and unverifiable impact statistics.

Pay uses the version effective for the selected month, with no daily prorating or attendance inference. Revisions require an explicit effective work month and take effect from its first day; earlier months keep the previous version. The prototype does not prorate within a month. Repeated advance entries on one date are blocked by the UI; multiple genuine advances on the same day need a more detailed future ledger.

The plan mentions a shared Round 2 problem statement. Confirm eligibility against the actual Round 2 prompt before submitting this build; this repository does not submit anything to the event.

## Next milestones that strengthen the core

1. Separate authenticated accounts and party-specific invitations, secure conflict-aware sync, encrypted backups, and deletion propagation.
2. Native-reviewed prompts and deployed Indian-language TTS with voice quality checks.
3. Evidence-linked extraction (exact source span for every term), calibrated low-confidence handling and targeted retries.
4. Independent worker read-back on their own phone, without employer pressure.
5. Pilot measurements: read-back understanding by language/term, mismatches caught, full-payment agreement, and dispute resolution after replay. Targets must be reported as targets, not results.

## Implementation trace

| Plan area              | Current implementation                                                                         | Limit to verify before pilot                                                                               |
| ---------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Consent and names      | Separate consent, microphone gated by workflow, correction and read-back                       | Tap consent is recorded as a timestamp, not a fabricated consent audio clip                                |
| Capture and extraction | 29-second turns, original clips, conservative parser and optional cloud adapters               | Live cloud calls and code-mixed accuracy require keys and native-speaker testing                           |
| Term review            | Independent approval per person/term, differing values highlighted, explicit not-agreed option | Shared-device role selection relies on honest handoff                                                      |
| Receipt                | Sealed local versions, timestamps, original recorded final approvals, export                   | No biometric identity or legal validity claim                                                              |
| Logging                | Leave/half-day/extra/advance, pending state, opposite-role confirm/dispute                     | Full arbitrary-date natural-language parsing is not implemented; users review explicit date input          |
| Payday                 | Deterministic per-month rules, missing-rule handling, exclusions and working                   | No intra-month prorating or statutory interpretation                                                       |
| Payment                | Worker-reported full/partial/none and income timeline                                          | No bank verification or payment transfer                                                                   |
| Revisions              | New approvals, explicit effective work month, playable old versions                            | No independent cross-device signatures                                                                     |
| Error recovery         | Provider timeout, mic denial, no speech, missing TTS voice, parser fallback, preserved drafts  | Silence detection, confidence calibration and automatic language-switch prompts need live speech iteration |
| Sharing and privacy    | Optional read-only snapshots, bearer capabilities, owner revocation, local deletion/export     | Production authentication, end-to-end encryption and remote party ownership are future work                |
