---
name: roblox-events
title: Live Events and Timed Content
category: Roblox Game Systems
description: Schedule and sync events across servers using server time.
keywords: event, seasonal, timer, schedule, limited, update
---

# Live Events and Timed Content

**When to use:** Seasonal events, limited drops, rotating modes and timed rewards.

## Workflow

1. Define event windows as UTC timestamps in shared config.
2. Derive active state from `workspace:GetServerTimeNow()` or `os.time()` on the server.
3. Replicate event state and remaining time to clients on join and on change.
4. Grant event rewards once per player per event, tracked in the profile.

## Rules

- Never trust client clocks.
- Event content must be removable without breaking saves.
- Reward claims are idempotent.

## Common mistakes

- Client-side countdown deciding eligibility.
- Rewards granted every time the event state syncs.

## Verification

- Outside the window the event is inactive everywhere.
- A player can claim exactly once.
