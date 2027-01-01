# PITLO & Pitora design system

## Direction

PITLO uses an **editorial industrial** visual language: clear typographic hierarchy, measured grids, quiet surfaces, and purposeful data density. The interface should feel like a practical business workspace, not a generic AI template. Avoid decorative gradients, neon, glass effects, oversized rounding, and motion that does not help a task.

Pitora may share these foundations in the future, but it does not exist in this codebase. PITLO remains a standalone application with no Pitora routes, runtime packages, or product dependencies.

## Color tokens

Tokens are defined in `src/app/globals.css` and exposed to Tailwind utilities:

| Token | Value | Use |
| --- | --- | --- |
| Ink Black | `#191B18` | Primary text, navigation, high-contrast surfaces |
| Warm Ivory | `#F2F0E8` | Main canvas |
| Clay Orange | `#D95D38` | Brand accent and highlights |
| Stone Grey | `#C9C7BD` | Dividers, outlines, secondary structure |
| Olive | `#74785C` | Secondary surfaces and restrained status cues |

`--pitlo-clay-ink` and `--pitlo-olive-ink` are dark text-safe companions for small labels and controls; use the brighter brand tones as accents rather than small body text. The core Ink/Ivory pair measures 15.19:1 contrast. Warm Ivory on Olive measures 4.02:1, so normal-sized text on Olive surfaces uses white (4.58:1) instead.

## Type and layout

- Geist Sans remains the UI and body face; Geist Mono marks identifiers, indices, and compact metadata.
- Georgia is used selectively for large editorial headings.
- App content uses a restrained, responsive workspace shell: fixed desktop navigation, compact mobile menu, and a fluid content column.
- Tables and ordered rows are preferred where data relationships matter; cards are reserved for bounded groups and empty states.
- The same CSS tokens and component conventions can be adopted by Pitora without introducing a monorepo or a shared runtime package.

## Shared UI primitives

Global styles centralize the palette, focus ring, reduced-motion behavior, form-control borders, and common classes: `.pitlo-kicker`, `.pitlo-card`, `.pitlo-primary-button`, `.pitlo-secondary-button`, and `.pitlo-nav-link`. Route-specific layouts remain responsible for their own information hierarchy.

Interactive forms retain their existing Server Actions, validation, pending state, and accessible status/error roles. Authentication and checkout flows continue using their existing Supabase and Paddle integrations.

## Current page families

- Public marketing: `/`, `/pricing`, and legal pages.
- Authentication: login, signup, reset, and password-update routes.
- Workspace: dashboard/projects, campaign details, profile/billing, and in-app feedback.
- `/welcome` remains a checkout completion route and is marked `noindex`.

The former `/support` landing page and its navigation/footer/profile links were removed from the product surface and sitemap. In-app `/feedback` remains available for general questions, bugs, and product feedback; Paddle subscription and billing routes are unchanged.
