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
