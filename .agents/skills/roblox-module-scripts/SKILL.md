---
name: roblox-module-scripts
title: ModuleScripts
category: Roblox Development
description: Write reusable Luau modules with clear public interfaces and safe requires.
keywords: module, modulescript, require, interface, library
---

# ModuleScripts

**When to use:** Shared logic, data definitions, helpers and system services.

## Workflow

1. Return a table with named functions; keep internal helpers local.
2. Cache `require` results once per script; never require inside a loop or hot path.
3. Accept a config table rather than reading globals.
4. Document each exported function with a short comment describing parameters and returns.

## Rules

- A module must not depend on the script that requires it.
- No side effects at require time beyond initialising local state.
- Client and server variants are separate files when behaviour differs.

## Common mistakes

- Requiring the same module repeatedly in a loop.
- Module that starts loops as soon as it is required.

## Verification

- Public functions behave per their documented contract.
- Requiring the module twice does not duplicate work.
