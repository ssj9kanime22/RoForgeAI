---
name: roblox-game-testing
title: Game Testing
category: Game Building
description: Verify mechanics, data and multiplayer behaviour before release.
keywords: test, qa, verify, multiplayer, regression
---

# Game Testing

**When to use:** Before shipping any feature.

## Workflow

1. List the behaviours that must hold, including failure cases.
2. Play test each: happy path, invalid input, and the data save/rejoin path.
3. Test with two clients for anything replicated.
4. Check Output for new errors and warnings after each scenario.
5. Record results, including what could not be tested here.

## Rules

- A passing build is not a passing test.
- Test the failure cases, not just the happy path.
- Report untested items explicitly.

## Common mistakes

- Single-client testing of a multiplayer feature.
- Testing only after the change without a baseline.

## Verification

- Each listed behaviour was observed.
- No new Output errors.
