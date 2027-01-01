---
name: nextjs-development
description: Build and change PITLO Next.js 16 App Router pages, layouts, route handlers, and Server Components safely. Use whenever work touches src/app, layouts, metadata, routing, proxy/middleware, or Next.js configuration.
---

# PITLO Next.js Development

## Rules

- Read the relevant guide in `node_modules/next/dist/docs/` before using an API; this repo runs Next.js 16 and training data may be outdated.
- App Router only. Server Components are the default; add `"use client"` only when browser state, effects, or event handlers are required.
- Keep authentication checks on the server with `createClient()` from `src/lib/supabase/server.ts`.
- Use `src/proxy.ts` (`export function proxy`) for request headers and CSP. Do not recreate `middleware.ts`; it is deprecated in this Next.js version.
- CSP nonces require the root layout to stay dynamic (`dynamic = "force-dynamic"`) and `x-nonce` to flow through `updateSession`.
- Never expose server secrets in `NEXT_PUBLIC_*` variables or Client Components.
- Server Actions belong in `src/lib/actions/*.ts` with `"use server"` and must validate auth, ownership, and input server-side.
- Use `revalidatePath` after mutations and `redirect` only outside try/catch blocks.
- Keep route protection prefixes in `src/proxy.ts` aligned with protected app routes.

## Before finishing

Run `npm run typecheck`, `npm run lint`, and `npm test`; run `npm run build` when routes, config, or client boundaries changed.
