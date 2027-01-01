---
name: performance-optimization
description: Improve PITLO rendering, caching, data fetching, bundle size, and database query performance without weakening security. Use when investigating slow pages, redundant queries, or build output.
---

# PITLO Performance Optimization

## Rules

- Keep auth/session correctness first: don't cache user-specific Supabase data across users or introduce shared caches that bypass cookies.
- Avoid duplicate queries within one render; parallelize independent queries with `Promise.all` (see dashboard layout/page).
- Only add `export const dynamic = "force-dynamic"` where required (root layout CSP nonce already forces dynamic rendering).
- Prefer selecting only needed columns over `select("*")`.
- Keep server clients lightweight; don't create multiple admin clients in one request when reuse is possible.
- Ensure DB indexes exist for lookup predicates (`subscriptions.user_id`, `customers.customer_id`, `processed_webhooks.event_id` PK, `paddle_transactions.subscription_id`, `ai_usage.user_id`).
- Client components should remain leaf components; keep Paddle.js singleton initialization shared and lazy.
- Measure before/after with `npm run build` route output and targeted checks; do not trade security controls (CSP, validation) for micro-optimizations.

## Verification

Run typecheck/lint/test/build; note any measurable improvement and any trade-off.
