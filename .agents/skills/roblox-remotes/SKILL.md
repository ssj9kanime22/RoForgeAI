---
name: roblox-remotes
title: Remote Events and Functions
category: Roblox Development
description: Design remote payloads and validate them server-side.
keywords: remote, remoteevent, remotefunction, network, payload, replication
---

# Remote Events and Functions

**When to use:** Any client-server action: purchases, equips, attacks, UI requests.

## Workflow

1. Use RemoteEvent for fire-and-forget actions and RemoteFunction only when a return value is needed.
2. Define payload shapes in a shared module so client and server agree.
3. Validate on the server: player owns the item, values in range, action allowed now.
4. Send results back through a separate RemoteEvent rather than yielding the client.

## Rules

- RemoteFunctions can yield forever; never call one from a hot loop.
- Never pass Instances the client could forge in place of ids.
- One remote per feature, not per object.

## Common mistakes

- Trusting a client-supplied amount.
- Using RemoteFunction for high-frequency combat.

## Verification

- Forged payloads are rejected.
- Round-trip latency does not stall the client.
