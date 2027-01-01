---
name: technical-seo
description: Maintain PITLO metadata, canonical URLs, sitemap, robots, structured data, and public marketing page semantics. Use when editing public pages, layout metadata, sitemap.ts, or robots.ts.
---

# PITLO Technical SEO

## Rules

- Canonical origin is `https://www.pitlo.me` across metadata, sitemap, robots, and structured data. Keep CNAME/domain consistency in mind.
- Public indexable pages need unique `title`, `description`, and `alternates.canonical`; private app routes (`/dashboard`, `/projects`, `/profile`, `/feedback`) must stay `noindex`.
- Update `src/app/sitemap.ts` when adding public pages (currently `/`, `/pricing`, `/terms`, `/privacy`, `/refunds`; `/welcome` is noindex and excluded).
- Keep structured data valid JSON-LD and only describe real features (no claims of proven results).
- Keep Paddle checkout/pricing markup accessible and crawlable text present for plan terms.
- Never expose authenticated user data in metadata or public caches.

## Verification

Inspect rendered `<head>` output and sitemap after changes; run typecheck/lint.
