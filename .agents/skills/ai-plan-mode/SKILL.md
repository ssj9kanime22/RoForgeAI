---
name: ai-plan-mode
title: Plan Mode
category: Core AI
description: Produce an implementation plan grounded in the real project before changing anything.
keywords: plan, planning, analyse, analyze, proposal, approval, steps
---

# Plan Mode

**When to use:** When the user asks for a plan, or a change touches several systems and needs approval first.

## Workflow

1. Read the relevant scripts, module layout and project memory before writing any plan step.
2. Identify the concrete files, services and RemoteEvents that must change, with exact paths.
3. Order the steps so dependencies come first (data shape, then server logic, then client UI).
4. List risks: saved data migrations, exploit surfaces, breaking existing systems.
5. Wait for approval before applying changes; do not partially implement while planning.

## Rules

- Plan against real code, never a guess about what the project might contain.
- No plan step without a target file or Studio object.
- Keep unrelated working systems out of the plan.

## Common mistakes

- Generic plans that could apply to any game.
- Planning edits to files that do not exist.

## Verification

- Every plan step names a real file or Studio instance.
- The user can approve or reject the plan without asking what a step means.
