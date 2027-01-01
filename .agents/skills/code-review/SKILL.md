---
name: code-review
description: Review PITLO diffs for security, data integrity, entitlement correctness, error handling, and test coverage before completion. Use as a final pass over changes.
---

# PITLO Code Review

## Checklist

- Auth: every Server Action/route verifies session and ownership; no admin client in client code.
- Secrets: no `.env*` reads/logging, no keys in `NEXT_PUBLIC_*`, no raw provider payloads or emails in logs.
- Input: validate IDs, names, statuses, URLs; use `sanitizeNextPath` for redirects; use SSRF-safe fetch for external URLs.
- Database: new migrations numbered sequentially; grants revoked/limited; `security definer` uses fixed `search_path`; RLS ownership chain complete.
- Billing: production lock preserved; price/trial checks intact; webhook signature verification + idempotency; verified identity binding; trial/active entitlement rules consistent client/SQL/tests.
- Errors: user-safe messages; server logs codes/names only; no unhandled throws that cause infinite webhook retries.
- Tests/docs: regression tests added; docs/log updated; no unrelated file deletions; no commit/push without instruction.

## Output

Report findings by severity (P0-P3) with file:line references and concrete fixes; rerun checks after fixes.
