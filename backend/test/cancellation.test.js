import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { assertCancellable, cancellableUntil, normalizeReason } from '../src/cancellation.js';

const placedAt = new Date('2026-12-01T12:00:00Z');
const order = (overrides = {}) => ({
  status: 'received',
  delivery_method: 'STANDARD',
  created_at: placedAt,
  scheduled_for: null,
  ...overrides,
});
const minutesLater = (minutes) => new Date(placedAt.getTime() + minutes * 60_000);

describe('cancellableUntil', () => {
  test('gives ten minutes from placing the order', () => {
    assert.deepEqual(cancellableUntil(order()), minutesLater(10));
  });

  test('runs until half an hour before a scheduled delivery', () => {
    const scheduled = order({ scheduled_for: minutesLater(180) });
    assert.deepEqual(cancellableUntil(scheduled), minutesLater(150));
  });
});

describe('assertCancellable', () => {
  test('allows a fresh order', () => {
    assert.doesNotThrow(() => assertCancellable(order(), minutesLater(2)));
  });

  test('refuses once the window has closed', () => {
    assert.throws(() => assertCancellable(order(), minutesLater(11)), { statusCode: 409 });
  });

  test('refuses an order that is already cancelled', () => {
    assert.throws(() => assertCancellable(order({ status: 'cancelled' }), minutesLater(1)), {
      message: 'Order is already cancelled',
    });
  });
});

describe('normalizeReason', () => {
  test('trims the reason and treats blank as none', () => {
    assert.equal(normalizeReason('  changed my mind '), 'changed my mind');
    assert.equal(normalizeReason('   '), null);
  });

  test('refuses a reason over 200 characters', () => {
    assert.throws(() => normalizeReason('x'.repeat(201)), { statusCode: 400 });
  });
});

describe('assertCancellable, other refusals', () => {
  test('refuses an order that has been refunded', () => {
    assert.throws(() => assertCancellable(order({ refunded_cents: 100 }), minutesLater(1)), {
      message: 'Refunded orders cannot be cancelled',
    });
  });

  test('refuses an order that has left the kitchen', () => {
    assert.throws(() => assertCancellable(order({ status: 'delivered' }), minutesLater(1)), {
      message: 'Order has already left the kitchen',
    });
  });

  test('refuses an instant teleport, but not a scheduled one', () => {
    assert.throws(() => assertCancellable(order({ delivery_method: 'TELEPORT' }), minutesLater(1)), { statusCode: 409 });
    const scheduled = order({ delivery_method: 'TELEPORT', scheduled_for: minutesLater(180) });
    assert.doesNotThrow(() => assertCancellable(scheduled, minutesLater(1)));
  });
});
