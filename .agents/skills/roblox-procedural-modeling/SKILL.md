---
name: roblox-procedural-modeling
title: Procedural Modeling
category: 3D and Modeling
description: Generate structures from parameters: trees, buildings, terrain props.
keywords: procedural, generate, parametric, random, scatter
---

# Procedural Modeling

**When to use:** Repeated or randomised structures such as forests, cities, rocks.

## Workflow

1. Define parameters (count, size range, seed) and use a seeded RNG for repeatability.
2. Compose from primitives with randomised rotation and scale within limits.
3. Anchor all output and parent into a dedicated folder or model.
4. Expose the parameters so the user can re-run with different values.

## Rules

- Seeded randomness so results are reproducible.
- Bound total part count.
- Clean up the previous generation before re-running.

## Common mistakes

- Unbounded loops creating thousands of parts.
- Unseeded randomness making iteration impossible.

## Verification

- Same seed produces the same layout.
- Part count stays within the intended budget.
