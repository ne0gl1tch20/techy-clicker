import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { getRuntimeEnvironment, isMobileBrowser } from '../src/core/runtime-environment.js';

test('Capacitor remains supported even when its WebView uses a local file protocol', () => {
  assert.equal(getRuntimeEnvironment({ isNative: true, protocol: 'file:' }), 'capacitor');
  assert.equal(getRuntimeEnvironment({ isNative: true, protocol: 'https:' }), 'capacitor');
});
test('browser sessions are supported over HTTP and HTTPS in any browser', () => {
  assert.equal(getRuntimeEnvironment({ protocol: 'https:' }), 'browser');
  assert.equal(getRuntimeEnvironment({ protocol: 'http:' }), 'browser');
});
test('locally opened HTML files are unsupported outside Capacitor', () => {
  assert.equal(getRuntimeEnvironment({ protocol: 'file:' }), 'unsupported-local');
  assert.equal(getRuntimeEnvironment({ protocol: 'content:' }), 'unsupported-protocol');
});
test('mobile browser detection includes mobile user agents and touch tablets', () => {
  assert.equal(isMobileBrowser({ userAgent: 'Mozilla/5.0 (Linux; Android 15; Mobile) Chrome/131' }), true);
  assert.equal(isMobileBrowser({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' }), true);
  assert.equal(isMobileBrowser({ userAgent: 'Desktop Chrome', maxTouchPoints: 5, innerWidth: 820 }), true);
  assert.equal(isMobileBrowser({ userAgent: 'Desktop Chrome', maxTouchPoints: 0, innerWidth: 1440 }), false);
  assert.equal(isMobileBrowser({ isNative: true, userAgent: 'Android Mobile' }), false);
});
test('static HTML blocks local-file launches before the module game bundle loads', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const guard = html.indexOf("location.protocol === 'file:'");
  const moduleScript = html.indexOf('type="module"');
  assert.ok(guard >= 0);
  assert.ok(moduleScript > guard);
  assert.match(html, /window\.Capacitor\?\.isNativePlatform\?\.\(\)/);
  assert.match(html, /ne0gl1tch20\.github\.io\/techy-clicker\/game/);
});
test('mobile app promos are mounted in More and Upgrades', async () => {
  const [main, more, index, appPromo] = await Promise.all([
    readFile(new URL('../src/main.js', import.meta.url), 'utf8'),
    readFile(new URL('../src/ui/react/more-menu-view.js', import.meta.url), 'utf8'),
    readFile(new URL('../index.html', import.meta.url), 'utf8'),
    readFile(new URL('../src/ui/react/app-download-promo.js', import.meta.url), 'utf8')
  ]);
  assert.match(main, /showAppDownload:\s*isMobileWeb/);
  assert.match(main, /createElement\(AppDownloadPromo,\s*\{\s*show:\s*isMobileWeb/);
  assert.match(main, /if \(next === 'shop'\) \{ renderShopAppDownload\(\)/);
  assert.match(more, /AppDownloadPromo/);
  assert.ok(index.indexOf('id="shop-app-download-root"') < index.indexOf('class="page-heading"'));
  assert.match(appPromo, /ANDROID_APP_RELEASES_URL/);
  assert.match(appPromo, /noopener noreferrer/);
});
