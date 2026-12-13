---
name: roblox-inventory-systems
title: Inventory Systems
category: Roblox Game Systems
description: Store items with counts, stack limits, ordering and fast lookup.
keywords: inventory, items, backpack, slots, stack, equip
---

# Inventory Systems

**When to use:** Any game where players hold items, tools or collectibles.

## Workflow

1. Model the inventory as a map of itemId to count plus an ordered slot list.
2. Provide add, remove, has and count functions with validation of stack limits.
3. Replicate only deltas to the client and rebuild the UI from state.
4. Handle full inventory explicitly with a clear user-facing result.

## Rules

- One module owns inventory mutations.
- Ids are stable; display names live in config.
- Never let the client choose a slot for a server-granted item.

## Common mistakes

- Storing item Instances in the profile.
- Duplicating items when two systems add concurrently.

## Verification

- Add then remove returns to the original state.
- Concurrent grants do not duplicate or drop items.
