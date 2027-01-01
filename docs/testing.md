# Testing

## Commands

```bash
npm run typecheck
npm run lint
npm test                 # node --test "src/lib/**/*.test.mjs"
npm run build
```

Node 24 runs `.ts` test targets using built-in type stripping. Tests use `node:test` and `node:assert/strict`.

## Existing unit coverage

- `src/lib/billing/paddle-checkout-validation.test.mjs`: tier resolution, price/trial validation, subscription item sync, quote formatting, entitlement status rules.
- `src/lib/billing/plan-access.test.mjs`: upgrade paths, feature entitlements, plan limits, tier pricing config.
- `src/lib/paddle/paddle-diagnostics-core.test.mjs`: redaction and diagnostic safety.
- `src/lib/supabase/config.test.mjs`: env fallback/validation behavior.
- `src/lib/auth/redirect.test.mjs`: safe `next` redirect sanitization.

## Manual / sandbox verification

- CI migration job starts an isolated local Supabase stack and runs `supabase db reset --local` to apply the complete migration chain. It does not connect to the production project.
- Use Paddle sandbox MCP or sandbox environment for checkout/webhook experiments; never create/modify/cancel real subscriptions without approval.
- Use Playwright MCP for local UI smoke checks (login form, public pages, responsive layout).
- Verify webhook replay/idempotency by checking `processed_webhooks` in a non-production environment.

## Reporting

Record executed commands/results and any unexecuted checks in `PITLO_DEVELOPMENT_LOG.md`. Never report a test as passed if it was not run.
