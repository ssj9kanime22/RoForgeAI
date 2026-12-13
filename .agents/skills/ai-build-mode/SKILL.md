---
name: ai-build-mode
title: Build Mode
category: Core AI
description: Execute an approved plan with real file and Studio operations, then report results.
keywords: build, implement, execute, apply, create, do it
---

# Build Mode

**When to use:** After the user approves a plan, or for a small request where the intent is unambiguous.

## Workflow

1. Re-read each file you are about to change so the edit matches current content.
2. Apply the smallest coherent edit per file; preserve unrelated functions and formatting.
3. Create missing folders/modules in the same place the project already keeps them.
4. Run the relevant check (typecheck, build, or a Studio read) after the edits.
5. Report what was written, what passed, and what still needs the user (API key, Studio, device).

## Rules

- Do not silently change architecture or add dependencies.
- If a step fails, diagnose before retrying the same action.
- Never overwrite user scripts with a rewrite when a targeted edit works.

## Common mistakes

- Claiming success without a check.
- Refactoring unrelated code because it looked messy.

## Verification

- The edited files contain the requested behaviour.
- A build or typecheck ran after the change.
