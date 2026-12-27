import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
const read = relative => readFileSync(path.join(root, relative), 'utf8');
const localeDir = path.join(root, 'locales');
const english = JSON.parse(read('locales/en.json'));
const storeKeys = [
  'Currency Store', 'World Points', 'A little boost for your current world.',
  '‹ BACK TO GAME', 'CURRENCY STORE · DEBUG', 'BUY · TEST',
  'Choose a Gem bundle for your collection and upgrades.',
  'The selected world currency is {currency}.',
  'CURRENT BALANCE', 'CHOOSE A BUNDLE', 'Available packs', 'SIMULATED',
  'Starter Pack', 'Value Pack', 'Mega Pack',
  'DEBUG ONLY · NO REAL PAYMENT. Prices are placeholders. Nothing will be charged.',
  'Purchase {amount} {currency} for {price}? No real payment will be made.',
  'Simulated purchases are only available in debug builds.',
  'The simulated purchase could not be completed.',
  'Purchase complete · +{amount} {currency}'
];

test('currency store is connected to both wallet balances and has a dedicated page', () => {
  const html = read('../index.html');
  assert.match(html, /data-open-currency-store="points"/);
  assert.match(html, /data-open-currency-store="gems"/);
  assert.match(html, /class="currency-store-screen hidden"/);
  assert.match(html, /data-mock-purchase="points:starter"/);
  assert.match(html, /data-mock-purchase="gems:starter"/);
});

test('wallet production shortcut opens a dedicated breakdown page with reduced-motion support', () => {
  const html = read('../index.html');
  const styles = read('styles/17-currency-store.css');
  const homeStyles = read('styles/05-home-gameplay.css');
  const renderer = read('ui/production-breakdown-renderer.js');
  assert.doesNotMatch(html, /wallet-production-link/);
  assert.match(html, /id="home-quick-bar-react-root"/);
  assert.match(homeStyles, /home-compact-dollar-progress/);
  assert.match(homeStyles, /home-dollar-progress 1s linear infinite/);
  assert.match(html, /class="production-screen hidden"/);
  assert.match(html, /id="production-breakdown"/);
  assert.match(styles, /@keyframes wallet-production-cycle/);
  assert.match(styles, /prefers-reduced-motion:reduce\).*wallet-production-ring/);
  assert.match(renderer, /Celebration boost/);
  assert.match(renderer, /upgradeDetail/);
});

test('simulated purchases are guarded by the debug-build check', () => {
  const interactions = read('interactions/gameplay.js');
  assert.match(interactions, /if \(!isDebugBuild\?\.\(\)\)/);
  assert.match(interactions, /grantGems\(getState\(\), amount\)/);
  assert.match(interactions, /addCurrencyValue\(getState\(\)\.points, amount\)/);
  assert.match(interactions, /No real payment will be made/);
});

test('all 23 locale packs contain translated currency-store copy', () => {
  const files = readdirSync(localeDir).filter(file => file.endsWith('.json'));
  assert.equal(files.length, 23);
  for (const file of files) {
    const locale = JSON.parse(readFileSync(path.join(localeDir, file), 'utf8'));
    for (const key of storeKeys) {
      assert.equal(typeof locale[key], 'string', file + ' missing ' + key);
      assert.ok(locale[key].trim(), file + ' has empty ' + key);
      if (file !== 'en.json') assert.notEqual(locale[key], english[key], file + ' has untranslated ' + key);
    }
  }
});


test('currency storefront uses premium tier styling and remains responsive and motion-safe', () => {
  const styles = read('styles/17-currency-store.css');
  assert.match(styles, /Celestial vault storefront polish/);
  assert.match(styles, /\.currency-offer-starter\{--offer-accent:#80dcff/);
  assert.match(styles, /\.currency-offer-value\{--offer-accent:#d0b4ff/);
  assert.match(styles, /\.currency-offer-mega\{--offer-accent:#ffdc9b/);
  assert.match(styles, /@media\(max-width:420px\)/);
  assert.match(styles, /@media\(max-width:340px\)/);
  assert.match(styles, /prefers-reduced-motion:reduce/);
  assert.match(styles, /\.currency-offer \.buy-button:focus-visible/);
  assert.match(styles, /\.currency-offer \.buy-button:disabled/);
});
