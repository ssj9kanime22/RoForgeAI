---
name: api-development
title: API Development
category: General Development
description: Design route handlers with validation, auth and honest error statuses.
keywords: api, route, endpoint, validation, status code, rest
---

# API Development

**When to use:** Adding or changing RoForge API routes.

## Workflow

1. Authenticate first, then parse and validate the body with explicit types and ranges.
2. Return the correct status: 400/422 invalid, 401 unauthenticated, 403 forbidden, 404 missing, 428 prerequisite, 429 quota, 5xx server.
3. Never leak secrets or internal paths in error messages.
4. Keep handlers thin; put logic in lib modules so it is reusable.

## Rules

- Validate everything from the client.
- One consistent response shape.
- Log server-side detail, return safe detail.

## Common mistakes

- Returning 200 with an error field.
- Trusting body fields without checks.

## Verification

- Invalid payloads return 4xx with a useful message.
- Authorised requests return the documented shape.
