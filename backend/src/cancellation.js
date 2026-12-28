// Rules for POST /orders/{id}/cancel.

import { CheckoutError } from './checkout.js';

export const CANCEL_WINDOW_MINUTES = 10;
/** Scheduled orders can be cancelled until the kitchen starts on them. */
export const SCHEDULED_NOTICE_MINUTES = 30;
export const MAX_REASON_LENGTH = 200;
const CANCELLABLE_STATUSES = ['received', 'preparing'];

export function cancellableUntil(order) {
  if (order.scheduled_for) {
    return new Date(new Date(order.scheduled_for).getTime() - SCHEDULED_NOTICE_MINUTES * 60_000);
  }
  return new Date(new Date(order.created_at).getTime() + CANCEL_WINDOW_MINUTES * 60_000);
}

export function assertCancellable(order, now = new Date()) {
  if (order.status === 'cancelled') {
    throw new CheckoutError(409, 'Order is already cancelled');
  }
  if (order.refunded_cents > 0) {
    throw new CheckoutError(409, 'Refunded orders cannot be cancelled');
  }
  if (!CANCELLABLE_STATUSES.includes(order.status)) {
    throw new CheckoutError(409, 'Order has already left the kitchen');
  }
  if (order.delivery_method === 'TELEPORT' && !order.scheduled_for) {
    throw new CheckoutError(409, 'Teleported orders arrive instantly and cannot be cancelled');
  }
  if (now > cancellableUntil(order)) {
    throw new CheckoutError(409, 'The cancellation window has closed');
  }
}

export function normalizeReason(reason) {
  const text = String(reason ?? '').trim();
  if (text.length > MAX_REASON_LENGTH) {
    throw new CheckoutError(400, `Reason must be ${MAX_REASON_LENGTH} characters or fewer`);
  }
  return text || null;
}
