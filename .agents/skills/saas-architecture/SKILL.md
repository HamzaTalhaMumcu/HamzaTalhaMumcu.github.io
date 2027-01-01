---
name: saas-architecture
description: Evaluate and evolve PITLO's SaaS architecture, plan entitlements, quotas, module boundaries, and data flow. Use for cross-cutting design decisions or when adding a product capability.
---

# PITLO SaaS Architecture

## Architecture map

- Next.js App Router UI in `src/app` and `src/components`.
- Business logic/pure helpers in `src/lib/{billing,paddle,security,auth,supabase}`.
- Server Actions in `src/lib/actions/*` (auth-scoped).
- Database source of truth in `supabase/migrations/*`.
- Plan definitions: `src/lib/billing/plan-access.ts`, limits in `config.ts`, checkout catalogs in `paddle-tiers.ts`.
- Entitlement resolution: `src/lib/billing/paddle-entitlements.ts` + SQL `user_has_plan`.

## Rules

- Keep plan gating in one place: UI uses `hasPlanFeature`, Server Actions re-check entitlement, SQL RPCs/triggers enforce authoritative limits.
- Do not duplicate quota numbers across files; update `PLAN_LIMITS`, SQL `authoritative_analysis_limit`, and tests together.
- Keep integrations (Supabase Auth, Paddle, Gemini, Vercel) intact; prefer small safe fixes over rewrites.
- AI-generated content must be filtered by plan before persistence (`restrictGeneratedInsights`, `filterCreativeContent`) and validated for required fields.
- Keep mutations atomic: use RPCs for multi-step writes (insights, hooks, campaigns).
- Document schema/flow changes in `docs/` and update `PITLO_DEVELOPMENT_LOG.md`.

## Verification

Check docs and tests reflect any new entitlement, table, RPC, or integration behavior.
