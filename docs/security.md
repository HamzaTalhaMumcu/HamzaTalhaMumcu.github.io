# Security

## Controls in place

- **CSP & headers** (`src/proxy.ts`): per-request nonce in request and response CSP; strict `script-src` with nonce/strict-dynamic; Supabase `connect-src` derived from env; Paddle domains allowed; frame/object restrictions; security headers also on redirects. Root layout is dynamic for nonce.
- **Session refresh & route protection**: `src/lib/supabase/middleware.ts` + protected prefixes in proxy.
- **Open redirect protection**: `sanitizeNextPath` rejects non-internal, protocol-relative, backslash, control-character, and auth-route targets; used by auth form and callback.
- **SSRF protection** (`src/lib/security/public-url.ts`): HTTPS-only, blocks private/loopback/link-local/reserved IPv4/IPv6 via `net.BlockList`, DNS lookup pinned to validated address, redirect limit, response size/timeout, content-type and HTML checks.
- **Paddle checkout integrity**: production lock, exact catalog/amount/trial verification, server-side preview quote check, signed checkout identity HMAC (>= 32-byte secret, timing-safe compare), browser checkout quote verification.
- **Webhook integrity**: signature verification before processing, claim-token-guarded idempotency with five-minute stale-lease recovery (`0015`), verified-only customer binding (no email matching), safe logging/acknowledgement for unconfigured items/unbound customers.
- **RLS & SQL hardening** (`0014`): ownership chains on campaign tables, security definer functions with fixed `search_path` and restricted grants, authoritative quota enforcement, downgrade-safe triggers.
- **Error hygiene**: server actions return generic messages; logs contain error codes/names only; no Gemini error body logging.
- **OpenCode governance**: `.env*` read/edit denied, no blanket shell allow (only exact routine commands are pre-approved), production commands denied, Supabase MCP read-only, Paddle live MCP disabled, GitHub write/Vercel deploy tool denies.

## Deliberate limits / owner approval required

- Production database migrations (`0014`, `0015`) must be applied manually after approval.
- Real Paddle subscription mutations, refunds, and cancellations require explicit approval.
- `NEXT_PUBLIC_PADDLE_ENV` remains production-locked; do not weaken checks for sandbox testing in production code.

## Reporting a vulnerability

Do not open public issues with secrets or exploit details; contact the project owner privately.
