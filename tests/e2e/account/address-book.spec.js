import { test, expect } from '../../fixtures/index.js';
import { Milliways } from '../../pages/milliways.js';

test.describe('Address book', () => {
  test('save addresses and deliver to one of them', {
    tag: '@regression',
    annotation: [{ type: 'scenario', description: '#TS-122' }],
  }, async ({ page, newUser, markScreenState }) => {
    const app = new Milliways(page);
    await app.signIn(newUser.email, newUser.password);

    await app.openAccount();
    await app.saveAddress({ label: 'Home', line: '42 Slartibartfast Way' });
    await app.saveAddress({ label: 'Workshop', line: '7 Fjord Lane', planet: 'Magrathea' });
    await expect(page.locator('.address-book li').filter({ hasText: 'Home' })).toContainText('Default');
    await markScreenState('Account', 'address book');
    await page.getByRole('button', { name: 'Close' }).click();

    await app.openMenu();
    await app.addItem('Green Salad');
    await app.openOrder();

    // The default address is preselected; pick the other one.
    const saved = page.getByLabel('Saved address');
    await expect(saved.locator('option:checked')).toHaveText('Home: 42 Slartibartfast Way');
    await saved.selectOption({ label: 'Workshop: 7 Fjord Lane' });
    await expect(page.getByLabel('Planet', { exact: true })).toHaveValue('MAGRATHEA');
    await markScreenState('Order', 'saved address');
    await app.placeOrder();

    // ₭22 salad + ₭3 Magrathea surcharge
    await expect(page.getByText(/Standard delivery · Total ₭25\.00/)).toBeVisible();
  });
});
