---
name: roblox-combat-systems
title: Combat Systems
category: Roblox Game Systems
description: Server-validated damage, cooldowns, hit detection and death handling.
keywords: combat, damage, attack, health, hitbox, pvp
---

# Combat Systems

**When to use:** Melee, ranged, abilities and any damage exchange.

## Workflow

1. Validate the attack on the server: cooldown, range, target alive, weapon owned.
2. Use server-side hitboxes (`workspace:GetPartBoundsInBox`) rather than client hit claims.
3. Apply damage through one function that respects defence and immunity windows.
4. Handle death once, award rewards, then respawn through a single path.

## Rules

- Client sends intent, server decides the result.
- Cooldowns are tracked server-side.
- Damage numbers are never sent by the client.

## Common mistakes

- Trusting a client "I hit player X" remote.
- Double rewards when two systems detect death.

## Verification

- Attacks out of range or during cooldown deal no damage.
- Rewards are granted exactly once per kill.
