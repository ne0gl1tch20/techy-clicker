import { test, expect } from '@playwright/test';

test('regular browser access starts the supported Web Play runtime', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  const response = await page.goto('/');
  expect(response?.ok()).toBe(true);

  await expect(page).toHaveTitle('Techy Clicker');
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bg').trim())).toBe('#101418');
  await expect.poll(() => page.evaluate(() => [...document.styleSheets].some(sheet => {
    if (!sheet.href || !sheet.href.includes('/src/styles.css')) return false;
    try { return sheet.cssRules.length > 0; } catch { return false; }
  }))).toBe(true);
  await expect(page.locator('.topbar')).toBeVisible();
  await expect(page.locator('#tap-button')).toBeAttached();
  await expect(page.getByRole('button', { name: 'Quick Search' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Unsupported environment' })).toHaveCount(0);

  expect(pageErrors.some(message => message.includes('Unsupported environment'))).toBe(false);
});
