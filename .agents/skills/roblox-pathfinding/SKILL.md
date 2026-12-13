---
name: roblox-pathfinding
title: Pathfinding
category: Roblox Game Systems
description: Compute and follow paths with PathfindingService and handle failure.
keywords: pathfinding, path, navigate, waypoint, moveto
---

# Pathfinding

**When to use:** NPC movement across terrain and around obstacles.

## Workflow

1. Create a path with `PathfindingService:CreatePath` and agent parameters sized to the NPC.
2. Compute with `Path:ComputeAsync(start, goal)` and check `Path.Status == Enum.PathStatus.Success`.
3. Follow waypoints, checking `Humanoid.MoveToFinished` and recomputing on blockage.
4. Subscribe to `Path.Blocked` and recompute with throttling.

## Rules

- Always handle failure with a fallback (direct move or idle).
- Throttle recomputation per NPC.
- Recompute when the target moves significantly.

## Common mistakes

- Assuming ComputeAsync always succeeds.
- Recomputing every frame for every NPC.

## Verification

- NPC reaches the goal in a play test.
- Blocked path triggers a recompute, not a freeze.
