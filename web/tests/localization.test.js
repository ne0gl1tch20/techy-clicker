import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const i18n = await readFile(new URL('../src/core/i18n.js', import.meta.url), 'utf8');
const defaults = await readFile(new URL('../src/data/game-data.js', import.meta.url), 'utf8');
const localeFiles = (await readdir(new URL('../src/locales/', import.meta.url))).filter(name => name.endsWith('.json'));
const english = JSON.parse(await readFile(new URL('../src/locales/en.json', import.meta.url), 'utf8'));
const expected = {
  en:['en-US','English'], fil:['fil-PH','Filipino'], es:['es-ES','Spanish'], fr:['fr-FR','French'],
  de:['de-DE','German'], 'pt-BR':['pt-BR','Portuguese (Brazil)'], ja:['ja-JP','Japanese'], ko:['ko-KR','Korean'],
  'zh-CN':['zh-CN','Chinese (Simplified)'], 'zh-TW':['zh-TW','Chinese (Traditional)'], id:['id-ID','Indonesian'],
  th:['th-TH','Thai'], vi:['vi-VN','Vietnamese'], ru:['ru-RU','Russian'], ar:['ar','Arabic'], hi:['hi-IN','Hindi'],
  tr:['tr-TR','Turkish'], it:['it-IT','Italian'], nl:['nl-NL','Dutch'], pl:['pl-PL','Polish'],
  uk:['uk-UA','Ukrainian'], bn:['bn-BD','Bengali'], ms:['ms-MY','Malay']
};

test('all 23 locale packs are valid, complete dictionaries with metadata and localized test strings', async () => {
  assert.equal(localeFiles.length, 23);
  assert.equal(english.locale_code, 'en-US');
  assert.equal(english.locale_language, 'English');
  assert.equal(english.locale_native_name, 'English');
  assert.equal(english.test, 'This is the test locale.');
  const contentKeys = Object.keys(english).filter(key => !['locale_code','locale_language','locale_native_name','test'].includes(key));
  for (const file of localeFiles) {
    const code = file.slice(0, -5);
    const locale = JSON.parse(await readFile(new URL('../src/locales/' + file, import.meta.url), 'utf8'));
    assert.ok(locale && typeof locale === 'object' && !Array.isArray(locale), file);
    assert.deepEqual([locale.locale_code, locale.locale_language], expected[code], file + ': metadata');
    assert.equal(typeof locale.locale_native_name, 'string', file + ': native name');
    assert.ok(locale.locale_native_name.trim().length > 0, file + ': native name is empty');
    assert.equal(typeof locale.test, 'string', file + ': test string');
    assert.ok(locale.test.trim().length > 0, file + ': test string is empty');
    for (const key of contentKeys) {
      assert.ok(Object.hasOwn(locale, key), file + ': missing ' + key);
      assert.equal(typeof locale[key], 'string', file + ': non-string ' + key);
      assert.ok(locale[key].trim().length > 0, file + ': empty ' + key);
    }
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
  assert.match(i18n, /locale_code/);
  assert.match(i18n, /locale_native_name/);
});

test('all advertised language choices have a matching JSON locale file', () => {
  assert.deepEqual(new Set(localeFiles.map(file => file.replace('.json',''))), new Set(Object.keys(expected)));
});
