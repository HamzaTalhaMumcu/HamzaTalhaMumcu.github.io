# PITLO

PITLO is an AI advertising SaaS being built with Next.js, TypeScript, Tailwind CSS, and Supabase.

## Current product

The current foundation includes:

- Public landing, login, and signup pages
- Supabase Auth with cookie-backed session refresh
- Protected dashboard and project routes
- Project create, list, edit, and delete flows
- Supabase PostgreSQL migration with ownership-focused RLS policies
- A real AI product insight engine that generates an audience, pain points, positioning, and promise
- Campaign strategy with channels, messaging pillars, and creative directions
- Starter hooks and ad copy persisted per project
- Persistent Brand Brain context used in AI generations
- Competitor URL analysis and differentiation insights
- Style-controlled creative variations
- Direct-response psychological angles with fear, curiosity, and ROI hooks
- Copy-paste creative cards with visual briefs and UGC scripts
- On-demand A/B hook variants
- Draft Campaign → Ad Set → Ad assembly from generated outputs
- In-app feedback form with Supabase persistence and ownership-focused RLS
- Free, Starter, Pro, and Advanced plan definitions shown in the dashboard

The insight engine uses Gemini. The server visits the product URL,
extracts the page content, and sends it to Gemini together with the user's advertising brief.
Users never enter an API key; configure `AI_PROVIDER_API_KEY` (or the legacy-compatible
`GEMINI_API_KEY`) and optionally `AI_MODEL`. Production plan quotas are defined in
`src/lib/billing/config.ts` and applied from the user's verified subscription.

## Billing

Paddle is the payment provider for checkout, subscription webhooks, and the hosted
customer portal. Free includes 3 AI analyses per month and 1 project. Paid plans
are Starter ($19.99/month or $199.90/year), Pro ($49.99/month or $499.90/year),
and Advanced ($99.99/month or $999.90/year). Their product and monthly/yearly
price IDs are configured in `src/lib/billing/paddle-tiers.ts`. New paid checkout
is accepted only when the Paddle price has the matching amount and billing cycle
and a 7-day trial. This application is locked to Paddle Production.

Set these Production environment variables:

- Public: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
  `NEXT_PUBLIC_PADDLE_ENV=production`, `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN`
  (must start with `live_`), and the three `NEXT_PUBLIC_PADDLE_PRODUCT_*_ID`
  plus the three `NEXT_PUBLIC_PADDLE_PRICE_*_MONTHLY` and three
  `NEXT_PUBLIC_PADDLE_PRICE_*_YEARLY` IDs.
- Server-only: `SUPABASE_SECRET_KEY`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
  `PADDLE_API_KEY`, `PADDLE_NOTIFICATION_WEBHOOK_SECRET`, and
  `PADDLE_CHECKOUT_SIGNING_SECRET`. The older Supabase `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  and `SUPABASE_SERVICE_ROLE_KEY` names remain supported as fallbacks.
- Application: either `AI_PROVIDER_API_KEY` or `GEMINI_API_KEY`.

The public token and catalog IDs are safe for the browser; API and signing
secrets must never use a `NEXT_PUBLIC_` prefix. Missing catalog IDs, an
unconfigured 7-day trial, or a missing client token leaves paid pricing
unavailable and checkout disabled. `supabase/migrations/0013_enforce_plan_entitlements.sql`
adds database-level protection for project limits, monthly analysis quotas,
campaign writes, and full Brand Brain fields; apply it to the target database
before enabling the complete plan system. The webhook URL is
`https://www.pitlo.me/api/webhooks/paddle`; subscribe it to customer create/update,
subscription create/update/activate/trialing/resume/past-due/pause/cancel,
transaction complete/past-due/payment-failed events. Paddle's signed webhook is
the source of truth for subscription state, and paid access requires the latest
recorded subscription transaction to be completed. The app also verifies a
server-generated HMAC identity signature before associating webhook data with a
user.

## Local development

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local` and add the required Supabase, Paddle Production, and AI provider values. Never use Paddle IDs or tokens from another environment.

3. Apply `supabase/migrations/0001_initial_schema.sql` through
   `0011_paddle_fulfillment.sql` in version order to a local or new Supabase project.

4. Start the development server:

   ```bash
   npm run dev
   ```

## Verification

```bash
npm run typecheck
npm run lint
npm run build
```
