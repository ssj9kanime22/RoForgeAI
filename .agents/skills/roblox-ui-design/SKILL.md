---
name: roblox-ui-design
title: Roblox UI Design
category: Design and UI
description: Build ScreenGuis with clean hierarchy, scale-based sizing and consistent styling.
keywords: ui, gui, screengui, frame, button, label, design
---

# Roblox UI Design

**When to use:** Any interface: HUDs, menus, shops, inventories, notifications.

## Workflow

1. Create a ScreenGui with `ResetOnSpawn` set intentionally and `IgnoreGuiInset` as needed.
2. Structure: container Frame → background, header, content, footer; name every instance meaningfully.
3. Size with Scale for layout and Offset only for fixed details such as borders and icons.
4. Use UICorner, UIStroke, UIPadding and UIGradient for the visual style; keep radii consistent.
5. Apply UIGridLayout or UIListLayout for repeated children instead of manual positioning.

## Rules

- AnchorPoint and Position must agree (0.5 anchor with 0.5 position centres).
- Never hardcode absolute pixel positions for responsive elements.
- Text must be readable: contrast and `TextScaled` or explicit TextSize.

## Common mistakes

- Offset-only sizing that breaks on other screens.
- Deeply nested frames with no purpose.

## Verification

- UI renders correctly at 1920x1080 and a mobile viewport.
- No overlapping or clipped text.
