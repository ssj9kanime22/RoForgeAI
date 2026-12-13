---
name: ai-multi-step-execution
title: Multi-step Execution
category: Core AI
description: Decompose large Roblox requests and execute them in dependency order without losing progress.
keywords: multi step, workflow, sequence, large task, pipeline
---

# Multi-step Execution

**When to use:** Whole-game generation, refactors across many modules, or any request with more than four edits.

## Workflow

1. Split the request into independent units and order them by dependency.
2. Complete and verify one unit before opening the next; keep the workspace coherent.
3. Persist progress between units so an interrupted run can continue.
4. Summarise completed units and remaining units at the end.

## Rules

- Never leave the project in a half-wired state between units.
- One shared interface (module name, remote name) is decided once and reused.

## Common mistakes

- Editing ten files in parallel and losing track of interfaces.
- Declaring completion while later units are still pending.

## Verification

- Each unit has a concrete check or observable result.
- The final report lists units not finished.
