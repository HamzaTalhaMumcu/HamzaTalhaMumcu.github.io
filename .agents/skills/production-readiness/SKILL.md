---
name: production-readiness
description: Assess and document PITLO's readiness for production across build, migrations, environment config, monitoring, and security. Use when preparing deployment or final readiness reports.
---

# PITLO Production Readiness

## Gates

- `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` pass.
- New DB migrations (`0014+`) reviewed and applied only through an approved deployment step; never auto-applied.
- Required production env names configured in Vercel (never inspect secret values): Supabase URL/publishable/secret keys, Paddle production env/live client token/API key/webhook secret/checkout signing secret/catalog IDs, AI provider key, optional `AI_MODEL`.
- Paddle webhook URL subscribed to all handled customer/subscription/transaction events; `PADDLE_CHECKOUT_SIGNING_SECRET` >= 32 bytes.
- Supabase Auth redirect URLs include `https://www.pitlo.me/auth/callback` and password reset path.
- CSP/security headers active; proxy route protection verified.
- Docs updated (`README.md`, `docs/*`, `PITLO_DEVELOPMENT_LOG.md`, `CHANGELOG.md`).
- Remote MCP servers authenticated where needed; production Paddle MCP remains disabled; Supabase MCP read-only.

## Rules

- Any production-impacting step requires explicit owner approval and clear manual instructions.
- Report unverified/unavailable checks honestly; do not declare success for skipped tests.
