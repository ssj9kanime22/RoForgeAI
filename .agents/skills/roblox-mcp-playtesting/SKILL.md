---
name: roblox-mcp-playtesting
title: MCP Play Testing
category: Roblox Studio MCP
description: Start, observe and stop play tests and read the results.
keywords: mcp, playtest, test, run, stop, simulate
---

# MCP Play Testing

**When to use:** After a change that must be verified in a running game.

## Workflow

1. Start a play test through the discovered play/start tool.
2. Wait for the test to reach a running state before reading output.
3. Read Output and errors, and capture a screenshot when visual state matters.
4. Stop the test and report exactly what was observed.

## Rules

- Always stop a test you started.
- Never claim a test passed without reading its result.
- Do not run destructive play tests on the user project without approval.

## Common mistakes

- Reading output before the test started.
- Leaving a play test running and blocking later edits.

## Verification

- Test status transitions to running and then stopped.
- Output lines correspond to the change under test.
