---
name: ai-vision-understanding
title: Image and Screenshot Understanding
category: Core AI
description: Inspect Roblox screenshots and reference images with a vision model and act on what is visible.
keywords: image, screenshot, vision, reference, studio screenshot, output window
---

# Image and Screenshot Understanding

**When to use:** When the user attaches screenshots of Studio, the Explorer, an error, a UI reference or a thumbnail.

## Workflow

1. Send the image itself to a vision-capable model as an image part, not a filename.
2. Describe what is visible: UI hierarchy, proportions, colours, materials, error text.
3. Translate the observation into concrete values (UDim2, Color3, script names, the failing line).
4. Ask for a clearer screenshot only when the visible information is genuinely insufficient.

## Rules

- Never guess image content from the filename or OCR alone.
- Preserve the reference design unless the user asks for changes.
- Respect the configured image count and size limits.

## Common mistakes

- Describing a screenshot the model never received.
- Changing a reference character design without being asked.

## Verification

- The reply references details only visible in the image.
- Generated UI matches the observed layout and colours.
