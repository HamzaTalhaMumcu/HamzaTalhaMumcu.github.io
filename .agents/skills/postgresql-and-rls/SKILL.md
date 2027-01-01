---
name: postgresql-and-rls
description: Design and review PITLO PostgreSQL migrations, RPCs, RLS policies, constraints, triggers, and indexes. Use for any new supabase/migrations file or database integrity change.
---

# PITLO PostgreSQL & RLS

## Rules

- Add changes as a new numbered migration (`0015_*.sql`, ...). Never edit applied migration history or push to production without explicit owner approval.
- Enable RLS on every public table. Policies must verify `auth.uid()` ownership and, for child tables, the full ownership chain to `projects.user_id`.
- Use `security definer` with fixed `set search_path = public, pg_temp` for privileged helpers; `revoke all` from `public, anon, authenticated` and grant only the minimum role/function access.
- RPCs callable by authenticated users must verify `auth.uid() = p_user_id` and resource ownership before writes.
- Enforce quotas and entitlement server-side in SQL (`user_has_plan`, `authoritative_analysis_limit`) using `active`/`trialing` rules and latest transaction status; never trust client limits.
- Keep triggers downgrade-safe: only block INSERTs or changes that require a higher plan; allow archiving/editing existing rows and clearing premium fields after downgrade.
- Use `on conflict` with event timestamps for webhook idempotency/out-of-order events.
- Avoid matching users by email in webhook identity flows; require verified signed checkout identity or an existing binding.

## Verification

Review grants, `search_path`, RLS `using` and `with check` clauses, and concurrency/atomicity for every migration.
