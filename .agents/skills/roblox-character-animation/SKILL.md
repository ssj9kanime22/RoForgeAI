---
name: roblox-character-animation
title: Character Animation
category: Animation
description: Play animations on Roblox characters with correct priorities and replication.
keywords: character animation, animator, animationtrack, priority, r6, r15
---

# Character Animation

**When to use:** Custom idles, walks, attacks and emotes on player characters.

## Workflow

1. Load with `Humanoid:WaitForChild("Animator"):LoadAnimation(animation)` on the owning client.
2. Set `AnimationTrack.Priority` (Idle, Movement, Action, Core) so actions override correctly.
3. Adjust `AnimationTrack:Play(fadeTime, weight, speed)` and stop previous tracks deliberately.
4. Replicate by playing on the client and letting the Animator replicate, or use a server-side Animator for NPCs.

## Rules

- R6 and R15 animations are not interchangeable.
- Do not load the same animation every frame.
- Stop tracks you started.

## Common mistakes

- Wrong priority so attacks are overridden by idle.
- Animation loaded on the server for the wrong character.

## Verification

- Animation plays for all players, not just the local one.
- Attacks visibly override idle.
