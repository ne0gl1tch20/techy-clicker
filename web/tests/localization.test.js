import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const gameSession = await readFile(new URL('../src/core/game-session.js', import.meta.url), 'utf8');
const settingsInteractions = await readFile(new URL('../src/interactions/settings.js', import.meta.url), 'utf8');
const i18n = await readFile(new URL('../src/core/i18n.js', import.meta.url), 'utf8');
const defaults = await readFile(new URL('../src/data/defaults.js', import.meta.url), 'utf8');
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

test('all 23 locale packs are valid and expose metadata with English fallback for untranslated keys', async () => {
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
      assert.ok(Object.hasOwn(locale, key), file + ': missing dictionary key ' + key);
      assert.equal(typeof locale[key], 'string', file + ': non-string ' + key);
      assert.ok(locale[key].trim().length > 0, file + ': empty ' + key);
    }
  }
});

test('language selection is persisted in Settings and loaded before the interface renders', () => {
  assert.match(html, /id="language-select"/);
  assert.match(settingsInteractions, /getLanguages\(\)\.map/);
  assert.match(settingsInteractions, /settings\.language = languageSelect\.value/);
  assert.match(settingsInteractions, /await saveSettings\(settings\)/);
  assert.match(gameSession, /initI18n\(settings\.language \|\| 'auto'\)/);
  assert.match(defaults, /language: 'auto'/);
});

test('localization supports regional locale tags, dynamic text updates and Arabic RTL', () => {
  assert.match(i18n, /localeTags/);
  assert.match(i18n, /navigator\.languages/);
  assert.match(i18n, /new MutationObserver/);
  assert.match(i18n, /renderedText/);
  assert.match(i18n, /translateTree\(node\)/);
  assert.match(i18n, /document\.documentElement\.dir/);
  assert.match(i18n, /aria-description/);
  assert.match(i18n, /aria-valuetext/);
  assert.match(i18n, /nativeDialogsPatched/);
  assert.match(i18n, /window\.alert = message => nativeAlert/);
  assert.match(i18n, /window\.confirm = message => nativeConfirm/);
  assert.match(i18n, /window\.prompt = \(message, value = ''\)/);
  assert.match(i18n, /locale_code/);
  assert.match(i18n, /locale_native_name/);
  assert.match(i18n, /getLocalizationCoverage/);
  assert.match(i18n, /percentage/);
  assert.match(i18n, /const fallback = code === 'en' \? \[\] : keys\.filter/);
  assert.match(i18n, /translated = keys\.length - missing\.length - fallback\.length/);
  assert.match(i18n, /missing, fallback/);
});

test('all advertised language choices have a matching JSON locale file', () => {
  assert.deepEqual(localeFiles.map(file => file.replace('.json','')).sort(), Object.keys(expected).sort());
});


