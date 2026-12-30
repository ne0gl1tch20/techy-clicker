import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('Chrome hides native-only resource management controls', async () => {
  const html = await read('../index.html');
  const settings = await read('../src/interactions/settings.js');
  for (const id of ['about-bootstrap-settings', 'about-resource-updates', 'downloaded-game-resources-card', 'delete-all-resources-row']) {
    assert.match(html, new RegExp('id="' + id + '"'));
    assert.match(settings, new RegExp(id));
  }
  assert.match(settings, /detectRuntimeEnvironment\([\s\S]*?platform === 'chrome'/);
});

test('Chrome full reset explains how to clear only this site data', async () => {
  const manager = await read('../src/core/extra-managers.js');
  assert.match(manager, /Reset everything in Chrome\?/);
  assert.match(manager, /Android Chrome: tap/);
  assert.match(manager, /Desktop Chrome: open Settings/);
  assert.match(manager, /location\.hostname/);
  assert.match(manager, /After clearing the site data, reopen Techy Clicker/);
});

test('Chrome reset confirmation and guide have translations for all 23 locales', async () => {
  const i18n = await read('../src/core/i18n.js');
  const locales = ['ar', 'bn', 'de', 'en', 'es', 'fil', 'fr', 'hi', 'id', 'it', 'ja', 'ko', 'ms', 'nl', 'pl', 'pt-BR', 'ru', 'th', 'tr', 'uk', 'vi', 'zh-CN', 'zh-TW'];
  const declaration = 'const chromeResetTranslations = ';
  const start = i18n.indexOf(declaration) + declaration.length;
  const end = i18n.indexOf('const localizedDictionaries', start);
  assert.ok(start >= declaration.length && end > start, 'Chrome reset translation table is wired into locale loading');
  const translations = JSON.parse(i18n.slice(start, end).trim().replace(/;$/, ''));
  assert.deepEqual(Object.keys(translations).sort(), [...locales].sort());
  const confirmKey = 'Reset everything in Chrome? This removes Techy Clicker site data, including every save slot, profile details, imported music, settings and cached game resources. This cannot be undone. Continue?';
  const guideKey = 'Chrome site-data reset guide\n\nAndroid Chrome: tap ⋮ → Settings → Site settings → All sites → {site} → Clear & reset.\n\nDesktop Chrome: open Settings → Privacy and security → Site settings → View permissions and data stored across sites. Search for {site}, then delete its stored data.\n\nAfter clearing the site data, reopen Techy Clicker. Your browser will start with a fresh local save.';
  for (const locale of locales) {
    assert.ok(translations[locale][confirmKey], `Missing Chrome reset confirmation for ${locale}`);
    assert.ok(translations[locale][guideKey]?.includes('{site}'), `Missing Chrome reset guide or hostname placeholder for ${locale}`);
    const dictionary = JSON.parse(await read(`../src/locales/${locale}.json`));
    assert.ok(dictionary.RESET, `Missing localized reset button label for ${locale}`);
  }
  assert.ok(i18n.includes('const localizedDictionaries = Object.fromEntries'));
});
test('Chrome reset guide is shown only after confirmation and includes the active hostname', async () => {
  const manager = await read('../src/core/extra-managers.js');
  assert.match(manager, /const confirmed = confirm\(t\('Reset everything in Chrome\?/);
  assert.match(manager, /if \(!confirmed\) return;/);
  assert.match(manager, /t\('Chrome site-data reset guide[\s\S]*?\{ site: location\.hostname \}\)/);
});
