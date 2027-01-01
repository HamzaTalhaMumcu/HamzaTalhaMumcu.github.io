# Integrations

## Supabase

- Auth: email/password via `@supabase/ssr` cookies; callback at `/auth/callback` exchanges codes and redirects through `sanitizeNextPath`.
- Clients: `src/lib/supabase/client.ts` (browser), `server.ts` (user cookies), `server-internal.ts` (admin, server-only).
- Env fallbacks: publishable key preferred, legacy anon supported; admin prefers secret key, legacy service-role supported.
- MCP: `supabase-pitlo` remote endpoint includes `read_only=true` and project ref `zrcjjisdqvzzowtpdjjd`.

## Paddle Billing

- Locked to production (`next.config`/helpers require `production` env and `live_` token).
- Tier catalog in `src/lib/billing/paddle-tiers.ts`; validation enforces exact price/product IDs, USD amounts, monthly/yearly cycle, quantity 1, 7-day trial.
- New checkout: server previews transaction, verifies quote, creates transaction with signed HMAC identity (`userId`, `userEmail`, `identitySignature`), client opens Paddle overlay and verifies checkout event quote.
- Webhooks: `/api/webhooks/paddle` verifies signature with `PADDLE_NOTIFICATION_WEBHOOK_SECRET`; handles customer create/update, subscription create/update/activate/trialing/resume/past_due/pause/cancel, transaction created/billed/updated/ready/paid/completed/past_due/payment_failed/canceled/revised. Unconfigured items or unbound customers are logged and acknowledged without throwing. Failures release the idempotency claim and return 500 for retry.
- Upgrades for existing subscribers use server-side Paddle subscription preview + update (`prorationBillingMode` `prorated_immediately`, or `do_not_bill` while trialing) with `onPaymentFailure: "prevent_change"`.
- MCP: `paddle-sandbox` configured; `paddle-live` configured but `disabled: true`.

## AI (Gemini)

- `AI_PROVIDER_API_KEY` (or legacy `GEMINI_API_KEY`), optional `AI_MODEL` (default `gemini-2.5-flash-lite`) with fallback models.
- Product/competitor pages fetched via SSRF-protected `readPublicHtmlPage`.
- Output validated for required structure, plan-filtered before persistence, saved atomically with quota consumption.

## Vercel / GitHub / Playwright MCP

- Vercel, GitHub remote MCP require OAuth sign-in via OpenCode `/mcps`; write/deploy tools are restricted by `opencode.json` deny rules.
- Playwright local MCP (`npx -y @playwright/mcp@latest`) is configured for UI smoke checks against local/sandbox only.
