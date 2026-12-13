---
name: roblox-level-design
title: Level Design
category: Game Building
description: Design challenges with clear teaching, pacing and fair difficulty.
keywords: level, pacing, challenge, obstacle, checkpoint
---

# Level Design

**When to use:** Platforming, obbies, combat arenas and puzzle rooms.

## Workflow

1. Teach the mechanic safely, then test it, then combine it with earlier mechanics.
2. Place checkpoints so failure costs a bounded amount of progress.
3. Signal hazards visually before the player can reach them.
4. Validate every jump distance against the player walk speed and jump power.

## Rules

- No unavoidable damage.
- Difficulty ramps; it does not spike randomly.
- Every level must be completable by its intended skill level.

## Common mistakes

- Blind jumps.
- Checkpoint at the start of a long section only.

## Verification

- Play test completes the level without dev tools.
- Hazards are visible before contact.
