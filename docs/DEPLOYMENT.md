# Deployment status - 30 November 2026

| Resource | Status |
| --- | --- |
| Frontend | https://zubaan-nilay.vercel.app - Vercel Hobby |
| API | https://zubaan-api-nilay.onrender.com - Render Free, Singapore |
| Source | https://github.com/nilaysrivastava/zubaan - public with owner approval |
| Database | zubaan-records - Render Free PostgreSQL, private network only, Singapore |

No paid resources were created. InstaKart, Voib and other existing projects were left unchanged. The free database expires on **30 December 2026 IST**. Export records, including stored audio, before expiry and migrate to a persistent PostgreSQL host for continued use. The free API sleeps when idle; the static demo remains immediately available.

## Configuration

API build: `npm ci --include=dev && npm run check`; start: `npm start`. Node 22.19.0, NODE_ENV=production. DATABASE_URL is stored only in Render environment settings; DATABASE_SSL=false uses the Render private network. No public inbound database access is enabled.

Vercel rewrites `/api/:path*` to the Render API. API caching is disabled. Production cookies are HttpOnly, Secure and SameSite=Lax; the proxy keeps browser requests same-origin. CSP, HTTPS, clickjacking protection and no-sniff headers are enabled.

## Verification

91 local tests plus TypeScript and production build pass, including with production variables present in the parent environment. Test child servers explicitly override database and runtime configuration and never use the deployed database. GitHub CI passes.

Live QA through Vercel confirmed PostgreSQL storage, signup, cookie/session behavior, anonymous rejection, outsider isolation, intended-user invitation, independent approvals and sealing, confirmed leaves, disputed work, server-calculated 5800 payday, private export, public receipt and logout. QA records are fictional and isolated in their own accounts. Native speech recognition, provider transcription and real voice quality remain unverified.

## Future releases

Vercel automatically deploys GitHub changes. Repository-local commits use the authenticated GitHub account's noreply identity; the previous unmatched email blocked Vercel builds.

Render was created from a public repository URL. Despite the auto-deploy metadata, this source mode requires a manual latest-commit deploy through Render after pushing API changes. Confirm the exact deploy reaches `live`, then verify `/api/health` reports postgres and the real account flow succeeds. Redeploying source does not erase PostgreSQL records.

Keep optional speech/LLM keys server-side. Do not put secrets in VITE variables, source, screenshots or logs. No final hackathon submission has been performed.

## Conversation-first release

The default signed-in route now opens the voice conversation; records are lazy-loaded through Explore records. Existing authenticated API commands, invitation links, approval checks, exports and public receipt routes are reused. No database migration or new cloud resource is required. The new browser speech engine needs a user-initiated session and handles unavailable/denied recognition with a typed fallback. Full microphone recognition accuracy is not claimed as tested.
