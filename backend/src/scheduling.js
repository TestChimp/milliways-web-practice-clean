// Rules for the scheduledFor field of POST /orders. Opening hours are in UTC (restaurant time).

import { CheckoutError } from './checkout.js';

export const OPENING_HOUR = 11;
export const CLOSING_HOUR = 23;
export const MIN_LEAD_MINUTES = 60;
export const MAX_DAYS_AHEAD = 7;

export function parseScheduledFor(value) {
  const date = new Date(value);
  if (typeof value !== 'string' || Number.isNaN(date.getTime())) {
    throw new CheckoutError(400, 'scheduledFor must be an ISO date and time');
  }
  return date;
}

export function minutesUntil(date, now = new Date()) {
  return Math.round((date.getTime() - now.getTime()) / 60_000);
}

export function assertSchedulable(date, deliveryMethod, now = new Date()) {
  if (deliveryMethod === 'TELEPORT') {
    throw new CheckoutError(422, 'Teleport delivery is instant and cannot be scheduled');
  }
  const lead = minutesUntil(date, now);
  if (lead < MIN_LEAD_MINUTES) {
    throw new CheckoutError(422, `Schedule at least ${MIN_LEAD_MINUTES} minutes ahead`);
  }
  if (lead > MAX_DAYS_AHEAD * 24 * 60) {
    throw new CheckoutError(422, `Schedule no more than ${MAX_DAYS_AHEAD} days ahead`);
  }
  const hour = date.getUTCHours();
  if (hour < OPENING_HOUR || hour >= CLOSING_HOUR) {
    throw new CheckoutError(422, `The kitchen delivers between ${OPENING_HOUR}:00 and ${CLOSING_HOUR}:00`);
  }
}
