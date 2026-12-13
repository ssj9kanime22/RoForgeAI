---
name: roblox-ui-from-screenshot
title: UI From Screenshot
category: Design and UI
description: Recreate a UI layout from a reference image accurately.
keywords: screenshot, reference, recreate, match, design from image
---

# UI From Screenshot

**When to use:** When the user supplies a UI reference screenshot.

## Workflow

1. Inspect the image and describe the layout grid, spacing and hierarchy before coding.
2. Extract colours (Color3), corner radii, stroke widths, fonts and approximate proportions.
3. Rebuild the structure top-down: ScreenGui, container, sections, items.
4. Match typography weights and alignment; keep the reference wording unless asked to change it.
5. Compare the rendered result to the reference and adjust the largest deviations first.

## Rules

- Do not invent a different layout.
- Preserve icons, labels and ordering from the reference.
- Note anything in the image that cannot be reproduced without an asset.

## Common mistakes

- Approximating colours by eye when the image shows them.
- Changing the design "for the better" unasked.

## Verification

- Side-by-side comparison shows the same structure and proportions.
- Colours and spacing are close to the reference.
