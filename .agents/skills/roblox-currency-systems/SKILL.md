---
name: roblox-currency-systems
title: Currency Systems
category: Roblox Game Systems
description: Multiple currencies with safe grant, spend and formatting.
keywords: currency, coins, cash, gems, money, balance
---

# Currency Systems

**When to use:** Coins, gems, tokens, rebirth currency and any economy value.

## Workflow

1. Keep a currency table on the profile with numeric defaults for each currency.
2. Expose `grant`, `spend` and `getBalance`; spend returns a success flag.
3. Replicate balance changes through one remote with the new value.
4. Format large numbers with suffixes for UI and keep raw numbers in data.

## Rules

- Spending must be atomic: check then subtract in one server function.
- Never allow negative balances.
- Only the server changes balances.

## Common mistakes

- Client-side subtraction with a later server sync.
- Rounding errors from float accumulation on prices.

## Verification

- A purchase with insufficient funds changes nothing.
- Balance survives rejoin exactly.
