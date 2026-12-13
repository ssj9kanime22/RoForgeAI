---
name: roblox-mcp-safe-execution
title: MCP Safe Execution
category: Roblox Studio MCP
description: Approve destructive Studio actions explicitly and keep an audit trail.
keywords: mcp, safe, approval, destructive, delete, audit
---

# MCP Safe Execution

**When to use:** Before any tool that deletes, overwrites, publishes or runs arbitrary code.

## Workflow

1. Classify the tool as read-only or destructive from its name and description.
2. For destructive tools, describe the effect and request explicit approval.
3. Execute only after approval, and never auto-approve by default.
4. Record tool name, arguments and result in the task log.

## Rules

- Destructive actions require confirmation; auto-approval is opt-in.
- No silent overwrite of a project or deletion of important objects.
- Keep an auditable record of every call.

## Common mistakes

- Treating a bulk delete as a normal edit.
- Auto-approving because the previous call succeeded.

## Verification

- An unapproved destructive call is refused with a clear message.
- The log lists the approved call and its result.
