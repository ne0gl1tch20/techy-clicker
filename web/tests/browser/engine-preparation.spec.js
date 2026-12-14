import { test, expect } from '@playwright/test';

test('game page loads directly without an engine-preparation phase', async ({ page }) => {
  const requestedUrls = [];
  page.on('request', request => requestedUrls.push(request.url()));

  const response = await page.goto('/');
  expect(response?.ok()).toBe(true);
  await expect(page).toHaveTitle('Techy Clicker');
  await expect(page.locator('body')).toBeVisible();

  // Resource activation now hands off directly to the main game document.
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(requestedUrls.some(url => url.includes('engine-preparation-bridge'))).toBe(false);
});
