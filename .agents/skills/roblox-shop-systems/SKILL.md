---
name: roblox-shop-systems
title: Shop Systems
category: Roblox Game Systems
description: Server-validated purchases with stock, limits and restock timers.
keywords: shop, store, buy, purchase, price, stock
---

# Shop Systems

**When to use:** NPC shops, item stores, limited stock and rotating catalogues.

## Workflow

1. Define catalogue entries with id, price currency, price and stock policy in config.
2. Validate on purchase: entry exists, funds sufficient, stock available, per-player limit respected.
3. Apply the transaction atomically and replicate the new balances and stock.
4. Drive restock timers on the server and replicate remaining time.

## Rules

- Prices come from server config, never the client.
- A failed purchase must not deduct funds.
- Purchases of limited items must be serialised.

## Common mistakes

- Two players buying the last limited item.
- Recomputing price on the client and sending it.

## Verification

- Concurrent buys cannot exceed stock.
- Insufficient funds leaves balances untouched.
