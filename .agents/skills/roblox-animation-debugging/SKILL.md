---
name: roblox-animation-debugging
title: Animation Debugging
category: Animation
description: Diagnose animations that do not play, loop badly or fight each other.
keywords: animation bug, not playing, priority, loop, animation debug
---

# Animation Debugging

**When to use:** When an animation is invisible, stuck or overridden.

## Workflow

1. Confirm the animation asset id loads (owner permissions, published state).
2. Check that the Animator exists on the humanoid and the track was loaded on the right client.
3. Inspect Priority conflicts between tracks.
4. Verify looped/looped-off settings and that `Stopped` is handled.

## Rules

- Check asset ownership before debugging code.
- One track per joint chain at a time.
- Log track states rather than guessing.

## Common mistakes

- Animating an NPC on the client only.
- Assuming an unpublished animation loads for other players.

## Verification

- The animation plays for every client.
- No competing tracks remain active.
