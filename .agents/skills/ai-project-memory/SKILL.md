---
name: ai-project-memory
title: Project Memory
category: Core AI
description: Keep per-project memory accurate: structure, decisions, bugs and unfinished tasks.
keywords: memory, remember, context, decisions, project state
---

# Project Memory

**When to use:** When starting work in a project, or after a decision that future turns must respect.

## Workflow

1. Load only the memory of the current project id; never blend two games.
2. Record decisions with the reason, not just the outcome.
3. Update the memory when a bug is fixed or a system is replaced so stale facts do not survive.
4. Store unfinished tasks explicitly so a later session can resume them.

## Rules

- One project, one memory.
- Memory is a summary, never a replacement for reading current files.
- Delete or correct wrong memories instead of layering new ones.

## Common mistakes

- Carrying a pet-system decision into a different game.
- Trusting memory over the current file content.

## Verification

- The memory names the actual architecture in use.
- No conflicting decisions remain for the same system.
