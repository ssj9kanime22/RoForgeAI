---
name: roblox-terrain-design
title: Terrain Design
category: Game Building
description: Shape terrain with the terrain API for believable environments.
keywords: terrain, voxel, hill, water, sculpt, material
---

# Terrain Design

**When to use:** Landscapes, islands, caves and natural environments.

## Workflow

1. Use `workspace.Terrain:FillBlock/FillBall/FillRegion` or the terrain editor for shapes.
2. Layer materials (Grass, Rock, Sand, Water) for readable ground types.
3. Smooth transitions and avoid floating voxels.
4. Set water properties and test swimming/walking transitions.

## Rules

- Terrain voxels are 4 studs; design at that scale.
- Keep collision consistent with visuals.
- Test player traversal across terrain edges.

## Common mistakes

- Jagged voxel cliffs at gameplay scale.
- Water above walkable paths.

## Verification

- Player walks and swims as intended.
- Terrain has no holes into the void.
