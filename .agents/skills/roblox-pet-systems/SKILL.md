---
name: roblox-pet-systems
title: Pet Systems
category: Roblox Game Systems
description: Equip, follow, store and price pets with server-authoritative ownership.
keywords: pet, pets, follow, equip, hatch, egg, income
---

# Pet Systems

**When to use:** Pet hatching, equipping, storage and pet income mechanics.

## Workflow

1. Define pet data (id, name, rarity, power, multiplier) in one shared config module.
2. Store ownership as a list of pet ids with counts on the profile; never as Instances.
3. Hatch on the server: validate egg cost, roll from a weighted table, grant the pet, replicate.
4. Spawn a following model per equipped pet using align positions or a BodyPosition, and clean up on unequip.
5. Compute income from equipped pets on the server at a fixed interval.

## Rules

- Equip limits are enforced server-side.
- Roll randomness on the server.
- Model cleanup must happen on death and unequip.

## Common mistakes

- Pets stored as Workspace instances.
- Income computed from client-reported multipliers.

## Verification

- Equipping beyond the limit is refused.
- Rejoining restores equipped pets and their income.
