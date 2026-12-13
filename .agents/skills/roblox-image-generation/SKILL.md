---
name: roblox-image-generation
title: Image Generation
category: Image and Thumbnail
description: Generate images through the configured image provider with real results.
keywords: generate image, ai image, image model, gpt-image, prompt
---

# Image Generation

**When to use:** Creating artwork, icons, thumbnails and reference concepts.

## Workflow

1. Confirm the image provider and model are configured and support image output.
2. Write a specific prompt: subject, style, lighting, composition, palette, aspect.
3. Send the request and store the returned image; verify bytes exist before display.
4. Offer regeneration with adjusted parameters rather than pretending a failed call succeeded.

## Rules

- Never fabricate an image or a URL.
- Image models differ from text models; use the image model setting.
- Keep prompts free of another creator watermarks or impersonation.

## Common mistakes

- Calling a text model for image output.
- Displaying a placeholder as a generated result.

## Verification

- The generated image data URL loads and has real dimensions.
- The provider response is not an error payload.
