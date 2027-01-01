# Architecture

PITLO is a single Next.js 16 App Router application backed by Supabase (PostgreSQL + Auth) and Paddle Billing (production).

## Runtime layers

| Layer | Location | Responsibility |
| --- | --- | --- |
| UI routes | `src/app` | Public pages (`/`, `/pricing`, legal), auth pages, protected app routes (`/dashboard`, `/projects`, `/profile`, `/feedback`), API route handlers |
| Components | `src/components` | Server/client UI: auth forms, pricing/checkout, plan upgrade provider, project/workspace UI |
| Server Actions | `src/lib/actions` | Auth-scoped mutations: projects, campaigns, brand profile, feedback, AI analysis, Paddle checkout/plan upgrade |
| Billing logic | `src/lib/billing` | Plan definitions, limits, Paddle tier catalog, price/trial validation, entitlement resolution |
| Paddle integration | `src/lib/paddle` | Node SDK singleton, checkout identity HMAC, webhook processing, redacted diagnostics, browser singleton |
| Security | `src/lib/security` | SSRF-safe public HTML fetcher |
| Auth helpers | `src/lib/auth` | Safe `next` redirect sanitization |
| Supabase | `src/lib/supabase` | Browser/server clients, cookie refresh, admin client, env validation, DB types |
| Edge proxy | `src/proxy.ts` | CSP nonce generation/headers, route protection, session refresh |
| Database | `supabase/migrations` | Schema, RLS, RPCs, triggers, entitlement enforcement |

## Request flow

1. `src/proxy.ts` generates a CSP nonce, sets request/response CSP and security headers, and calls `updateSession` to refresh Supabase cookies.
2. Protected prefixes (`/dashboard`, `/projects`, `/profile`, `/feedback`) redirect unauthenticated users to `/login`.
3. Pages/layouts call `createClient()` and authenticate with `supabase.auth.getUser()`.
4. `resolvePaddleEntitledPlan` reads the user's subscription and latest recorded transaction to compute the effective plan (`free`, `starter`, `pro`, `x`).
5. Server Actions re-check auth, ownership, and entitlements; multi-row writes use SQL RPCs with `auth.uid()` checks.
6. Paddle webhooks (`POST /api/webhooks/paddle`) are signature-verified, atomically claimed in `processed_webhooks`, then update customer/subscription/transaction mirrors via service-role RPCs.

## Plan model

- Free: 3 analyses/month, 1 project.
- Starter: 50 analyses/month, 20 projects, full strategy/Brand Brain, campaign builder.
- Pro: 200 analyses/month, unlimited projects, competitor analysis, 4 variation styles, additional hooks, visual briefs/UGC scripts, exports.
- Advanced (`x`): 1,000 analyses/month, all features.

Plan gating exists at three layers: UI (`hasPlanFeature`), Server Actions (entitlement re-check), and SQL (`user_has_plan`, quota RPCs, triggers). See `docs/database.md`.
