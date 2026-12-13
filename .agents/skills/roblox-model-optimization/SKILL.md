---
name: roblox-model-optimization
title: Model Optimization
category: 3D and Modeling
description: Reduce draw calls, part counts and triangle budgets.
keywords: optimize model, part count, lod, merge, triangle, performance model
---

# Model Optimization

**When to use:** Before shipping heavy scenery or character assets.

## Workflow

1. Measure part and triangle counts per model.
2. Merge static geometry with unions or meshes; delete hidden interior parts.
3. Set CanCollide/CanTouch/CanQuery off for decorative parts.
4. Use lower-detail meshes (LOD) for distant objects.

## Rules

- Do not reduce detail below what the player sees.
- Keep collision simple and separate from visuals.
- Re-measure after optimising.

## Common mistakes

- Collision meshes as detailed as the visual mesh.
- Unions with hundreds of parts causing load cost.

## Verification

- Part and triangle counts drop measurably.
- Visual quality is preserved at gameplay distance.
