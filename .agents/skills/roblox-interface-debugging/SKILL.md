---
name: roblox-interface-debugging
title: Interface Debugging
category: Design and UI
description: Diagnose invisible, mis-sized or non-interactive UI.
keywords: ui bug, invisible, zindex, click, ui debug, not showing
---

# Interface Debugging

**When to use:** When UI does not appear, is clipped, or buttons do not respond.

## Workflow

1. Check the chain: Enabled, Visible, transparency and ZIndex of every parent.
2. Verify the ScreenGui parent (PlayerGui vs StarterGui) and ResetOnSpawn behaviour.
3. Check sizing: zero size, Scale 0, or a layout overriding position.
4. Confirm input reachability: an invisible Frame with Active=true can block clicks.
5. Inspect for duplicate GUIs created on respawn.

## Rules

- Fix the actual cause; do not raise ZIndex until it "works".
- Remove duplicate GUIs instead of hiding them.
- Check both client and server code paths that create the UI.

## Common mistakes

- Setting BackgroundTransparency on a button but leaving a blocking frame above it.
- Creating the GUI in a LocalScript that never runs.

## Verification

- The element is visible and clickable in a play test.
- Only one instance of the GUI exists after respawn.
