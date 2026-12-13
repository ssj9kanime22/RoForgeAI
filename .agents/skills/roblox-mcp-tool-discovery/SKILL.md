---
name: roblox-mcp-tool-discovery
title: MCP Tool Discovery
category: Roblox Studio MCP
description: Read the live tool list and input schemas instead of assuming capabilities.
keywords: mcp, tools, discovery, schema, capabilities, list
---

# MCP Tool Discovery

**When to use:** Before planning any Studio operation, and when a requested feature may not be supported.

## Workflow

1. Call `tools/list` through the bridge and follow `nextCursor` for pagination.
2. Read each tool name, description and JSON input schema before calling it.
3. Map the user request onto an existing tool; if none matches, say which capability is missing.
4. Refresh the list after a reconnect or a tools/list_changed notification.

## Rules

- Only call tools that appear in the discovered list.
- Never invent tool names or argument shapes.
- Describe unsupported operations honestly.

## Common mistakes

- Assuming a fixed set of Roblox MCP tool names.
- Passing arguments that do not match the schema.

## Verification

- Every executed call matches a discovered tool and its schema.
- The reported tool count equals the discovered count.
