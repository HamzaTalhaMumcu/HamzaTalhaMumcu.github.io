---
name: testing-and-quality-assurance
description: Write and run PITLO verification: Node unit tests for pure logic, typecheck, lint, build, and Playwright MCP smoke checks. Use whenever changing code or reporting test results.
---

# PITLO Testing & QA

## Commands

```bash
npm run typecheck
npm run lint
npm test          # node --test "src/lib/**/*.test.mjs"
npm run build
```

## Rules

- Pure logic tests live as `src/lib/**/*.test.mjs`, import `.ts` files directly with `.ts` extension, and use `node:test` + `node:assert/strict`.
- Add regression tests for every bug fix in pure modules (billing validation, plan access, redirect sanitization, SSRF, diagnostics).
- Never claim a test passed without running it. Report failures and skipped tests explicitly.
- Use Playwright MCP (`playwright` local server) for UI smoke tests against local/dev/sandbox URLs only. Do not submit real payments or mutate production data.
- Build may require placeholder environment variables; do not print secrets to make it pass.
- Record verification results in `PITLO_DEVELOPMENT_LOG.md` (command + result, no secrets).

## Checklist

- Types, lint, tests clean
- New migrations reviewed for grants/RLS
- No sensitive values in logs/diffs
