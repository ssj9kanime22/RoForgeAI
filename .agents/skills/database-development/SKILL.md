---
name: database-development
title: Database Development
category: General Development
description: Store records safely with migrations, defaults and per-user isolation.
keywords: database, store, persistence, migration, schema, query
---

# Database Development

**When to use:** Persisting accounts, projects, skills, providers and tasks.

## Workflow

1. Keep one table per entity with a stable id prefix.
2. Scope every read and write by owner id; never return another user rows.
3. Reconcile defaults on read so old rows gain new fields.
4. Migrate data deliberately instead of dropping columns.

## Rules

- No cross-user leakage in list endpoints.
- Write atomically; avoid partial updates.
- Never delete user data without explicit request.

## Common mistakes

- Returning all rows then filtering on the client.
- Losing data when a schema change lands.

## Verification

- A second account cannot read the first account data.
- Old rows load with defaults applied.
