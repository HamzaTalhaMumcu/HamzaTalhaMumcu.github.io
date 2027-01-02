# PITLO Critical Bugfix Report

**Date:** 2027-01-02
**Status:** AI model compatibility and the Paddle displayed-price mismatch are corrected in code. The Paddle findings below record the initial investigation; the later Live recheck found the default payment link and transaction webhook subscriptions configured. See [PITLO_FINAL_PADDLE_VERIFICATION.md](./PITLO_FINAL_PADDLE_VERIFICATION.md) for the Live configuration status.

## 1. AI analysis

### Root cause

The server defaulted to `gemini-2.5-flash-lite` and only fell back to `gemini-2.0-flash-lite`. Google documents that Gemini 2.5 Flash-Lite was retired on 2026-10-20; therefore the default and both fallback choices could no longer serve analysis requests. An older `AI_MODEL` setting could keep the primary request on the retired model as well.

Google model lifecycle references:

- [Gemini 2.5 Flash-Lite](https://docs.cloud.google.com/gemini/platform/models/gemini/2-5-flash-lite)
- [Gemini 2.0 Flash-Lite](https://aistudio.google.com/docs/models/gemini-2.0-flash-lite)
- [Latest Gemini API models](https://aistudio.google.com/docs/latest-model)

### Correction

- Added a current Gemini model candidate and retain any configured model as the first choice, with fallback to `gemini-3.5-flash-lite` when the configured model is unavailable.
- Applied the same model selection to full analysis and additional hook generation.
- Added a bounded 45-second provider request timeout and safe server logging (HTTP status or error name only). Provider payloads, API keys, and request URLs are not logged.
- The server reads `AI_PROVIDER_API_KEY` or `GEMINI_API_KEY`, and optionally `AI_MODEL`; their active environment presence/values were not inspected.
- Preserved response validation, plan restrictions, quota persistence, and user-facing analysis behavior. No synthetic success or placeholder response was introduced.

## 2. Paddle subscription checkout

### Findings from the initial check (superseded by the current Live verification)

- The application deliberately requires Paddle Production (`NEXT_PUBLIC_PADDLE_ENV`, `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN` with a `live_` prefix, and the production Node SDK). Checkout also requires `PADDLE_API_KEY`, `PADDLE_CHECKOUT_SIGNING_SECRET`, `PADDLE_NOTIFICATION_WEBHOOK_SECRET`, and plan-specific product/price variables.
- Checkout prices are checked in both the browser and server against the configured product, exact amount, billing period, 7-day trial, and displayed quote.
- **Live catalog and deployed plan mapping agree exactly.** The six Production product/price IDs extracted from the deployed pricing assets match the active Paddle catalog, including USD amount, billing period, and 7-day trial:

  | Plan | Product ID | Period | Price ID | Amount |
  |---|---|---|---|---:|
  | Starter | `pro_01m955jsgg97znvze1zvv01283` | Monthly | `pri_01m955yevqhxejcfj15xw4frhf` | $19.99 |
  | Starter | `pro_01m955jsgg97znvze1zvv01283` | Yearly | `pri_01m9563s2rv4fpxv0xsjfwfq3j` | $199.90 |
  | Pro | `pro_01m9565evn2h9vv085advwmb3c` | Monthly | `pri_01m9566sjyzkezphe9vnk7r8jj` | $49.99 |
  | Pro | `pro_01m9565evn2h9vv085advwmb3c` | Yearly | `pri_01m9568ay79qyt2tejpnjdqzx6` | $499.90 |
  | Advanced | `pro_01m9568xn3tg67xztwngyps9f9` | Monthly | `pri_01m956ag5a28z09yr2852yhm8h` | $99.99 |
  | Advanced | `pro_01m9568xn3tg67xztwngyps9f9` | Yearly | `pri_01m956c5wgzqmggn684sazptxy` | $999.90 |

- Vercel project `pitlo` has the required Paddle variable names targeted to Production, including the three product IDs and six price IDs. Values were not decrypted or printed. The authenticated Paddle API reports `production`; one active account client token has the `live_` prefix, and the deployed public pricing assets contain a `live_` token and Production marker. Exact client-token equality was not compared. The API key authenticated successfully against Production. The signing and webhook secret variable names are present, but their values were not compared with Paddle's account-side secrets.
- Six read-only `transactions.preview` calls—one per active price—matched the requested price IDs and returned the expected USD configuration and zero due now because each plan has a 7-day trial. These were previews only; no transaction was created.
- **Confirmed checkout root cause:** `client.settings.checkoutUrl.get()` returned no `default_url`. Paddle requires a default payment link for transaction checkout URLs and Paddle.js checkout links. The owner must configure a default link to PITLO's pricing page on a Paddle-approved host. `pitlo.me` is approved and `https://www.pitlo.me/pricing` currently returns HTTP 200; verify that the exact `www` host is approved before selecting that URL.
- **Confirmed subscription entitlement delivery defect:** the active Production notification destination points to `www.pitlo.me/api/webhooks/paddle` and subscribes to customer and subscription lifecycle events, but has none of the ten transaction events handled by the application: `transaction.created`, `transaction.billed`, `transaction.updated`, `transaction.ready`, `transaction.paid`, `transaction.completed`, `transaction.past_due`, `transaction.payment_failed`, `transaction.canceled`, and `transaction.revised`. The webhook handler persists transaction state, and active-plan access requires the latest transaction to be `completed` or `paid`; without those notifications a paid subscription may not receive its entitlement. The webhook destination is configured for platform traffic and API version 1. Its signing secret was not compared with the Vercel secret.
- **No Production settings were changed.** The user explicitly requires read-only inspection; therefore the missing payment link and notification event subscriptions remain owner-side blockers. No payment, checkout transaction, subscription, customer, webhook delivery, or catalog mutation was performed.
- Vercel project `pitlo` was located. No `/pricing` runtime error clusters were found in the last seven days; Hobby plan retention prevented retrieval of seven-day runtime logs. A recent 50-minute query returned no matching Paddle error logs.

### Safe code changes

- Improved server and browser diagnostics to record only provider error codes/statuses or JavaScript error names. User-facing errors remain generic; raw provider responses and secrets are not logged.
- At that stage, left Production-only environment checks, price validation, session authorization, checkout identity signing, quote comparison, webhook processing, and return URL unchanged. The later quote-comparison correction is documented in Section 3.
- No source change can safely repair the missing account-level payment link or notification subscriptions; both require changing the Live Paddle account configuration.

## Changed files

- `src/lib/ai/model-config.ts`
- `src/lib/ai/model-config.test.mjs`
- `src/lib/actions/analysis.ts`
- `src/lib/actions/paddle-checkout.ts`
- `src/lib/paddle/client.ts`
- `src/components/pricing/pricing-page.tsx`
- `PITLO_BUGFIX_REPORT.md`
- `PITLO_DEVELOPMENT_LOG.md`

## 3. Paddle Subscribe displayed-price mismatch

### Root cause

The pricing page sends the selected Paddle `PricePreview` line item's total as the quote corresponding to the displayed recurring plan price. The Server Action compared that value with `transactions.preview.details.totals.total`, which represents the amount due now. Because each configured plan has a seven-day trial, the transaction preview can correctly report `0` due now while the displayed recurring amount is nonzero. That comparison produced the “The displayed price changed” error despite a valid plan, period, product, and price mapping.

### Correction

- The Server Action now requests a server-side `pricingPreview.preview` with the same configured price, quantity, and location as the browser preview, and validates the displayed quote against that result.
- Transaction preview remains separately checked for the exact price/product, single item, and matching currency. Its trial-adjusted due-now total remains the quote used for the created transaction and Checkout event verification.
- Preserved authentication, existing-subscription checks, exact configured catalog validation (USD amount, billing period, and seven-day trial), and generic error handling. No comparison was removed and no successful fallback was added.

### Files

- `src/lib/actions/paddle-checkout.ts`
- `src/lib/billing/paddle-checkout-validation.ts`
- `src/lib/billing/paddle-checkout-validation.test.mjs`
- `PITLO_BUGFIX_REPORT.md`

### Verification

| Check | Result |
|---|---|
| Focused Paddle checkout validation tests | Passed: 16 tests, 0 failures |
| `npm test` | Passed: 44 tests, 0 failures |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm run build` | Passed with placeholder local configuration; no Production Paddle or Supabase requests |
| Playwright local mock test | Passed: all six Starter/Pro/Advanced monthly/yearly prices and Subscribe buttons; mock Paddle.js only, external requests blocked, anonymous sign-in guard verified, no Checkout opened |
| Paddle Live API / authenticated Server Action | Not tested; no Live API call or approved non-production authenticated test account was used |

No payment, customer, transaction, subscription, webhook, or Production database operation was performed. No commit or push was made for this correction.

## Verification

| Check | Result |
|---|---|
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm test` | Passed: 37 tests, 0 failures |
| `npm run build` | Passed |
| Playwright CLI local smoke | Passed: 23/23 checks; local routes, pricing navigation/yearly toggle, auth form presence/required validation, responsive overflow, and anonymous dashboard redirect |
| Paddle Live read-only previews | Passed: six active prices matched IDs; USD and 7-day trial plan data confirmed; no transaction created |
| Playwright CLI Live pricing check | Passed: `/pricing` returned 200, all three monthly prices and subscribe buttons appeared; anonymous click showed the sign-in error; zero app POSTs and zero payment/account mutations |
| `git diff --check` | Passed after documentation update |

The existing Playwright smoke ran against `127.0.0.1:3100` and blocked external origins. The additional read-only Live UI check used a fresh anonymous browser, blocked the non-PITLO `public.profitwell.com` origin, blocked any app POST and Paddle transaction/subscription/customer mutation endpoint, and observed no such mutation attempt. Playwright also reported one console error and one warning during this page load; the test did not establish their source, so the browser console is not claimed clean. No credentials were submitted. Neither test authenticated a user nor opened Paddle Checkout, so neither verifies a completed purchase or subscription confirmation.

## Original owner action and latest status

The initial investigation found a missing default payment link and missing transaction event subscriptions. A subsequent read-only Live check confirmed a default link to `www.pitlo.me` and all ten transaction events on the active destination. Paddle reports `pitlo.me` approved, and its documentation permits the `www` version of an approved domain. No Production account setting was changed by this agent.

The signing secret was not compared with the Vercel value. Hosted Checkout and DB event propagation remain unverified because they require the transaction/Production DB actions prohibited for this verification. No commit or push was made.
