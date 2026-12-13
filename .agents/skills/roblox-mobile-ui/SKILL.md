---
name: roblox-mobile-ui
title: Roblox Mobile UI
category: Design and UI
description: Design touch-first UI with safe areas, large targets and thumb reach.
keywords: mobile, touch, phone, tablet, safe area, thumb
---

# Roblox Mobile UI

**When to use:** Any game played on phones or tablets.

## Workflow

1. Keep interactive elements at least 44px equivalent and inside `GuiService:GetGuiInset()` bounds.
2. Place primary actions in the lower third for thumb reach; avoid the top corners.
3. Use `UIScale` or a viewport-size listener to adapt rather than fixed pixel layouts.
4. Test with a mobile emulator viewport in Studio.

## Rules

- Never hide critical UI under the default jump button area.
- Avoid hover-only affordances.
- Support both portrait and landscape where relevant.

## Common mistakes

- Desktop-sized panels on a phone.
- Tiny close buttons.

## Verification

- All controls are reachable and tappable on a 390px wide viewport.
- No content sits under the notch or system bars.
