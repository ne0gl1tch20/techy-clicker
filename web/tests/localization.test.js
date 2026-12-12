import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const i18n = await readFile(new URL('../src/core/i18n.js', import.meta.url), 'utf8');
const defaults = await readFile(new URL('../src/data/game-data.js', import.meta.url), 'utf8');
const localeFiles = (await readdir(new URL('../src/locales/', import.meta.url))).filter(name => name.endsWith('.json'));
const english = JSON.parse(await readFile(new URL('../src/locales/en.json', import.meta.url), 'utf8'));

test('locale packs are valid JSON and English provides a complete source dictionary', async () => {
  assert.equal(localeFiles.length, 23);
  assert.ok(Object.keys(english).length >= 50);
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL('../src/locales/' + file, import.meta.url), 'utf8'));
    assert.ok(locale && typeof locale === 'object' && !Array.isArray(locale), file);
    for (const key of Object.keys(english)) assert.ok(key in locale, file + ': ' + key);
  }
});

test('language selection is persisted in Settings and loaded before the interface renders', () => {
  assert.match(html, /id="language-select"/);
  assert.match(main, /getLanguages\(\)\.map/);
  assert.match(main, /settings\.language = languageSelect\.value/);
  assert.match(main, /await saveSettings\(settings\)/);
  assert.match(main, /initI18n\(settings\.language \|\| 'auto'\)/);
  assert.match(defaults, /language: 'auto'/);
});

test('localization supports device-language detection, dynamic screens and right-to-left Arabic', () => {
  assert.match(i18n, /import\.meta\.glob\('\.\.\/locales\/\*\.json'/);
  assert.match(i18n, /navigator\.languages/);
  assert.match(i18n, /new MutationObserver/);
  assert.match(i18n, /translateTree\(node\)/);
  assert.match(i18n, /\['ar'\]/);
  assert.match(i18n, /document\.documentElement\.dir/);
  assert.match(i18n, /dictionaries\.en/);
});

test('all advertised language choices have a matching JSON locale file', () => {
  const advertised = ['en','fil','es','fr','de','pt-BR','ja','ko','zh-CN','zh-TW','id','th','vi','ru','ar','hi','tr','it','nl','pl','uk','bn','ms'];
  const available = new Set(localeFiles.map(file => file.replace('.json','')));
  for (const code of new Set(advertised)) assert.ok(available.has(code), code);
});
