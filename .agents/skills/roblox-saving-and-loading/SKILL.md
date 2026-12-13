---
name: roblox-saving-and-loading
title: Saving and Loading
category: Roblox Game Systems
description: Profile lifecycle: load, reconcile defaults, autosave, shutdown and migration.
keywords: save, load, autosave, profile, bindtoclose, migration
---

# Saving and Loading

**When to use:** Any persistent player state and schema change.

## Workflow

1. Define a default profile function that returns a fresh deep copy for every player.
2. Load with retries; on repeated failure use defaults but never overwrite the stored data.
3. Reconcile missing fields recursively so new keys appear in old saves.
4. Autosave on an interval and on PlayerRemoving; flush in `game:BindToClose`.
5. Bump a schema version and migrate step by step.

## Rules

- Deep copy defaults; never share a table between players.
- pcall every DataStore call.
- Never drop unknown fields silently.

## Common mistakes

- Returning the same default table instance for everyone.
- Saving during shutdown without yielding properly.

## Verification

- New fields appear for an old profile.
- Shutdown saves do not lose progress.
