---
name: roblox-gamepasses
title: Gamepasses and Monetisation
category: Roblox Game Systems
description: Verify purchases with MarketplaceService before granting anything.
keywords: gamepass, monetisation, monetization, robux, purchase, developer product
---

# Gamepasses and Monetisation

**When to use:** Gamepass perks, developer products and premium benefits.

## Workflow

1. Use `MarketplaceService:UserOwnsGamePassAsync` on the server before granting perks.
2. Handle `ProcessReceipt` for developer products, returning `PurchaseGranted` only after the grant succeeds.
3. Re-check ownership on join so perks restore correctly.
4. Make grants idempotent using the receipt PurchaseId.

## Rules

- Never grant from a client signal alone.
- ProcessReceipt must be idempotent and persistent.
- Handle pending purchases explicitly.

## Common mistakes

- Granting twice for the same receipt.
- Returning PurchaseGranted before the data save.

## Verification

- Replaying a receipt does not duplicate the grant.
- Perks restore on rejoin.
