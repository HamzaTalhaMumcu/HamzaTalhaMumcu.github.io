---
name: supabase-engineering
description: Work with PITLO Supabase clients, auth sessions, RLS, storage, and server helpers. Use when touching src/lib/supabase, auth callbacks, cookies, or Supabase environment validation.
---

# PITLO Supabase Engineering

## Rules

- The Supabase project is `zrcjjisdqvzzowtpdjjd` (PITLO). Do not inspect or modify other projects.
- Use `src/lib/supabase/server.ts` for user-scoped server clients and `src/lib/supabase/server-internal.ts` (`createAdminClient`) only for trusted server-side flows such as verified Paddle webhooks and entitlement reads.
- Preserve cookie refresh in `src/lib/supabase/middleware.ts` and request-header forwarding in `updateSession`.
- Never grant `service_role`/secret keys to browser code or `NEXT_PUBLIC_*`.
- Prefer an RPC with ownership checks for multi-row atomic operations instead of sequential inserts/deletes from Server Actions.
- Do not read `.env`, `.env.local`, or secret files. Use existing env helper modules and `.env.example` names only from documentation if needed; do not print values.
- Remote Supabase MCP must stay read-only (`read_only=true`); migrations are new files only and never auto-applied to production.
- Never rewrite migration history or reset production databases.

## Verification

Run typecheck/lint/tests; validate SQL by review and, where available, local/staging reset only with explicit approval.
