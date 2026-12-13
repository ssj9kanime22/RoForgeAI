---
name: roblox-rigging
title: Rigging
category: Animation
description: Build and validate rigs with correct joint hierarchy and motor setup.
keywords: rig, joint, motor6d, bone, skeleton, humanoid
---

# Rigging

**When to use:** Custom characters, NPCs and animated props.

## Workflow

1. Create a HumanoidRootPart, torso and limb chain matching the target rig type.
2. Connect parts with Motor6D joints named after the standard joint names.
3. Add a Humanoid and set RigType (R6 or R15) correctly.
4. Test with a default animation pack to confirm joints move as expected.

## Rules

- Joint names must match Roblox expectations for animation retargeting.
- One Motor6D per joint.
- Keep part naming consistent with the rig standard.

## Common mistakes

- Welds where Motor6D is required, so animation does nothing.
- Missing HumanoidRootPart.

## Verification

- Default animations move the correct limbs.
- No detached parts during motion.
