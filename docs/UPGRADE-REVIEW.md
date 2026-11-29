# Zubaan: senior engineering and product review

Reviewed against the current prototype, 23-page product plan, and the signed-in Round 2 dashboard on 30 November 2026. These are engineering judgments, not claims about other entrants or a prediction of winning.

## What matters most

The distinctive product is two people arriving at the same understanding across languages. More generic dashboard features do not improve that. The winning-quality demonstration should show one real voice-led flow: a mismatch caught, equal independent confirmation, a dispute safely excluded, and an explainable payday.

## Prioritized, doable improvements

| Priority | Improvement                                                                   | Why it matters                                                             | Verification                                                  |
| -------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------- |
| P0       | Sign-in, sign-up, private usernames and account-scoped caches                | Shared device role switching is not identity                               | Login/logout, wrong password, separate-account data isolation |
| P0       | PostgreSQL cloud storage with server-enforced membership and mutations | Durable records and real opposite-party approval                           | Outsider access denied, worker cannot approve as employer     |
| P0       | Invitation links and independent review                                       | A worker can disagree privately on their own device                        | Only intended signed-in username can accept; no self-invitation   |
| P0       | Preserve the keyless Docker demonstration                                     | Judges must start the app without supplying keys                           | No .env required, explicit sandbox demo credentials           |
| P0       | Guided, transparent judging demo                                              | Makes the signature moments discoverable in minutes                        | Mismatch → resolution → dispute → payday                      |
| P1       | Larger typography and simpler focused reading mode                            | Current 8–11px labels are unsuitable for the audience                      | 360px layout, keyboard, reduced motion and large-text checks  |
| P1       | Evidence-backed extraction and conservative confidence handling               | Plausible AI output must not become an invented term                       | Exact source wording; unsupported terms remain empty          |
| P1       | Deterministic relative date/reply understanding                               | Less keyboard dependence in daily use                                      | Mixed number words, tomorrow, half-day, negative replies      |
| P1       | Input constraints, protected AI endpoints and private cloud audio             | Prevent fabricated approvals, data leakage and uncontrolled provider usage | Invalid payload, auth, ownership and file-access tests        |
| P1       | Print-ready income statement and clear outstanding balance                    | Useful proof of income and payment follow-up                               | Only received amounts; disputes clearly separated             |
| P2       | Native-reviewed language and real noisy-device trials                         | Language quality is a measured behavior, not a badge                       | User testing with consent; do not invent results              |

## Round 2 compliance findings

The current signed-in dashboard permits extending the Round 1 idea under a chosen theme. Zubaan fits livelihoods/small business and everyday access. The detailed rules require: a public GitHub repository, a `docker-compose.yml`, a published application port, a main screen that works without secret keys or a `.env`, a YouTube video (public/unlisted, no more than three minutes), and a text-readable PDF pitch deck covering problem/solution, users, dependencies/failure/cost, and launch plan. A public live link is optional and earns a small bonus if working. A submission is allowed only once. The dashboard lists the deadline as 30 November, 11:59 pm.

The original prototype repository was private, used `compose.yaml`, lacked a submitted YouTube walkthrough and pitch PDF, and had no deployed link. A Docker filename compatibility copy, safe demo entry and deployment are in this upgrade. The owner approved public source visibility, and the repository is now public. The actual final hackathon submission remains a deliberate user action. No statistics, pilot results, legal guarantees, or competition rankings will be fabricated.

## Free hosting design

Vercel serves the frontend; Render runs the free API and a private PostgreSQL database. Supabase's two free project slots were occupied, and the user declined pausing either project. Those projects remain unchanged. Authentication uses hashed passwords and opaque HttpOnly sessions; records and private audio are stored in PostgreSQL. Render's free database expires on 30 December 2026 (IST); export before expiry and migrate to another PostgreSQL host for continued use. Free compute sleeps when idle. No paid resources are authorized.

## Implemented upgrade and remaining evidence

Implemented: separate signup/login; public isolated demo accounts; CSRF-protected sessions; independent account approvals; intended-user expiring invitations; revision conflict handling; private cloud recordings; conservative date/reply parsing; guided story; Easy View; responsive authentication; cloud JSON export; exact Docker filename. 59 tests and a production build pass locally.

Native-reviewed translations, live transcription with provider keys, real noisy-device trials, automated password recovery and long-term hosting remain future work. The conservative parser is intentionally limited; no model accuracy or field results are claimed.

## Live verification - 30 November 2026

The Vercel frontend and free Render API are live with private PostgreSQL storage. An isolated, clearly fictional QA workflow passed secure signup/session cookies, account isolation, intended-user invitation, independent term/final approvals, sealing, four confirmed leaves, a disputed extra-work day, server-calculated 5800 received, export, public receipt access and logout. Browser session persistence is checked separately. This is functional QA, not a field pilot or speech-accuracy result.
