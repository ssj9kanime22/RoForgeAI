---
name: roblox-admin-systems
title: Admin Systems
category: Roblox Game Systems
description: Command handling restricted to verified user ids with an audit trail.
keywords: admin, command, moderator, ban, kick, permissions
---

# Admin Systems

**When to use:** Admin commands, moderation tools and debug utilities.

## Workflow

1. Store admin user ids in a server-only config module.
2. Parse commands on the server and verify the caller id against the allow list before any effect.
3. Log every command with caller, target, arguments and result.
4. Separate destructive commands (ban, wipe, kick) behind an extra confirmation.

## Rules

- Never trust a client-supplied admin flag.
- Admin config never replicates to clients.
- Every command must be auditable.

## Common mistakes

- Checking admin status on the client.
- A wipe command without confirmation.

## Verification

- A non-admin caller is rejected server-side.
- Command log records the action and result.
