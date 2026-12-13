---
name: roblox-performance
title: Performance
category: Roblox Development
description: Keep frame time and network usage low as the game scales.
keywords: performance, lag, fps, optimise, optimize, memory, network
---

# Performance

**When to use:** When the game stutters, uses too much network, or grows to many parts and players.

## Workflow

1. Profile before optimising: microprofiler, script activity and network stats.
2. Reduce per-frame work: cache lookups, avoid `FindFirstChild` in loops, batch updates.
3. Merge parts, use `StreamingEnabled`, and set `CanTouch`/`CanQuery` off where unused.
4. Move heavy work off the main thread with `task.defer` or Actors where appropriate.
5. Limit replication by sending only changed values.

## Rules

- Do not optimise without a measurement.
- Prefer fewer, larger updates over many tiny remotes.
- Never trade correctness for speed silently.

## Common mistakes

- Adding wait loops to "fix" lag.
- Running per-player loops on the server every frame.

## Verification

- Measured frame time or network usage improves.
- Gameplay behaviour is unchanged.
