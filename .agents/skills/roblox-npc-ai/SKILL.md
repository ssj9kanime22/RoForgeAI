---
name: roblox-npc-ai
title: NPC AI
category: Roblox Game Systems
description: State-machine NPCs with perception, aggro and server-side decisions.
keywords: npc, ai, enemy, aggro, state machine, behaviour
---

# NPC AI

**When to use:** Enemies, villagers, bosses and any autonomous character.

## Workflow

1. Model behaviour as states (idle, patrol, chase, attack, dead) with explicit transitions.
2. Run decisions on the server on a fixed interval, not every frame.
3. Use `Humanoid:MoveTo` plus pathfinding for navigation and `Magnitude` for range checks.
4. Keep NPC count bounded and pool/respawn instead of spawning unbounded actors.

## Rules

- NPC damage is applied server-side.
- Never run per-NPC loops without a shared scheduler.
- Clean up connections when an NPC dies.

## Common mistakes

- One `while true` loop per NPC.
- Client-side hit detection deciding NPC damage.

## Verification

- NPC transitions states as expected in a play test.
- CPU stays stable with many NPCs.
