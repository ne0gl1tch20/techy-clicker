import { test, expect } from '@playwright/test';

test('landing page introduces browser play and keeps native app downloads available', async ({ page }) => {
  const errors = [];
  const externalRequests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (new URL(request.url()).origin !== 'http://127.0.0.1:4179') externalRequests.push(request.url());
  });
  await page.goto('/site/index.html');
  await expect(page).toHaveTitle('Techy Clicker | Build your little tech empire');
  await expect(page.getByRole('heading', { name: /A tiny tap.*A growing tech empire/s })).toBeVisible();
  await expect(page.getByRole('link', { name: /Play in your browser/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Get the Android app/ })).toBeVisible();
  await expect(page.getByText(/Play the Web version in Chrome/)).toBeVisible();
  await expect(page.locator('#try-me')).toBeVisible();
  expect(errors).toEqual([]);
  expect(externalRequests).toEqual([]);
});

test('Try Me preview calculates one sample upgrade and resets without a game save', async ({ page }) => {
  await page.goto('/site/index.html');
  const slider = page.locator('#demo-slider');
  await slider.focus();
  await slider.press('End');
  await expect(page.locator('#demo-level')).toHaveText('5');
  await expect(page.locator('#demo-rate')).not.toHaveText('6');
  await expect(page.locator('#demo-explain')).toContainText('does not change a real save');
  await page.getByRole('button', { name: 'RESET ↺' }).click();
  await expect(page.locator('#demo-level')).toHaveText('0');
  await expect(page.locator('#demo-rate')).toHaveText('6');
});

test('wiki search filters the bundled guides and opens matching details', async ({ page }) => {
  await page.goto('/site/wiki.html');
  await expect(page.getByRole('heading', { name: /Want to know how it works/ })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Search the wiki' }).fill('Worlds & unlock requirements');
  await expect(page.getByText('Worlds & unlock requirements')).toBeVisible();
  await expect(page.locator('#wiki-result-count')).toContainText('1 guide');
  await expect(page.getByText(/15 Prestige in Techy World, 25 Prestige in Candy World/)).toBeVisible();
});

test('mobile navigation opens and the reduced-motion preference keeps content visible', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/site/index.html');
  await expect(page.locator('.hero-copy')).toBeVisible();
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.locator('#nav')).toHaveClass(/open/);
  await expect(page.locator('#nav').getByRole('link', { name: 'Wiki' })).toBeVisible();
});
