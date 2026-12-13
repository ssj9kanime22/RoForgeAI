---
name: nextjs-development
title: Next.js Development
category: General Development
description: App Router patterns: server components, route handlers, caching and builds.
keywords: nextjs, next, app router, route handler, server component
---

# Next.js Development

**When to use:** Any work on the RoForge web application itself.

## Workflow

1. Default to server components; add "use client" only where state or events are needed.
2. Put server-only secrets in route handlers or server modules, never in client components.
3. Use `export const dynamic = "force-dynamic"` or `cache: "no-store"` for per-user data.
4. Keep route handlers thin and move logic into lib modules.
5. Run `next build` to type-check and validate the route graph.

## Rules

- Never import server-only modules into client components.
- Read `request.url` for query params in handlers.
- Return proper status codes.

## Common mistakes

- Fetching user data at module scope so it is shared between users.
- Client component importing the store.

## Verification

- `next build` passes.
- Route returns the expected status and payload.
