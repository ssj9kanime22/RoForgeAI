---
name: ai-error-recovery
title: Error Recovery
category: Core AI
description: Diagnose provider, network and tool failures and recover without fabricating success.
keywords: error, failure, retry, 401, 429, timeout, recover
---

# Error Recovery

**When to use:** When a provider request, Studio call or generation fails.

## Workflow

1. Read the exact status and message before changing anything.
2. Map 401/403 to credentials, 404 to endpoint or model, 429 to quota, 5xx to the provider.
3. Fix the cause (key, model, endpoint) rather than retrying the identical request.
4. Tell the user what is required if the fix is outside the app (billing, local Studio, API key).

## Rules

- Never invent a result after a failure.
- Never swap providers silently to hide an error.
- Keep the user input so a retry is possible.

## Common mistakes

- Retrying a 401 unchanged.
- Hiding a provider error behind a generic message.

## Verification

- The error text names the cause and the next action.
- A retry only happens after the cause changed.
