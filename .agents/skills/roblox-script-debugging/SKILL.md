---
name: roblox-script-debugging
title: Roblox Script Debugging
category: Roblox Development
description: Find the real cause of a Luau error before changing code.
keywords: debug, bug, error, stack trace, output, nil, fix
---

# Roblox Script Debugging

**When to use:** When a script errors, behaves incorrectly, or the user reports something not working.

## Workflow

1. Read the Output error and stack trace; identify the first failing line and its script.
2. Reproduce the bug deterministically (play test, specific input) before editing.
3. Trace the data flow that produces the bad value; inspect related modules, not just the failing line.
4. Fix the cause, not the symptom; keep unrelated working code untouched.
5. Re-run the reproduction to confirm the fix.

## Rules

- Never silence an error with pcall unless failure is expected.
- One fix per cause; do not bundle refactors.
- Explain the cause in the report.

## Common mistakes

- Adding `if not x then return end` to hide a nil.
- Fixing the caller while the data shape is wrong.

## Verification

- The original reproduction no longer errors.
- No new warnings in Output.
