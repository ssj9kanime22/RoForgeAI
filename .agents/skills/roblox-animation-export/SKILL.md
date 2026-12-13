---
name: roblox-animation-export
title: Animation Export
category: Animation
description: Export animation data and prepare it for Roblox use.
keywords: animation export, keyframe sequence, fbx, publish, animation id
---

# Animation Export

**When to use:** When the user wants an animation usable in Studio or another tool.

## Workflow

1. Export the keyframe sequence as .rbxm or the motion as FBX/GLB.
2. Confirm the file exists and contains keyframes before reporting success.
3. For Roblox use, explain publishing through Studio or the Asset Manager to obtain an animation id.
4. Record the animation id and rig type in project memory.

## Rules

- Never invent an animation id.
- Match rig type between animation and character.
- Keep the source file alongside the export.

## Common mistakes

- Claiming an animation was uploaded when it was only exported.
- Exporting R15 motion for an R6 rig.

## Verification

- The exported file opens and plays.
- The animation id, if produced, is recorded.
