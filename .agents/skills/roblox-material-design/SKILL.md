---
name: roblox-material-design
title: Materials and Surface Appearance
category: 3D and Modeling
description: Choose materials, colours and textures that read well under lighting.
keywords: material, texture, color, surfaceappearance, pbr, lighting
---

# Materials and Surface Appearance

**When to use:** Making models look intentional rather than flat.

## Workflow

1. Pick materials that match the object (Metal, Wood, Fabric, Neon for emissive).
2. Use Color3 tints on materials rather than replacing textures.
3. For PBR, use SurfaceAppearance with ColorMap, NormalMap, RoughnessMap and MetalnessMap.
4. Check the result under the game lighting; Neon ignores shadows.

## Rules

- Consistency beats variety: limit the palette.
- Neon is for light sources, not decoration.
- Texture sizes should stay reasonable.

## Common mistakes

- SmoothPlastic everywhere.
- Overusing Neon so nothing stands out.

## Verification

- Materials render as intended in Studio lighting.
- No missing or stretched textures.
