import { test, expect } from '../../fixtures/index.js';
import { Milliways } from '../../pages/milliways.js';

test.describe('Changing an order', () => {
  test('cancel a new order from the account page', {
    tag: '@smoke',
    annotation: [{ type: 'scenario', description: '#TS-118' }],
  }, async ({ page, newUser, markScreenState }) => {
    const app = new Milliways(page);
    await app.signIn(newUser.email, newUser.password);
    await app.openMenu();
    await app.addItem('Green Salad');
    await app.openOrder();
    await app.fillCheckout();
    await app.placeOrder();
    await page.getByRole('button', { name: 'Close' }).click();

    await app.openAccount();
    const row = page.locator('.history li').filter({ hasText: 'Order #' });
    await expect(row).toContainText('received');
    await markScreenState('Account', 'order history');

    await row.getByRole('button', { name: 'Cancel order' }).click();

    await expect(row).toContainText('cancelled');
    await expect(row.getByRole('button', { name: 'Cancel order' })).toBeHidden();
    // Cancelled orders are not charged.
    await expect(page.locator('.stats')).toContainText('₭0.00');
    await markScreenState('Account', 'order cancelled');
  });
});
