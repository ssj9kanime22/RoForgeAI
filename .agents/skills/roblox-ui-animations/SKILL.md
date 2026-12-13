---
name: roblox-ui-animations
title: UI Animations
category: Design and UI
description: Animate UI with TweenService, easing and clean cancellation.
keywords: animation, tween, easing, transition, ui animation
---

# UI Animations

**When to use:** Menus opening, buttons reacting, notifications appearing.

## Workflow

1. Create tweens with `TweenService:Create` and an explicit TweenInfo (time, easing, style).
2. Animate Position, Size, BackgroundTransparency and Rotation, not scripts.
3. Cancel or reuse the existing tween when the state changes again to avoid fighting.
4. Keep durations short (0.15–0.35s) and use consistent easing.

## Rules

- Do not animate in a RenderStepped loop what a tween can do.
- Store the active tween and cancel it on re-trigger.
- Animations must not block input.

## Common mistakes

- Two tweens fighting over the same property.
- Long slow animations that feel unresponsive.

## Verification

- Repeated clicks leave the element in the final state.
- No tween warnings in Output.
