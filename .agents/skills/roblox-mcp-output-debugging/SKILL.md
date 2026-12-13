---
name: roblox-mcp-output-debugging
title: MCP Output Debugging
category: Roblox Studio MCP
description: Use Studio Output and errors to locate the failing script and line.
keywords: mcp, output, error, console, debug, warning
---

# MCP Output Debugging

**When to use:** When the game errors or behaves unexpectedly and Studio is connected.

## Workflow

1. Read Output through the discovered output tool and separate errors from info logs.
2. Identify the script instance path and line from the stack trace.
3. Read that script through MCP, confirm the cause, then edit.
4. Re-run the play test and confirm the error is gone.

## Rules

- Fix causes, not messages.
- Keep the original error text in the report.
- Never disable warnings to hide a real problem.

## Common mistakes

- Guessing the failing script from the message alone.
- Suppressing errors with pcall.

## Verification

- The error no longer appears in Output after the fix.
- No new errors were introduced.
