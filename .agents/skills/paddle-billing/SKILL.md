---
name: paddle-billing
description: Maintain PITLO's Paddle production checkout, webhooks, subscription sync, entitlements, and plan upgrade flows. Use for any billing, pricing, subscription, or transaction change.
---

# PITLO Paddle Billing

## Rules

- PITLO is locked to Paddle Production (`NEXT_PUBLIC_PADDLE_ENV=production`, `live_` client token, `Environment.production`). Do not add live checkout enablement or sandbox toggles to production code without explicit approval.
- Prices/products are configured in `src/lib/billing/paddle-tiers.ts`; checkout validates exact price ID, product ID, USD amount, billing cycle, and 7-day trial on both server preview and client preview.
- `PADDLE_API_DIAGNOSTICS` logging must stay redacted; never log API keys, auth headers, raw provider payloads, customer emails, or secrets.
- Checkout identity is a server HMAC signature (`src/lib/paddle/identity.ts`); webhooks trust only a valid signature or an existing customer binding. Never re-introduce email-based account matching.
- Webhook handling covers customer, subscription lifecycle, and transaction lifecycle events (`created`, `billed`, `updated`, `ready`, `paid`, `completed`, `past_due`, `payment_failed`, `canceled`, `revised`). Use atomic claim/release in `processed_webhooks`.
- Unconfigured subscription items or unbound customers are logged safely and acknowledged (2xx), not retried forever.
- Entitlement requires subscription status `active`/`trialing`, not cancelled, with `provider_subscription_id`; `trialing` allows access unless latest transaction is `past_due`/`canceled`; `active` requires latest transaction `completed`/`paid`.
- Existing subscribers upgrade via `paddle.subscriptions.update` with preview+confirmation verification; new checkouts never duplicate an existing subscription.
- Paddle sandbox MCP is for safe testing; production MCP is disabled. No real subscription create/modify/cancel/refund without explicit approval.

## Verification

Run `npm test`, `npm run typecheck`, `npm run lint`; prefer sandbox for end-to-end webhook/checkout checks.
