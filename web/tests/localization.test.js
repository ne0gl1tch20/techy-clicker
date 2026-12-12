import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const i18n = await readFile(new URL('../src/core/i18n.js', import.meta.url), 'utf8');
const defaults = await readFile(new URL('../src/data/game-data.js', import.meta.url), 'utf8');
const localeFiles = (await readdir(new URL('../src/locales/', import.meta.url))).filter(name => name.endsWith('.json'));
const english = JSON.parse(await readFile(new URL('../src/locales/en.json', import.meta.url), 'utf8'));

test('locale packs are valid JSON and English defines the locale metadata and test string', async () => {
  assert.equal(localeFiles.length, 23);
  assert.equal(english.locale_code, 'en-US');
  assert.equal(english.locale_language, 'English');
  assert.equal(english.test, 'This is the test locale.');
  assert.ok(Object.keys(english).length >= 50);
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL('../src/locales/' + file, import.meta.url), 'utf8'));
    assert.ok(locale && typeof locale === 'object' && !Array.isArray(locale), file);
    for (const key of Object.keys(english).filter(key => !['locale_code','locale_language','locale_native_name','test'].includes(key))) assert.ok(key in locale, file + ': ' + key);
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

test('localization supports regional locale tags, dynamic text updates and Arabic RTL', () => {
  assert.match(i18n, /localeTags/);
  assert.match(i18n, /navigator\.languages/);
  assert.match(i18n, /new MutationObserver/);
  assert.match(i18n, /renderedText/);
  assert.match(i18n, /translateTree\(node\)/);
  assert.match(i18n, /document\.documentElement\.dir/);
  assert.match(i18n, /test/);
});

test('all advertised language choices have a matching JSON locale file', () => {
  const advertised = ['en','fil','es','fr','de','pt-BR','ja','ko','zh-CN','zh-TW','id','th','vi','ru','ar','hi','tr','it','nl','pl','uk','bn','ms'];
  const available = new Set(localeFiles.map(file => file.replace('.json','')));
  for (const code of advertised) assert.ok(available.has(code), code);
});
