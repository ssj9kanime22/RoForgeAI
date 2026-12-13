---
name: roblox-mcp-connection
title: Roblox Studio MCP Connection
category: Roblox Studio MCP
description: Connect RoForge to the local Roblox Studio MCP server through the RoForge Bridge.
keywords: mcp, connection, bridge, studio, connect, disconnect, reconnect
---

# Roblox Studio MCP Connection

**When to use:** When the user wants RoForge to act inside their real Roblox Studio, or the connection is down.

## Workflow

1. Run the bridge on the machine with Studio: `npm run bridge`; it prints the local URL and a token.
2. Paste the URL and token in Roblox Studio Connection; the token is stored encrypted server-side.
3. The bridge launches the Studio MCP binary, performs the MCP initialize handshake and lists tools.
4. Verify with a read-only tool call before attempting writes.
5. On Studio restart, use Reconnect so the bridge relaunches the MCP process and re-discovers tools.

## Rules

- The website cannot spawn a local process; the bridge is the only path to Studio.
- Never expose the MCP process to the public internet; loopback plus token only.
- A provider API key is unrelated to the Studio bridge token.

## Common mistakes

- Hardcoding tool names that the installed MCP server does not expose.
- Reporting connected when the handshake failed.

## Verification

- Health shows the MCP status, server name and discovered tool count.
- A read-only Studio tool returns real content.
