---
name: roblox-datastore
title: DataStore and Persistence
category: Roblox Development
description: Save and load player data safely with sessions, retries and migrations.
keywords: datastore, save, load, persistence, session, migration
---

# DataStore and Persistence

**When to use:** Player profiles, currency, inventory and any progress that must persist.

## Workflow

1. Create one DataStore per game with a versioned key scheme such as `Player_<userId>`.
2. Load on PlayerAdded, retry with exponential backoff, and reconcile defaults for missing fields.
3. Save on PlayerRemoving, BindToClose and periodically; guard against duplicate writes with a session lock.
4. Version the schema and migrate old profiles instead of dropping fields.

## Rules

- Never save in a loop without throttling.
- Always pcall DataStore calls.
- Never store secrets or enormous tables in a profile.

## Common mistakes

- Overwriting a profile with defaults when load fails.
- Saving every tick and hitting request limits.

## Verification

- Rejoining restores the exact previous state.
- A failed load does not wipe existing data.
