---
name: mcp-development
title: MCP Development
category: General Development
description: Implement MCP clients and servers over stdio: handshake, tools, results.
keywords: mcp, jsonrpc, stdio, protocol, client, server
---

# MCP Development

**When to use:** Working on the RoForge Bridge or any MCP integration.

## Workflow

1. Send `initialize` with protocolVersion and clientInfo, then `notifications/initialized`.
2. Exchange newline-delimited JSON-RPC 2.0 messages over the child process stdio.
3. Call `tools/list` and follow `nextCursor`; cache tool schemas.
4. Call `tools/call` with `{ name, arguments }` and interpret `content` plus `isError`.
5. Handle process exit with restart and backoff, then re-initialise and re-list tools.

## Rules

- Never invent tool names; discover them.
- Match argument names to the tool input schema exactly.
- Keep stdout clean JSON; log to stderr.

## Common mistakes

- Writing logs to stdout and corrupting the JSON stream.
- Skipping the initialized notification.

## Verification

- A handshake succeeds and tools are listed.
- A tool call returns content, not a protocol error.
