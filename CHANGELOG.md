# Changelog

## Unreleased

### Security

- Replaced deprecated `middleware.ts` with Next.js 16 `src/proxy.ts`, adding per-request CSP nonce headers to request and response, env-derived Supabase connect-src, and security headers on redirects.
- Added SSRF-safe public page fetcher (`src/lib/security/public-url.ts`) with IPv4/IPv6 private-range blocking, DNS-pinned lookup, redirect/size/timeout/content-type limits.
- Added `sanitizeNextPath` and wired it into login/signup redirects and `/auth/callback`; removed raw auth error reflection.
- Added Paddle webhook atomic idempotency claim/release, full transaction lifecycle handling, safe acknowledgement for unconfigured items/unbound customers, and verified-only identity binding.
- Added five-minute webhook claim leases with token-guarded completion/release; concurrent deliveries receive retryable responses and stale claims can be recovered.
- Removed OpenCode's blanket shell allow rule and limited pre-approved commands to exact matches.
- Paddle.js initialization now retries when initialization resolves without an instance.
- Existing campaign details/editing remain available after plan downgrade; creating new campaigns stays plan-gated.
- Avoided returning Next.js redirect control-flow errors from stateful campaign and brand Server Actions.
- Sanitized database/provider error messages in Server Actions; moved AI quota consumption into atomic RPCs.

### Fixed

- Unified Paddle entitlement rules across client and SQL (`trialing` access unless latest transaction `past_due`/`canceled`; `active` requires `completed`/`paid`).
- `getAuthorizedUpgrade` now uses effective entitled plan; dashboard resets stale `ai_usage` period display.
- `/pricing` and `PlanUpgradeProvider` now share a single Paddle.js instance with centralized event dispatch.
- Campaign draft creation uses atomic `create_draft_campaign` RPC; AI insights/hooks persistence uses atomic quota RPCs.
- Added `/pricing`, legal pages to sitemap.
- Removed restrictive `serverActions.allowedOrigins` config that could break preview deployments.

### Infrastructure / Docs

- Added `0014_security_and_integrity.sql` and `0015_webhook_claim_leases.sql` (migrations only; not auto-applied).
- Added CI workflow for typecheck/lint/tests, migration sequence validation, and local Supabase migration reset.
- Completed `supabase/config.toml`, added `npm test` and Node engine.
- Added `opencode.json` with scoped MCP servers and deny permissions for secrets/production actions.
- Added 14 project-specific skills and expanded `AGENTS.md` plus `docs/*`.
