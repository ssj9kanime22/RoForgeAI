---
name: react-development
title: React Development
category: General Development
description: Component design, hooks, state and effect correctness.
keywords: react, hooks, state, component, useeffect
---

# React Development

**When to use:** Frontend work in RoForge.

## Workflow

1. Keep state as low as possible; derive what can be computed.
2. Use effects only for external synchronisation (fetch, subscriptions) and always clean up.
3. Guard async state updates against unmount and stale responses.
4. Split large components and keep rendering logic pure.

## Rules

- Never mutate state objects in place.
- Provide stable keys in lists.
- Handle loading, empty, error and success states.

## Common mistakes

- Fetching in an effect without abort or ignore flag.
- Deriving state that should be computed.

## Verification

- The component renders all four states correctly.
- No React warnings in the console.