test('bootstrap is connected to the shared JSON localization system and all locale packs cover its visible interface', async () => {
  const bootstrapHtml = await readFile(new URL('../bootstrap/index.html', import.meta.url), 'utf8');
  const bootstrapJs = await readFile(new URL('../bootstrap/bootstrap.js', import.meta.url), 'utf8');
  assert.match(bootstrapJs, /initI18n\('auto'\)/);
  assert.match(bootstrapJs, /\.\.\/src\/core\/i18n\.js/);
  const visible = [...bootstrapHtml.matchAll(/>([^<>]+)</g)].map(match => match[1].trim()).filter(value => value.length > 2 && /[A-Za-z]/.test(value));
  for (const phrase of visible) {
    if (phrase === 'Techy Clicker Launcher' || phrase === 'TECHY CLICKER' || phrase === 'DEBUG' || phrase === '0 MB' || phrase === '0%' || phrase === '—') continue;
    assert.ok(Object.hasOwn(english, phrase), 'English dictionary missing bootstrap phrase: ' + phrase);
  }
  const bootstrapKeys = ["FIRST-TIME SETUP","Choose your profile","Create your player identity. You can manage save slots separately in the next step.","DISPLAY NAME","Your account ID is generated locally and stays on this device.","CONTINUE TO SAVE SLOTS","Choose a save slot","Create a new slot to begin. You can make as many save slots as you need.","No save slots yet","Create your first save slot to continue.","IMPORT TO SELECTED","Ready to play?","Your player profile and save slot are ready. Start your Techy Clicker session.","BACK TO SAVE SLOTS","START!!!","GAME LAUNCHER","FIRST-TIME DOWNLOAD","Get your game ready","The launcher is small. The full game is downloaded now, then you can create your player profile and choose a save slot inside the game.","ESTIMATED DOWNLOAD","Checking the latest game bundle","CHECKING DOWNLOAD","Connecting to the resource server…","GAME INSTALLATION","Preparing your game","Keep the app open while the game is downloaded and verified.","Waiting to start","DOWNLOADED","TOTAL","SPEED","LIVE BOOT LOGS","COPY LOGS","EXPORT LOGS","DOWNLOAD NOT COMPLETED","RETRY","Calculating…"];
  const mainUiKeys = ["TECH POINTS","TAP TO GENERATE","PER TAP","ALL-TIME","TOTAL TAPS","Quick access","Build your network","Grow production, then reset for Cores and permanent upgrades.","Gem store","Tech Point generators","Your Team","Manage your game and preferences."];
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL('../src/locales/' + file, import.meta.url), 'utf8'));
    for (const key of mainUiKeys) {
      assert.equal(typeof locale[key], 'string', file + ': missing main UI translation ' + key);
      assert.ok(locale[key].trim(), file + ': empty main UI translation ' + key);
    }
    for (const key of bootstrapKeys) {
      assert.equal(typeof locale[key], 'string', file + ': missing bootstrap translation ' + key);
      assert.ok(locale[key].trim(), file + ': empty bootstrap translation ' + key);
    }
  }
});


test('every static main-screen interface phrase has an English source entry', () => {
  const visible = [...html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').matchAll(/>([^<>]+)</g)]
    .map(match => match[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim())
    .filter(value => value.length > 1 && /[A-Za-z]/.test(value));
  const intentional = new Set(['Techy Clicker','TECHY CLICKER','INCREMENTAL SYSTEMS','STEP 1 OF 3','New Player','AVATAR','PROFILE BANNER','AURORA','NEBULA','CIRCUIT','＋ CREATE SAVE SLOT','BACK','CONTINUE','Player','Save Slot','/ SEC','0 CORES','0 HIRED','RECRUITMENT','LIVE','DEBUG','GEMS','INDEXEDDB','ON','NATIVE / WEB','APP','CI BUILD','GIT','RESOURCES','CHANNEL','Git commit','Build date','Save schema','Checking…','BETA','Home','Shop','Team']);
  for (const phrase of new Set(visible)) {
    if (intentional.has(phrase)) continue;
    assert.ok(Object.hasOwn(english, phrase), 'English source dictionary missing visible interface phrase: ' + phrase);
  }
});


test('the complete English interface dictionary is present in every locale, with untranslated fallback tracked explicitly', async () => {
  const keys = Object.keys(english).filter(key => !['locale_code','locale_language','locale_native_name','test'].includes(key));
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL('../src/locales/' + file, import.meta.url), 'utf8'));
    for (const key of keys) {
      assert.ok(Object.hasOwn(locale, key), file + ': missing interface key ' + key);
      assert.equal(typeof locale[key], 'string', file + ': invalid interface value ' + key);
      assert.ok(locale[key].trim(), file + ': empty interface value ' + key);
    }
  }
  assert.match(i18n, /fallback = code === 'en' \? \[\] : keys\.filter/);
  assert.match(i18n, /translated = keys\.length - missing\.length - fallback\.length/);
});
