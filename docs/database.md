# Database

Supabase PostgreSQL project ref: `zrcjjisdqvzzowtpdjjd`.

## Migrations

Apply in version order to a local/new environment only. Production application requires explicit owner approval.

| File | Purpose |
| --- | --- |
| `0001`–`0003` | Initial schema, ad request, ad variants alignment |
| `0004`, `0008` | `ai_usage` quota table/repair |
| `0005` | Feedback table/RLS |
| `0006` | `subscriptions` table/RLS |
| `0007` | MVP capabilities: Brand Brain fields, competitors, campaigns/ad sets/ads |
| `0009`, `0010` | Campaign column/platform repairs |
| `0011` | Paddle fulfillment tables/functions (`customers`, `paddle_transactions`, `processed_webhooks`) |
| `0012` | Atomic Paddle subscription upsert |
| `0013` | Plan entitlement RPCs/triggers (`user_has_plan`, AI quota, project limit, starter/Brand Brain triggers) |
| `0014` | Security/integrity hardening: trial-aware `user_has_plan`, authoritative quota, atomic `save_project_insights`/`save_hook_variants`/`create_draft_campaign`, verified-only Paddle binding, stronger campaign RLS chain, downgrade-safe triggers, webhook claim/release |
| `0015` | Webhook claim leases: stale-claim recovery, claim-token-guarded completion/release, and retryable responses while another delivery is processing |

## Key tables and policies

- `profiles`: user-owned profile + Brand Brain fields; premium fields gated by `starter` on insert/change.
- `projects`: user-owned; insert trigger enforces plan project limits (1/20/unlimited/unlimited).
- `product_analyses`, `advertising_strategies`, `ad_variants`: project-linked outputs filtered by plan before persistence.
- `campaigns` → `campaign_ad_sets` → `campaign_ads`: RLS validates full ownership chain to `projects.user_id`; insert trigger requires `starter` or higher; updates/archives remain allowed after downgrade.
- `ai_usage`: one row per user; `period_start` month + `generations`; quota enforced inside `save_project_insights` / `save_hook_variants` / `consume_ai_generation`.
- `customers`, `subscriptions`, `paddle_transactions`: Paddle mirrors written only by service-role RPCs from verified webhooks. Subscription upsert preserves existing user binding and never matches by email.
- `processed_webhooks`: event_id primary key and `processing`/`processed` status. `claim_processed_webhook` returns a unique claim token, permits recovery after a five-minute stale lease, and distinguishes busy deliveries from completed events. Completion/release require the current claim token.

## Entitlement logic (`0014`)

`user_has_plan(p_user_id, minimum_plan)` considers subscriptions that are not cancelled, have a `provider_subscription_id`, and have status `active` or `trialing`:
- `active`: latest transaction (by `paddle_last_event_at`) must be `completed` or `paid`.
- `trialing`: allowed unless latest transaction is `past_due` or `canceled`.

Client-side `resolvePaddleEntitledPlan` mirrors this logic and is covered by unit tests.

## Rules for new migrations

- New numbered file only (`0015_*.sql`); never edit applied migrations.
- `security definer` functions set `search_path = public, pg_temp`; revoke from `public, anon, authenticated` and grant only required role.
- User-callable RPCs assert `auth.uid() = p_user_id` and resource ownership.
- All public tables have RLS.
