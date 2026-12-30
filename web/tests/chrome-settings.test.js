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
  assert.match(i18n, /const chromeResetTranslations =/);
  assert.match(i18n, /localizedDictionaries = Object\.fromEntries/);
  for (const locale of locales) {
    assert.ok(i18n.includes(`"${locale}":{`) || i18n.includes(`'${locale}': {`), `Missing Chrome reset translations for ${locale}`);
  }
  assert.match(i18n, /Reset everything in Chrome\?/);
  assert.match(i18n, /Chrome site-data reset guide/);
  assert.match(i18n, /\{site\}/);
});

test('Chrome reset guide is shown only after confirmation and includes the active hostname', async () => {
  const manager = await read('../src/core/extra-managers.js');
  assert.match(manager, /const confirmed = confirm\(t\('Reset everything in Chrome\?/);
  assert.match(manager, /if \(!confirmed\) return;/);
  assert.match(manager, /t\('Chrome site-data reset guide[\s\S]*?\{ site: location\.hostname \}\)/);
});
