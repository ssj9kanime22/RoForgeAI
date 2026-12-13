---
name: roblox-asset-import-export
title: Asset Import and Export
category: 3D and Modeling
description: Move models, images and audio between RoForge and Roblox Studio.
keywords: import, export, asset, rbxm, obj, fbx, gltf
---

# Asset Import and Export

**When to use:** Getting assets in or out of the project.

## Workflow

1. Export models as .rbxm or .rbxmx and meshes as OBJ/GLB where appropriate.
2. Record the real file path and confirm the file exists after writing.
3. For Studio import, use the MCP/Studio import path or instruct the user precisely.
4. Never claim an asset is uploaded to Roblox unless an upload call succeeded.

## Rules

- Every export must produce a real, openable file.
- Report unsupported formats instead of silently converting.
- Keep originals when converting.

## Common mistakes

- Claiming an upload that never happened.
- Exporting a model without its child assets.

## Verification

- The exported file opens in Studio or a viewer.
- Asset appears in the Asset Library after import.
