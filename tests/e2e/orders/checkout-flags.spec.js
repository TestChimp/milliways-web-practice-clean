import { test, expect } from '../../fixtures/index.js';
import { Milliways } from '../../pages/milliways.js';

/** Signs in with the given flag arms and opens the order page with one item. */
async function openOrderWithFlags(page, user, flags = {}) {
  await page.addInitScript((arms) => {
    window.__MILLIWAYS_FLAGS = arms;
  }, flags);
  const app = new Milliways(page);
  await app.signIn(user.email, user.password);
  await app.openMenu();
  await app.addItem('Green Salad');
  await app.openOrder();
}

test.describe('Checkout feature flags', () => {
  test('teleport delivery is hidden while its kill switch is off', {
    tag: '@regression',
    annotation: [{ type: 'scenario', description: '#TS-110' }],
  }, async ({ page, newUser }) => {
    await openOrderWithFlags(page, newUser, { 'teleport-delivery': 'false' });

    await expect(page.getByRole('radio', { name: /^Express/ })).toBeVisible();
    await expect(page.getByRole('radio', { name: /^Teleport/ })).toHaveCount(0);
  });

  test('coupon field is hidden while its rollout is off', {
    tag: '@regression',
    annotation: [{ type: 'scenario', description: '#TS-111' }],
  }, async ({ page, newUser }) => {
    await openOrderWithFlags(page, newUser, { 'checkout-coupon-field': 'false' });

    await expect(page.getByLabel('Tip')).toBeVisible();
    await expect(page.getByLabel('Coupon code')).toHaveCount(0);
  });

  test('standard tip presets offer 0, 10, 15 and 20 percent', {
    tag: '@regression',
    annotation: [{ type: 'scenario', description: '#TS-107' }],
  }, async ({ page, newUser }) => {
    await openOrderWithFlags(page, newUser);

    await expect(page.getByLabel('Tip').getByRole('option')).toHaveText(['0%', '10%', '15%', '20%']);
  });

  test('simplified tip presets offer 0, 15 and 20 percent', {
    tag: '@regression',
    annotation: [{ type: 'scenario', description: '#TS-107' }],
  }, async ({ page, newUser }) => {
    await openOrderWithFlags(page, newUser, { 'checkout-tip-presets': 'simplified' });

    await expect(page.getByLabel('Tip').getByRole('option')).toHaveText(['0%', '15%', '20%']);
  });
});
