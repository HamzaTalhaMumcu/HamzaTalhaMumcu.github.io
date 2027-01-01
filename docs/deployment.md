# Deployment

## Required configuration (names only)

Never commit `.env*` files or print secret values. Configure production values in Vercel.

Public:
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
- `NEXT_PUBLIC_PADDLE_ENV=production`, `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN` (`live_...`)
- `NEXT_PUBLIC_PADDLE_PRODUCT_{STARTER,PRO,ADVANCED}_ID`
- `NEXT_PUBLIC_PADDLE_PRICE_{STARTER,PRO,ADVANCED}_{MONTHLY,YEARLY}`

Server-only:
- `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (legacy service-role fallback supported)
- `PADDLE_API_KEY`, `PADDLE_NOTIFICATION_WEBHOOK_SECRET`, `PADDLE_CHECKOUT_SIGNING_SECRET` (>= 32 bytes)
- `AI_PROVIDER_API_KEY` (or `GEMINI_API_KEY`), optional `AI_MODEL`

## Deployment checklist

1. CI (`typecheck`, `lint`, `test`, migration sequence validation, and local Supabase migration reset) passes.
2. New migrations reviewed; apply to production only with explicit owner approval. `0014_security_and_integrity.sql` and `0015_webhook_claim_leases.sql` are **not** auto-applied.
3. Paddle webhook endpoint `https://www.pitlo.me/api/webhooks/paddle` subscribed to all handled customer/subscription/transaction events.
4. Supabase Auth redirect URLs include `https://www.pitlo.me/auth/callback`.
5. Deploy via Vercel after approval (production deploy is denied in OpenCode config).
6. Smoke check public pages, auth redirect, pricing preview (live token), and webhook delivery logs.

## Rollback / safety

- Do not reset or rewrite migration history.
- If a migration causes issues, add a new corrective migration; coordinate DB changes with app deploy.
- Paddle live changes (subscription updates, refunds, cancels) require explicit approval; use sandbox for testing.

## CI

- `.github/workflows/ci.yml`: Node 24 install, typecheck, lint, and unit tests. This workspace copy is currently untracked, so it is not part of GitHub Actions until it is added to the repository.
- `.github/workflows/supabase-migrations.yml`: pinned Supabase CLI 3.2.0 / PostgreSQL 15, contiguous migration-sequence validation, and a clean local `supabase db reset`; the production deploy job remains disabled (`if: ${{ false }}`).
- Isolated branch validation passed on 2027-01-01: [run 53114746698](https://github.com/HamzaTalhaMumcu/HamzaTalhaMumcu.github.io/actions/runs/53114746698) applied migrations `0001`–`0015`, checked webhook lease/token behavior and RLS ownership, and skipped production deploy. This does not inspect or change production migration state.

## Production migration runbook (manual)

This is documentation only. Do not run these steps without explicit owner approval.

### Preconditions and backup

1. Confirm the production project, current migration history, and exact pending migrations in the Supabase dashboard or an owner-approved read-only session. Do not infer the applied state from local files.
2. Require green typecheck, lint, unit tests, and a successful clean local Supabase CLI reset for the exact release commit. Confirm that the production PostgreSQL major version is supported by the pinned CLI.
3. Review the SQL, grants, RLS policies, webhook RPC signatures, and application compatibility together. `0014` and `0015` change webhook ownership/idempotency behavior, so schedule a coordinated release window with webhook error monitoring ready.
4. Take a managed database backup/PITR restore point and record its timestamp. Prove that the backup can be restored into an isolated non-production project before relying on it.

### Apply and verify

1. Freeze release changes and record the application commit and migration versions in the change record.
2. Apply only the verified pending migrations, in numeric order, using the owner-approved Supabase migration procedure. Never edit migration history or run a blanket reset against production.
3. Confirm the resulting migration history and inspect the expected tables, columns, indexes, constraints, RPC definitions, function grants, RLS policies, and triggers.
4. Deploy the application version compatible with the new RPC signatures in the same coordinated release. Do not leave an incompatible webhook handler running across the schema cutover.
5. Verify normal authenticated access and inspect Paddle delivery status for valid signatures, successful acknowledgements, retryable failures, and duplicate-event handling. Do not create real transactions or replay payment events as a smoke test.

### Failure recovery

- Stop the rollout and preserve sanitized diagnostics. Do not drop tables, reset production, edit migration history, or assume a reverse SQL migration is safe.
- Prefer a new forward corrective migration. Restore from the recorded backup only under the owner's recovery decision, accounting for writes received after the backup point.
- Keep the prior application rollback plan compatible with the applied schema; if it is not, use a forward application fix rather than reverting the database.
