---
name: roblox-luau
title: Luau Language
category: Roblox Development
description: Write correct Luau: types, tables, iteration, task scheduling and Roblox API usage.
keywords: luau, lua, syntax, types, task.wait, table, script
---

# Luau Language

**When to use:** Any script authoring or review in RoForge Code Studio.

## Workflow

1. Use local variables, `--!strict` types for modules, and explicit return types on public functions.
2. Iterate with `ipairs`/`pairs` or generalised iteration `for i, v in list do`; prefer `table` library helpers.
3. Schedule with `task.wait`, `task.spawn`, `task.defer`; never legacy `wait()` or `spawn()`.
4. Use `Vector3`, `CFrame`, `UDim2`, `Color3` constructors rather than raw numbers.
5. Guard every service call with existence checks when the API may be unavailable in edit mode.

## Rules

- Services come from `game:GetService("Name")`.
- Client code never trusts remote input.
- Avoid global variables; state lives in modules.

## Common mistakes

- Using `wait()` which throttles and is deprecated.
- Indexing a possibly-nil instance without checking.

## Verification

- No deprecated global functions remain.
- Type annotations match the values actually returned.
