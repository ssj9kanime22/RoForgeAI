---
name: roblox-ui-grid-layout
title: UI Grid and List Layouts
category: Design and UI
description: Use UIGridLayout and UIListLayout correctly for item collections.
keywords: uigridlayout, uilistlayout, grid, list, layout, padding
---

# UI Grid and List Layouts

**When to use:** Inventories, shops, pet lists, leaderboards and any repeated items.

## Workflow

1. Add the layout to the container and let it size children; remove manual positions.
2. Set CellSize, CellPadding and FillDirection; add UIPadding on the container.
3. Use `AutomaticSize` on the container for list layouts that grow.
4. For scrolling collections, wrap in a ScrollingFrame and set AutomaticCanvasSize.

## Rules

- A child with manual Position fights the layout; clear it.
- ScrollingFrame canvas size must follow content, not a fixed number.
- Avoid mixing grid and list layouts on one container.

## Common mistakes

- Layout that produces clipped last row.
- ScrollingFrame with AutomaticCanvasSize off and too small a canvas.

## Verification

- All children are visible and evenly spaced.
- The list scrolls to the last item.
