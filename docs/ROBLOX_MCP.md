# Roblox Studio connection (local bridge + official MCP)

RoForge does not simulate Roblox Studio. It talks to a **real MCP server** running on the machine
that has Studio installed, through the **RoForge Bridge**. If the bridge or the MCP server is not
running, the UI reports the exact failure instead of pretending to be connected.

## Architecture

```
RoForge web app / desktop app
        │  HTTP + bearer token, loopback only
        ▼
RoForge Bridge  (bridge/index.mjs, 127.0.0.1:4477)
        │  MCP stdio transport (newline-delimited JSON-RPC 2.0)
        ▼
Roblox Studio MCP server (child process, official server)
        │
        ▼
Roblox Studio (open place)
```

- The bridge owns the MCP child process: `initialize` → `notifications/initialized` → `tools/list`.
- Tool definitions are **discovered at runtime**. Nothing is hardcoded; unknown tools are listed as
  the server reports them.
- `/call` forwards `tools/call` with your arguments and returns the real MCP result or error.
- The listener binds `127.0.0.1` only and requires `Authorization: Bearer <token>`. It is never
  exposed to the public internet, and it does not grant file-system or shell access to the app.

## Start the bridge

```bash
# on the machine running Roblox Studio
export ROFORGE_MCP_COMMAND="npx -y @roblox/studio-mcp"   # your installed Studio MCP server
export ROFORGE_BRIDGE_PORT=4477                          # optional
export ROFORGE_BRIDGE_TOKEN="$(openssl rand -hex 24)"     # optional, generated if unset
npm run bridge
```

The bridge prints:

```
RoForge Bridge listening on http://127.0.0.1:4477
token: <token>
MCP: npx -y @roblox/studio-mcp (starting)
```

Set `ROFORGE_MCP_COMMAND` to whatever command starts your Studio MCP server. If your installation
uses a different transport, run it in stdio mode — the bridge speaks standard MCP stdio.

## Connect RoForge

1. Open **Roblox Studio Connection**.
2. Enter the bridge URL (`http://127.0.0.1:4477`) and the token, press **Save**.
3. Press **Refresh health**. You should see the MCP status, the server name and the tool count.
4. Press **Load tools** to see exactly what the server exposes.
5. Ask the assistant for an operation, or run a tool directly from the page.

The URL and token are stored encrypted (`secrets` table); the token is never returned to the browser
(`hasToken: true/false` only).

## Permissions and safety

- Tools whose names/descriptions match destructive patterns (delete, destroy, remove, overwrite,
  execute, run script, …) are flagged `dangerous: true`.
- Unless **Settings → Roblox → auto-approve** is on, dangerous calls require an explicit confirmation
  in the UI before the bridge forwards them.
- The agent never silently overwrites a project or deletes objects: destructive steps are listed in
  the plan and executed one at a time with a result logged to the task.
- Reconnecting after Studio restarts: press **Reconnect** (the bridge restarts the MCP child process
  and re-discovers tools).

## Example workflow

> "Create a folder called UFOSystem in ReplicatedStorage and put the required ModuleScripts inside it."

1. **Plan mode** inspects the project and produces the steps and the tool calls it intends to make.
2. Approve, and **Build mode** calls the discovered tools (`create_folder`, `create_script`, …)
   against your open Studio place.
3. Each call's real result is appended to the task log; failures are shown verbatim.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `No RoForge Bridge configured` | URL/token not saved | Save them in the connection page |
| `Bridge unreachable` | bridge not running / wrong port | `npm run bridge`, check the port |
| `MCP server is starting` | Studio not open yet | Open a place, then Reconnect |
| `401` from the bridge | token mismatch | Re-copy the token printed at startup |
| `0 tools` | server exposes no tools / wrong command | Check `ROFORGE_MCP_COMMAND`, run it manually |
| Tool call error | Studio-side rejection | The message comes from Studio/MCP — read it verbatim |

## Honest limitations

- RoForge cannot install or license Roblox Studio or the Studio MCP server for you.
- Tool names and capabilities are whatever your MCP server exposes; features the server lacks (e.g.
  play-test control) are reported as unavailable rather than faked.
- Screenshot capture and Output reading work only if the MCP server implements those tools.
