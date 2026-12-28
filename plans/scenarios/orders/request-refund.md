---
type: scenario
id: TS-119
title: Request a refund for a late order
story: US-105
created_date: 2026-12-28
priority: high
verification_strategy: auto
---

## Prerequisites

- User is signed in
- User has a delivered or in progress order

## Test Steps

1. Open the account page
2. Request a refund
3. Choose "It arrived late" and send

## Expected Behaviour

- The order shows the refunded amount: the delivery fee and 10% of the food
- The refund cannot be requested a second time
- The total spent is reduced by the refund
