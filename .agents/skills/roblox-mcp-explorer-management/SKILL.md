---
name: roblox-mcp-explorer-management
title: MCP Explorer Management
category: Roblox Studio MCP
description: Create folders, instances and hierarchy inside Studio without breaking structure.
keywords: mcp, explorer, folder, instance, hierarchy, reparent
---

# MCP Explorer Management

**When to use:** Creating folders and instances such as the UFOSystem folder in ReplicatedStorage.

## Workflow

1. Search the Explorer for an existing instance with the target name before creating one.
2. Create the folder or instance under the exact parent path requested.
3. Create children inside the new parent and set properties that matter (Name, Value, Class).
4. Read the hierarchy back to confirm placement.

## Rules

- Idempotent: re-running the same request must not create duplicates.
- Never move or delete user instances without approval.
- Respect existing naming conventions.

## Common mistakes

- Creating a second folder because the first lookup used the wrong parent.
- Deleting an existing folder to "recreate" it.

## Verification

- Explorer shows one instance at the expected path.
- Children exist with the intended classes.
