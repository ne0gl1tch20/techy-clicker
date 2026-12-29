import test from 'node:test';
import assert from 'node:assert/strict';
import { isChromeBrowser } from '../src/core/browser-support.js';

test('Google Chrome user-agent brands are allowlisted', () => {
  assert.equal(isChromeBrowser({ userAgentData: { brands: [{ brand: 'Chromium' }, { brand: 'Google Chrome' }] } }), true);
});

test('other Chromium browsers are excluded even when they advertise the Chrome brand', () => {
  assert.equal(isChromeBrowser({ userAgentData: { brands: [{ brand: 'Chromium' }, { brand: 'Google Chrome' }, { brand: 'Microsoft Edge' }] } }), false);
  assert.equal(isChromeBrowser({ userAgentData: { brands: [{ brand: 'Google Chrome' }, { brand: 'Opera' }] } }), false);
  assert.equal(isChromeBrowser({ userAgentData: { brands: [{ brand: 'Samsung Internet' }, { brand: 'Chromium' }] } }), false);
  assert.equal(isChromeBrowser({ userAgentData: { brands: [{ brand: 'Google Chrome' }] }, brave: {} }), false);
});

test('Chrome fallback is supported while Edge, Opera, Samsung Internet, Brave and Firefox are excluded', () => {
  assert.equal(isChromeBrowser({ userAgent: 'Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36' }), true);
  assert.equal(isChromeBrowser({ userAgent: 'Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0' }), false);
  assert.equal(isChromeBrowser({ userAgent: 'Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36 OPR/115.0.0.0' }), false);
  assert.equal(isChromeBrowser({ userAgent: 'Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36 SamsungBrowser/28.0' }), false);
  assert.equal(isChromeBrowser({ userAgent: 'Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36 Brave/131.0.0.0' }), false);
  assert.equal(isChromeBrowser({ userAgent: 'Mozilla/5.0 Firefox/133.0' }), false);
  assert.equal(isChromeBrowser(null), false);
});
