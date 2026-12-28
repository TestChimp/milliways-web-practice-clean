---
type: scenario
id: TS-121
title: Filter order history by status
story: US-105
created_date: 2026-12-28
priority: low
verification_strategy: auto
---

## Prerequisites

- User is signed in
- User has a cancelled and a received order

## Test Steps

1. Open the account page
2. Show only cancelled orders

## Expected Behaviour

- Only the cancelled order is listed
- The order count and total spent do not change
