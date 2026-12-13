---
name: typescript-development
title: TypeScript Development
category: General Development
description: Type-safe application code with strict mode and no any-leaks.
keywords: typescript, types, strict, generic, interface
---

# TypeScript Development

**When to use:** All application code in this repository.

## Workflow

1. Model data with interfaces in one shared types module.
2. Use discriminated unions for variants instead of optional flag soup.
3. Narrow unknown values from JSON before use.
4. Prefer `satisfies`/explicit return types on exported functions.

## Rules

- No `any` to silence an error; fix the type.
- Keep types aligned with runtime validation.
- Do not cast through `as unknown as` to bypass a real mismatch.

## Common mistakes

- Casting API responses instead of validating.
- Duplicated interface definitions drifting apart.

## Verification

- `tsc --noEmit` passes.
- No unsafe casts remain in changed files.
