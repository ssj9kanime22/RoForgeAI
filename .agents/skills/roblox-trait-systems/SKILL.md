---
name: roblox-trait-systems
title: Trait Systems
category: Roblox Game Systems
description: Random traits with rarity weights and computed stat bonuses.
keywords: trait, traits, rarity, bonus, roll, stats
---

# Trait Systems

**When to use:** Pets, items or characters with rolled modifiers.

## Workflow

1. Define traits with weight, stat modifiers and display data in config.
2. Roll with a weighted random on the server and store the trait id with the entity.
3. Compute final stats by applying trait modifiers in one function used everywhere.
4. Show trait effects in the UI from the same computation.

## Rules

- Weights are relative; validate the table sums sensibly.
- Never store the computed total instead of the inputs.
- Rolling happens server-side only.

## Common mistakes

- Applying the same modifier twice on rejoin.
- Displaying a bonus different from the applied one.

## Verification

- Distribution over many rolls matches weights approximately.
- Stored trait reproduces the same stats after reload.
