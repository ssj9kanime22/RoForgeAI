---
name: roblox-security
title: Security and Exploit Prevention
category: Roblox Development
description: Close client-trust holes and keep server state authoritative.
keywords: security, exploit, cheat, hack, validation, anti cheat
---

# Security and Exploit Prevention

**When to use:** Before shipping, and whenever a feature accepts client input or grants value.

## Workflow

1. List every remote and ask what a cheater gains by abusing it.
2. Validate ownership, cooldowns, ranges and prices on the server.
3. Keep admin config and API-like keys in ServerStorage or server settings, never in replicated places.
4. Rate-limit remote handlers and log anomalies.
5. Remove debug commands from production scripts.

## Rules

- Client values are hints, never authority.
- Never send the full profile to the client.
- No secret strings in ReplicatedStorage.

## Common mistakes

- Trusting `Humanoid.WalkSpeed` as a speed limit.
- Paying out rewards before validating the source event.

## Verification

- A forged remote cannot create currency or items.
- No secrets exist in client-replicated instances.
