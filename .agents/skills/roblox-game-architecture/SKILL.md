---
name: roblox-game-architecture
title: Roblox Game Architecture
category: Roblox Development
description: Design a modular server-authoritative structure that scales with new systems.
keywords: architecture, structure, framework, systems, modular, bootstrap
---

# Roblox Game Architecture

**When to use:** New projects, or when adding systems that must fit an existing codebase.

## Workflow

1. Define the shared data contract (player profile shape, remote payloads) before systems.
2. Create one server bootstrap that loads service modules in order and exposes them to each other.
3. Give each system its own module folder: data, logic, remotes, config.
4. Keep configuration tables in a single shared module so balance changes stay in one place.
5. Document remote names and payloads in the project memory.

## Rules

- Server owns state; client renders it.
- No system reaches into another system internals; use exported functions.
- One source of truth per piece of data.

## Common mistakes

- Giant single server script.
- Two modules both writing the same saved field.

## Verification

- Adding a system requires no edits to unrelated modules.
- Only one module mutates each saved field.
