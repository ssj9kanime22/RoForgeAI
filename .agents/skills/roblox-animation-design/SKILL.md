---
name: roblox-animation-design
title: Animation Design
category: Animation
description: Plan keyframe animations with timing, easing and looping.
keywords: animation, keyframe, timeline, easing, loop, idle
---

# Animation Design

**When to use:** Character actions, idle loops, emotes and effects.

## Workflow

1. Define the motion in beats: start pose, extremes, settle, return.
2. Set keyframes at 15–30 fps with consistent spacing; add easing per keyframe.
3. Keep loops seamless by matching first and last poses.
4. Name tracks after the joints they drive.

## Rules

- Looping animations must not pop at the seam.
- Avoid animating the same joint from two tracks.
- Keep root motion out unless intended.

## Common mistakes

- Linear easing everywhere producing robotic motion.
- A loop whose last frame differs from the first.

## Verification

- Preview the animation and confirm smooth looping.
- No joint snaps between keyframes.
