import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { assertRefundable, maxRefundCents, refundAmountCents, refundableUntil } from '../src/refunds.js';

const order = (overrides = {}) => ({
  status: 'received',
  created_at: new Date('2026-12-01T12:00:00Z'),
  scheduled_for: null,
  subtotal_cents: 4000,
  discount_cents: 1680,
  delivery_fee_cents: 800,
  tip_cents: 400,
  total_cents: 3520,
  refunded_cents: 0,
  ...overrides,
});

describe('refund amounts', () => {
  test('gives back the discounted food for a wrong item', () => {
    assert.equal(maxRefundCents(order(), 'WRONG_ITEM'), 2320);
  });

  test('gives back the delivery fee and 10% of the food for a late order', () => {
    assert.equal(maxRefundCents(order(), 'LATE'), 800 + 232);
  });

  test('uses the requested amount when it is within the limit', () => {
    assert.equal(refundAmountCents(order(), 'COLD_FOOD', 500), 500);
    assert.equal(refundAmountCents(order(), 'COLD_FOOD'), 2320);
  });

  test('refuses more than the guest is due', () => {
    assert.throws(() => refundAmountCents(order(), 'LATE', 2000), { statusCode: 422 });
  });
});

describe('refund window', () => {
  test('lasts a day from when the order was due', () => {
    const scheduled = order({ scheduled_for: new Date('2026-12-03T18:00:00Z') });
    assert.equal(refundableUntil(scheduled).toISOString(), '2026-12-04T18:00:00.000Z');
  });

  test('is closed for cancelled and already refunded orders', () => {
    const now = new Date('2026-12-01T13:00:00Z');
    assert.doesNotThrow(() => assertRefundable(order(), now));
    assert.throws(() => assertRefundable(order({ status: 'cancelled' }), now), { statusCode: 409 });
    assert.throws(() => assertRefundable(order({ refunded_cents: 100 }), now), { statusCode: 409 });
  });
});

describe('refund refusals', () => {
  test('closes a day after the order was placed', () => {
    assert.throws(() => assertRefundable(order(), new Date('2026-12-02T12:01:00Z')), {
      message: 'The refund window has closed',
    });
    assert.doesNotThrow(() => assertRefundable(order(), new Date('2026-12-02T11:59:00Z')));
  });

  test('refuses when nothing is left to give back', () => {
    const paidBack = order({ refunded_cents: 3520 });
    assert.equal(maxRefundCents(paidBack, 'WRONG_ITEM'), 0);
    assert.throws(() => refundAmountCents(paidBack, 'WRONG_ITEM'), { message: 'Nothing can be refunded on this order' });
  });

  test('never refunds more than the guest paid', () => {
    const almostDone = order({ refunded_cents: 3000 });
    assert.equal(maxRefundCents(almostDone, 'WRONG_ITEM'), 520);
  });
});
