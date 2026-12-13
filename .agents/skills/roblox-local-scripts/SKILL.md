---
name: roblox-local-scripts
title: LocalScripts
category: Roblox Development
description: Client behaviour, input, camera and UI that react to server state.
keywords: client, localscript, input, camera, ui, userinputservice
---

# LocalScripts

**When to use:** Anything that runs per player in StarterPlayerScripts or StarterGui.

## Workflow

1. Use `Players.LocalPlayer`, `UserInputService`, `ContextActionService` and `RunService` appropriately.
2. Request actions through RemoteEvents and render the server response; do not mutate shared state locally.
3. Debounce input and clean up connections when the UI is destroyed.
4. Use `WaitForChild` with a timeout for instances replicated from the server.

## Rules

- Client predictions must reconcile with the server result.
- Disconnect events on cleanup.
- Never put secrets in client scripts.

## Common mistakes

- Changing currency locally and expecting it to persist.
- Infinite `WaitForChild` on an instance that never replicates.

## Verification

- UI reflects server state after a refresh.
- No leaked connections after the UI closes.
