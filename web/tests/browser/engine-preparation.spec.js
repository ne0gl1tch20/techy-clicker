import { test, expect } from '@playwright/test';

test('HTTP browser access starts the supported web game runtime', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  const response = await page.goto('/');
  expect(response?.ok()).toBe(true);

  // HTTP/HTTPS browser sessions are explicitly supported by the runtime guard.
  // The unsupported-environment screen is reserved for unsupported protocols.
  await expect(page).toHaveTitle('Techy Clicker');
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#screen')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Unsupported environment' })).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
