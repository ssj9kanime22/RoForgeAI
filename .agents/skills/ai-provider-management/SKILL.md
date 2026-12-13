---
name: ai-provider-management
title: AI Provider Management
category: Core AI
description: Configure OpenAI-compatible, Anthropic, Groq, OpenRouter and local providers safely.
keywords: provider, openai, anthropic, ollama, api key, model, endpoint
---

# AI Provider Management

**When to use:** When AI calls fail, when adding a provider, or when choosing text, vision and image models.

## Workflow

1. Verify base URL, kind (openai or anthropic), model and whether a key is required.
2. Store keys encrypted server-side; never return them to the browser or logs.
3. Use the Authorization Bearer header for OpenAI-compatible APIs and x-api-key plus anthropic-version for Anthropic.
4. Run Test Connection before relying on the provider.
5. Select separate providers for chat, vision and image when capabilities differ.

## Rules

- A provider with no key is not ready; show Missing API Key.
- Local runtimes (Ollama, LM Studio) need no key but must be reachable.
- Do not hardcode keys or placeholders.

## Common mistakes

- Reporting Connected while the key is empty.
- Sending images to a model without vision support.

## Verification

- Test Connection returns the real model list or a precise error.
- A chat request reaches the provider the user selected.
