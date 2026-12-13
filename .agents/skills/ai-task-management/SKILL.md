---
name: ai-task-management
title: Persistent Task Management
category: Core AI
description: Run long jobs as persisted tasks that survive navigation and can be retried.
keywords: task, background, queue, progress, retry, cancel, long running
---

# Persistent Task Management

**When to use:** Multi-step builds, large generations and anything that outlives a single request.

## Workflow

1. Create a task row with status queued before doing work, so it is visible immediately.
2. Append log lines as steps complete; never buffer progress only in memory.
3. Store the result (files created, errors) on the task so the UI can show it after reload.
4. On failure, set status failed with the real error and leave the task retryable.

## Rules

- A task is not resumed unless a worker actually continues it.
- Never mark complete before the final step succeeded.
- Keep logs short and useful.

## Common mistakes

- Reporting progress that only exists in the request that started the task.
- Losing the prompt when a task fails.

## Verification

- The task row shows the final status and logs after a page reload.
- A failed task can be retried with its original input.
