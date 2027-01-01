<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# PITLO Development Rules

## Project context

- PITLO is a Next.js 16 / React 19 / TypeScript / Tailwind CSS / Supabase / Paddle Billing SaaS.
- Supabase project: `zrcjjisdqvzzowtpdjjd` (PITLO only).
- Paddle is locked to **production**; `NEXT_PUBLIC_PADDLE_ENV` must be `production`, client token must start with `live_`.
- Read `PITLO_ANALYSIS.md` and `PITLO_DEVELOPMENT_LOG.md` for current findings and progress.

## Non-negotiable safety rules

1. **Never read, print, or edit `.env`, `.env.local`, or any `.env*` secret file.** `.env.example` content must also not be inspected or printed. Reference environment variable names only.
2. **No production-impacting action without explicit owner approval**: no production DB writes/resets/migrations, no migration history rewrites, no live Paddle subscription/plan/price changes, no real refunds/cancellations, no production env changes, no production deploy, no branch/commit/push/repo deletion.
3. Do not commit or push unless the owner explicitly asks.
4. Do not delete unrelated user work or untracked files.
5. Keep `.agents/skills/paddle-*` untouched; project skills live in `.agents/skills/` without conflicting names.

## Architecture conventions

- Server Components by default; `"use client"` only for interactive leaf components.
- Auth/session: `src/lib/supabase/server.ts`; admin/service-role only in server-only modules (`server-internal.ts`).
- Business logic helpers in `src/lib/` must stay pure/server-safe where possible for Node unit tests.
- Use RPCs for atomic multi-step database writes; migrations are new numbered files (`0015_...`), never edits to applied history.
- Entitlements: `src/lib/billing/plan-access.ts`, `config.ts`, `paddle-entitlements.ts`, and SQL `user_has_plan` must agree.
- Paddle checkout/webhook security checks, signed identity HMAC, CSP nonce proxy, SSRF protection, and open-redirect sanitization must be preserved.
- Return safe user-facing error messages; log only error codes/names server-side.

## Verification

Before reporting completion run:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

Record results in `PITLO_DEVELOPMENT_LOG.md`. Never claim an unexecuted check passed. Report unavailable tests explicitly.
