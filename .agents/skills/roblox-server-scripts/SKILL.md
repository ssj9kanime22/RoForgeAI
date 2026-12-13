---
name: roblox-server-scripts
title: Server Scripts
category: Roblox Development
description: Authoritative server logic: validation, state mutation and secure remotes.
keywords: server, serverscript, authority, validation, anticheat
---

# Server Scripts

**When to use:** Currency, inventory, combat results, saving and anything a client must not control.

## Workflow

1. Validate every remote argument: type, range, ownership and cooldown.
2. Mutate state only on the server and replicate results to clients.
3. Wrap DataStore and network work in pcall with retries and backoff.
4. Log suspicious input server-side without trusting it.

## Rules

- Never trust the client for values that matter.
- No `LoadCharacter`-style resets without validation.
- Rate-limit remotes per player.

## Common mistakes

- Applying a purchase before checking funds.
- Accepting a client-supplied price.

## Verification

- Sending a forged remote payload is rejected.
- State stays consistent under repeated calls.
