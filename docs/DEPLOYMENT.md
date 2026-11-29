# Deployment status - 30 November 2026

Frontend: https://zubaan-nilay.vercel.app (Vercel Hobby, public demo verified).
Repository: https://github.com/nilaysrivastava/zubaan (private pending user decision).
Render database: zubaan-records, Singapore, free, private network only. Expires 30 December 2026 IST.

## Remaining deployment steps

1. Grant Render access to the private GitHub repository or approve public repository visibility (also required by Round 2).
2. Create a free Node API service in the existing My Workspace, Singapore. Build: `npm ci --include=dev && npm run check`; start: `npm start`. Set NODE_VERSION=22.19.0 and NODE_ENV=production.
3. Set DATABASE_URL to the database's internal connection URL in the service environment, DATABASE_SSL=false. Do not make PostgreSQL publicly reachable. Never commit the connection URL.
4. Add a Vercel external rewrite `/api/:path*` to the returned Render service URL plus `/api/:path*`. Keep API responses no-store and rewrite caching disabled.
5. Verify health reports postgres; anonymous private endpoints deny access; two fresh accounts can independently consent and approve; the frontend proxy preserves HttpOnly Secure session cookies.

Optional speech providers need server-side keys. Real cloud speech is not tested without them. Render's idle cold start may delay cloud accounts; the Vercel-hosted demo remains immediate. Free PostgreSQL is temporary; export records before expiry, and migrate the portable schema/records to continue.

## Source and release checks

Commit 8211a64 passes GitHub CI (58 tests and production build). The free Vercel deployment has CSP, clickjacking protection, HTTPS, no-sniff and explicit API no-cache headers. The public production alias returns HTTP 200 without authentication.

Automatic Git deployments initially failed Vercel author checks. Future repository-local commits use the authenticated GitHub account's noreply identity, protecting personal email attribution. CLI releases remain available through the existing authenticated Hobby account.
