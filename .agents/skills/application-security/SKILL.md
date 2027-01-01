---
name: application-security
description: Apply and review PITLO security controls including CSP/proxy, SSRF protection, open redirects, webhook verification, secret handling, and error hygiene. Use when touching auth, headers, URL fetching, webhooks, or user-facing errors.
---

# PITLO Application Security

## Rules

- Never read or print `.env`, `.env.local`, `.env.*`, tokens, API keys, cookies, or secrets. Reference env names only.
- All user/product/competitor URLs fetched server-side must go through `readPublicHtmlPage` in `src/lib/security/public-url.ts`: HTTPS only, private/loopback/link-local/reserved IP blocking (IPv4/IPv6), DNS-pinned lookup, redirect/size/timeout limits, content-type checks.
- Redirect parameters (`next`, callback destinations) must go through `sanitizeNextPath`; reject protocol-relative, backslash, control characters, and auth routes.
- Keep CSP nonce generation and request/response headers in `src/proxy.ts`; derive Supabase connect-src hosts from env. Do not hardcode project host or weaken directives.
- Paddle webhooks must verify signatures via `paddle.webhooks.unmarshal` before processing; idempotency via atomic claim in SQL.
- Return generic, safe error messages to users; log only error codes/names server-side. Do not leak raw DB/provider error messages.
- Do not expose Supabase secret/service-role keys or Paddle API keys to the client.
- Production-impacting operations (migrations, env changes, deploys, push, real Paddle actions) require explicit owner approval.

## Verification

Run typecheck/lint/tests; manually review diffs for header regressions, new fetch calls, and logging of sensitive values.
