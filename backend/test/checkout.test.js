import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { normalizeCheckout, priceOrder, validateCheckout } from '../src/checkout.js';

const cow = { priceCents: 3500, quantity: 1, spiceLevel: null, section: 'MAIN DISHES' };
const checkout = (overrides = {}) =>
  normalizeCheckout({ delivery: { address: '42 Slartibartfast Way' }, ...overrides });

describe('normalizeCheckout', () => {
  test('fills the defaults for a client that sends only items', () => {
    const result = normalizeCheckout({ items: [] });
    assert.equal(result.delivery.method, 'STANDARD');
    assert.equal(result.delivery.planet, 'EARTH');
    assert.equal(result.payment.method, 'CARD');
    assert.equal(result.addressId, null);
    assert.equal(result.scheduledFor, null);
  });
});

describe('validateCheckout', () => {
  test('requires an address for delivery', () => {
    assert.throws(() => validateCheckout(normalizeCheckout({})), { statusCode: 400 });
  });

  test('refuses a saved address on a pickup order', () => {
    const pickup = checkout({ delivery: { method: 'PICKUP' }, addressId: 3 });
    assert.throws(() => validateCheckout(pickup), { message: 'Pickup orders do not use a saved address' });
  });

  test('refuses teleport to Krikkit', () => {
    const teleport = checkout({ delivery: { method: 'TELEPORT', planet: 'KRIKKIT', address: 'x' } });
    assert.throws(() => validateCheckout(teleport), { statusCode: 422 });
  });
});

describe('priceOrder', () => {
  test('adds the express fee, planet surcharge and tip', () => {
    const order = checkout({
      delivery: { method: 'EXPRESS', planet: 'MAGRATHEA', address: '1 Factory Floor' },
      payment: { tipPercent: 10 },
    });
    const price = priceOrder([cow], order);
    assert.equal(price.deliveryFeeCents, 1100);
    assert.equal(price.totalCents, 3500 + 1100 + 350);
  });

  test('charges extra for supernova spice', () => {
    const price = priceOrder([{ ...cow, spiceLevel: 'SUPERNOVA' }], checkout());
    assert.equal(price.subtotalCents, 3650);
  });

  test('takes 42% off food with DONTPANIC', () => {
    const price = priceOrder([cow], checkout({ couponCode: 'dontpanic' }));
    assert.equal(price.discountCents, 1470);
  });
});

describe('validateCheckout, other refusals', () => {
  const refused = (overrides, statusCode) =>
    assert.throws(() => validateCheckout(checkout(overrides)), { statusCode });

  test('refuses unknown delivery methods, planets, payment methods and tips', () => {
    refused({ delivery: { method: 'TRAIN', address: 'x' } }, 400);
    refused({ delivery: { planet: 'PLUTO', address: 'x' } }, 400);
    refused({ payment: { method: 'BITCOIN' } }, 400);
    refused({ payment: { tipPercent: 12 } }, 400);
  });

  test('refuses cash on delivery for a teleport', () => {
    refused({ delivery: { method: 'TELEPORT', address: 'x' }, payment: { method: 'CASH_ON_DELIVERY' } }, 422);
  });

  test('offers pickup only at the Earth restaurant', () => {
    refused({ delivery: { method: 'PICKUP', planet: 'MAGRATHEA' } }, 422);
    assert.doesNotThrow(() => validateCheckout(checkout({ delivery: { method: 'PICKUP' } })));
  });

  test('refuses a coupon we do not know', () => {
    refused({ couponCode: 'freebeer' }, 400);
  });
});

describe('priceOrder, coupons and payment', () => {
  test('keeps TOWELDAY for pickup orders', () => {
    const towelday = checkout({ couponCode: 'towelday' });
    assert.throws(() => priceOrder([cow], towelday), { statusCode: 422 });
    const pickup = checkout({ delivery: { method: 'PICKUP' }, couponCode: 'towelday' });
    assert.equal(priceOrder([cow], pickup).discountCents, 875);
  });

  test('needs a subtotal of ₭20 for DONTPANIC', () => {
    const cheap = { ...cow, priceCents: 1500 };
    assert.throws(() => priceOrder([cheap], checkout({ couponCode: 'dontpanic' })), { statusCode: 422 });
  });

  test('takes 5% off with Babel Fish credits, after any coupon', () => {
    const price = priceOrder([cow], checkout({ payment: { method: 'BABEL_FISH_CREDITS' } }));
    assert.equal(price.discountCents, 175);
    assert.equal(price.totalCents, 3325);
  });

  test('adds the distance surcharge for standard delivery but not for teleport', () => {
    const standard = checkout({ delivery: { planet: 'KRIKKIT', address: 'x' } });
    assert.equal(priceOrder([cow], standard).deliveryFeeCents, 900);
    const teleport = checkout({ delivery: { method: 'TELEPORT', planet: 'MAGRATHEA', address: 'x' } });
    assert.equal(priceOrder([cow], teleport).deliveryFeeCents, 1500);
  });

  test('never goes below zero', () => {
    const free = checkout({ couponCode: 'towelday', delivery: { method: 'PICKUP' } });
    assert.equal(priceOrder([{ ...cow, priceCents: 0 }], free).totalCents, 0);
  });
});
