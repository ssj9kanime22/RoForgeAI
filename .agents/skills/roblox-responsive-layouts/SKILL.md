---
name: roblox-responsive-layouts
title: Responsive Layouts
category: Design and UI
description: Make UI adapt across resolutions with scale, aspect constraints and anchors.
keywords: responsive, scale, aspect, anchor, uiscale, constraint
---

# Responsive Layouts

**When to use:** Layouts that must look right on phone, tablet and desktop.

## Workflow

1. Set `UIAspectRatioConstraint` on elements that must keep proportions.
2. Use `UISizeConstraint` for min/max sizes instead of one fixed size.
3. Anchor to the intended edge and use Scale positions for fluid placement.
4. Add a `UIScale` driven by viewport width for typography consistency.

## Rules

- Every element needs a defined behaviour when the viewport shrinks.
- Prefer constraints over magic numbers.
- Keep the visual hierarchy at all sizes.

## Common mistakes

- Nested Scale plus Offset that double-counts.
- Aspect ratio constraints that fight a grid layout.

## Verification

- Resize the viewport in Studio and confirm nothing overlaps.
- Proportions hold on ultrawide and phone widths.
