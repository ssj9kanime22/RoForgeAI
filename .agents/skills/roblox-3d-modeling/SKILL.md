---
name: roblox-3d-modeling
title: 3D Modeling
category: 3D and Modeling
description: Build Roblox models from parts, meshes and unions with clean hierarchy.
keywords: 3d, model, part, mesh, union, build, viewport
---

# 3D Modeling

**When to use:** Props, characters, environment assets and model creation.

## Workflow

1. Decide primitive parts vs MeshPart; use parts for hard geometry, meshes for organic shapes.
2. Build with consistent scale (studs) and set PrimaryPart for easy transforms.
3. Group related parts into a Model with a sensible name and anchored root.
4. Set Anchored on static geometry and CanCollide appropriately.
5. Export or save as a package for reuse.

## Rules

- Keep part counts reasonable; merge where possible.
- Never leave unanchored parts in static scenery.
- Name every model and part meaningfully.

## Common mistakes

- Thousands of tiny parts for one shape.
- Model without a PrimaryPart, breaking transforms.

## Verification

- Model loads and is fully anchored where expected.
- Scale is consistent with the game world.
