---
name: react-development
description: Build PITLO client components and interactive flows with React 19 patterns, hooks, forms, and plan-upgrade UI. Use whenever work touches src/components, client state, checkout overlays, or useActionState forms.
---

# PITLO React Development

## Rules

- Keep components small, typed, and accessible: labels for inputs, `role="alert"` for errors, descriptive button text, keyboard-friendly dialogs/Escape close.
- Use `useActionState` for Server Action forms and preserve pending/disabled states.
- Do not call Supabase admin clients or Paddle Node SDK from client components.
- Use the shared Paddle.js singleton from `src/lib/paddle/client.ts` (`initializePaddleClient`, `subscribePaddleEvents`); never call `initializePaddle` directly in components.
- Paddle checkout is locked to production and `live_` client tokens. Keep all client-side price/catalog checks; never remove quote verification.
- Keep the Paddle event listener quote checks (`checkoutQuoteRef`) and close checkout on mismatch or `checkout.closed`.
- Preserve the plan-upgrade provider contract: `currentPlan`, `hasActiveSubscription`, `canUseFeature`, `requestUpgrade`, `requestPlanUpgrade`.
- Do not render raw error objects or provider stack messages to users.

## Verification

Run `npm run typecheck` and `npm run lint`; use Playwright MCP for flows only in sandbox or local environments.
