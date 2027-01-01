---
name: typescript-engineering
description: Maintain PITLO TypeScript types, strictness, database typing, and pure helper modules. Use when adding RPCs, updating src/lib/supabase/types.ts, or refactoring shared logic.
---

# PITLO TypeScript Engineering

## Rules

- `strict` TypeScript is expected; avoid `any`, unsafe casts, and non-null assertions unless documented.
- Keep database row/insert/update and RPC types in `src/lib/supabase/types.ts` in sync with `supabase/migrations/`.
- Put pure business logic (billing validation, quota, plan access, redirect sanitization, SSRF checks) in dependency-free modules so `node --test` can import them with type stripping.
- Node tests import `.ts` files directly as ESM; use `.ts` extensions in test imports and avoid TypeScript-only syntax that Node cannot strip (enums, namespaces, parameter properties).
- Runtime validation is still required for Server Action input; TypeScript types are not security boundaries.
- Keep error messages user-safe; log only codes/names server-side, never secrets or raw provider bodies.

## Verification

Run `npm run typecheck`, `npm run lint`, and `npm test`.
