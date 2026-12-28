// Rules for POST /orders/{id}/refund.

import { CheckoutError } from './checkout.js';

export const REFUND_WINDOW_HOURS = 24;
export const REFUND_REASONS = ['LATE', 'WRONG_ITEM', 'MISSING_ITEM', 'COLD_FOOD'];
const LATE_FOOD_PERCENT = 10;

/** Refund requests are accepted for a day after the order was due. */
export function refundableUntil(order) {
  const due = new Date(order.scheduled_for ?? order.created_at);
  return new Date(due.getTime() + REFUND_WINDOW_HOURS * 3_600_000);
}

export function assertRefundable(order, now = new Date()) {
  if (order.status === 'cancelled') {
    throw new CheckoutError(409, 'Cancelled orders are not charged, so there is nothing to refund');
  }
  if (order.refunded_cents > 0) {
    throw new CheckoutError(409, 'Order has already been refunded');
  }
  if (now > refundableUntil(order)) {
    throw new CheckoutError(409, 'The refund window has closed');
  }
}

/** A late order gets the delivery fee and 10% of the food back. Anything else gets the food back. */
export function maxRefundCents(order, reason) {
  const foodCents = Math.max(0, order.subtotal_cents - order.discount_cents);
  const dueCents =
    reason === 'LATE'
      ? order.delivery_fee_cents + Math.round((foodCents * LATE_FOOD_PERCENT) / 100)
      : foodCents;
  return Math.min(dueCents, order.total_cents - order.refunded_cents);
}

/** The amount to pay back: what the guest asked for, or everything they are due. */
export function refundAmountCents(order, reason, requestedCents = null) {
  const maxCents = maxRefundCents(order, reason);
  if (maxCents <= 0) {
    throw new CheckoutError(422, 'Nothing can be refunded on this order');
  }
  if (requestedCents !== null && requestedCents > maxCents) {
    throw new CheckoutError(422, `The most that can be refunded is ₭${(maxCents / 100).toFixed(2)}`);
  }
  return requestedCents ?? maxCents;
}

export function parseRefundRequest(body) {
  if (!REFUND_REASONS.includes(body.reason)) {
    throw new CheckoutError(400, 'A refund reason is required');
  }
  const amountCents = body.amountCents ?? null;
  if (amountCents !== null && (!Number.isInteger(amountCents) || amountCents <= 0)) {
    throw new CheckoutError(400, 'Refund amount must be a positive number of cents');
  }
  return { reason: body.reason, amountCents };
}
