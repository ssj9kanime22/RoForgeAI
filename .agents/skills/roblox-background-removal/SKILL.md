---
name: roblox-background-removal
title: Background Removal
category: Image and Thumbnail
description: Produce transparent PNG assets from images with plain backgrounds.
keywords: background removal, transparent, png, cutout, alpha
---

# Background Removal

**When to use:** Creating decals, icons and stickers from existing artwork.

## Workflow

1. Inspect the background: uniform colour, gradient or complex scene.
2. Remove the dominant background colour with a tolerance, then refine edges.
3. Preserve soft edges and hair-like detail where possible.
4. Export PNG with alpha and verify transparency exists.

## Rules

- Never claim transparency without checking the alpha channel.
- Keep the original intact.
- For complex scenes, say a manual mask is required.

## Common mistakes

- Hard colour-key removing part of the subject.
- Exporting JPEG which destroys transparency.

## Verification

- The PNG has an alpha channel with transparent corners.
- The subject edge has no background halo.
