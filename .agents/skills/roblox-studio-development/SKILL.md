---
name: roblox-studio-development
title: Roblox Studio Development
category: Roblox Development
description: Understand the Studio data model, services, edit/play modes and file layout.
keywords: studio, explorer, services, workspace, replicatedstorage, play test
---

# Roblox Studio Development

**When to use:** Any task that maps a request onto Roblox instances and services.

## Workflow

1. Place shared modules in ReplicatedStorage, server logic in ServerScriptService, UI in StarterGui or StarterPlayerScripts.
2. Use ServerStorage for server-only assets; never replicate secrets or admin config to clients.
3. Check the Explorer path of every instance you create so the hierarchy stays predictable.
4. Use play tests to confirm behaviour; Studio edit mode does not run scripts the same way.

## Rules

- Respect the existing folder structure.
- Never place server logic in StarterPlayerScripts.
- Do not create duplicate service folders.

## Common mistakes

- Putting server modules in ReplicatedStorage.
- Assuming a script runs in edit mode.

## Verification

- Every new instance has a deterministic Explorer path.
- A play test reproduces the intended behaviour.
