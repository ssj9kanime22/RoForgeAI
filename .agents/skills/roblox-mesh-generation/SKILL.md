---
name: roblox-mesh-generation
title: Mesh Generation
category: 3D and Modeling
description: Produce real mesh data and prepare it for Roblox import.
keywords: mesh, meshpart, generate, obj, glb, import
---

# Mesh Generation

**When to use:** When a shape cannot be built from primitives and a mesh is required.

## Workflow

1. Generate geometry procedurally (vertices, indices, normals) or from an imported file.
2. Export as OBJ or GLB with correct winding order and UVs.
3. Import into Studio and convert to MeshPart; set CollisionFidelity and RenderFidelity.
4. Verify the mesh actually exists on disk before claiming it was generated.

## Rules

- Never claim a mesh exists without a valid file.
- Respect Roblox triangle and texture limits.
- Keep UVs clean to avoid stretched textures.

## Common mistakes

- Reporting a generated model when only a prompt was produced.
- Inverted normals causing invisible faces.

## Verification

- The exported file opens and has non-zero triangles.
- The MeshPart renders in Studio.
