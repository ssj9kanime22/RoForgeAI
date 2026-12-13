---
name: roblox-mcp-script-editing
title: MCP Script Editing
category: Roblox Studio MCP
description: Read and edit scripts inside Studio with minimal, verified changes.
keywords: mcp, script, edit, write, source, studio script
---

# MCP Script Editing

**When to use:** When the user asks RoForge to change a script that lives in Studio.

## Workflow

1. Read the current script source first and confirm its full instance path.
2. Compute the smallest edit that achieves the goal; preserve unrelated code and comments.
3. Write the new source through the discovered write tool and read it back to confirm.
4. Report the instance path and a summary of the changed lines.

## Rules

- Never overwrite a script you have not read in this session.
- Keep the ScriptType (Script, LocalScript, ModuleScript) unchanged unless requested.
- Confirm before replacing an entire script body.

## Common mistakes

- Writing a full rewrite when one function needed fixing.
- Editing a same-named script in the wrong service.

## Verification

- Reading the script back returns the new source.
- The instance path matches the user request.
