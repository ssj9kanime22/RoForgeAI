---
name: roblox-game-optimization
title: Game Optimization
category: Game Building
description: Improve frame rate and memory across the whole experience.
keywords: optimize game, fps, memory, streaming, load time
---

# Game Optimization

**When to use:** When the game is heavy, slow to load or stutters.

## Workflow

1. Measure: client frame time, server step time, memory and network.
2. Fix the largest contributor first: too many parts, per-frame loops, big textures.
3. Enable StreamingEnabled for large worlds and tune radius.
4. Reduce texture sizes and remove unused assets.
5. Re-measure and compare.

## Rules

- Optimise by measurement, not intuition.
- Do not degrade gameplay clarity to gain fps.
- Keep a before/after number.

## Common mistakes

- Removing gameplay systems to fix rendering cost.
- Optimising only the client while the server stalls.

## Verification

- Before/after measurements show improvement.
- Gameplay behaves identically.
