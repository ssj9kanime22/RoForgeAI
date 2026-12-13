---
name: debugging-and-testing
title: Debugging and Testing
category: General Development
description: Reproduce, isolate, fix and verify — without hiding failures.
keywords: debug, test, reproduce, verify, regression, fix bug
---

# Debugging and Testing

**When to use:** Any bug report or failed check.

## Workflow

1. Reproduce the failure and capture the exact error and conditions.
2. Narrow it to the smallest failing path by inspection and logging.
3. Fix the cause, keeping unrelated behaviour unchanged.
4. Re-run the reproduction and the nearest existing test or build.
5. Report what passed, and what could not be verified here.

## Rules

- Do not weaken assertions or suppress errors to pass.
- A green unrelated test does not prove the fix.
- One fix per cause.

## Common mistakes

- Changing the test to match broken behaviour.
- Declaring success from a build alone.

## Verification

- The original failure no longer reproduces.
- Relevant checks pass unchanged.
