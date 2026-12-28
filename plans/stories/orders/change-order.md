---
type: story
id: US-105
title: Guests change their mind after ordering
created_date: 2026-12-28
priority: high
---

## Summary

Guests can cancel an order shortly after placing it, ask for a refund when something went wrong, schedule a delivery for later and filter their order history.

## Business rules

- An order can be cancelled for 10 minutes after placing, or until 30 minutes before a scheduled delivery. Teleported and refunded orders cannot be cancelled.
- Cancelled orders are not charged and do not count towards the total spent.
- One refund per order, up to 24 hours after it was due. A late order returns the delivery fee and 10% of the food; other reasons return the food.
- Deliveries can be scheduled 1 hour to 7 days ahead, between 11:00 and 23:00 UTC. Teleport cannot be scheduled.
