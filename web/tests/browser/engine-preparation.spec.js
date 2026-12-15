import { test, expect } from '@playwright/test';

test('regular browser access is rejected by the native-only runtime guard', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  const response = await page.goto('/');
  expect(response?.ok()).toBe(true);

  await expect(page).toHaveTitle('Unsupported environment · Techy Clicker');
  await expect(page.getByRole('heading', { name: 'Unsupported environment' })).toBeVisible();
  await expect(page.getByText('Techy Clicker must be launched from its official Capacitor app.')).toBeVisible();
  await expect(page.getByText('Please open Techy Clicker using the installed Android app.')).toBeVisible();

  // The entry point deliberately throws after replacing the document, before
  // storage, gameplay, or optional browser services can initialize.
  await expect.poll(() => pageErrors.some(message =>
    message.includes('Techy Clicker must be launched from its official Capacitor app.')
  )).toBe(true);
});
