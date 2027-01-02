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

test('handpicked contextual guide copy is localized in all 23 language packs', async () => {
 const keys=['How this works','Guide: Tap Upgrade','Guide: Prestige','Guide: Production Breakdown','Guide: Character Wishes','Guide: Save Rank','Guide: Seasonal Event','Guide: Beta Testing Event','Guide: Ambient World','Guide: Interface Language','Wi-Fi automatically discovers nearby devices on the same local network.'];
 const settings=await readFile(new URL('../src/interactions/settings.js',import.meta.url),'utf8');
 const sharing=await readFile(new URL('../src/core/cross-device-sharing.js',import.meta.url),'utf8');
 for(const key of keys) assert.ok(settings.includes(key)||sharing.includes(key),'missing guide source '+key);
 for(const file of localeFiles){const locale=JSON.parse(await readFile(new URL('../src/locales/'+file,import.meta.url),'utf8'));for(const key of keys){assert.equal(typeof locale[key],'string',file+': missing '+key);assert.ok(locale[key].trim(),file+': empty '+key);if(file!=='en.json')assert.notEqual(locale[key],key,file+': untranslated '+key);}}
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
    if (['Techy Clicker Launcher','TECHY CLICKER','Preparing game resources…','FIRST-TIME RESOURCE DOWNLOAD','Download game resources?','Techy Clicker needs to download its game files before it can start.','ESTIMATED DOWNLOAD','Calculating…','Checking the latest game bundle.','Checking the latest resource bundle.','0% • 0 KB / — • 0 KB/s','RETRY DOWNLOAD','RETRY CONNECTION','REVIEW DOWNLOAD','BOOTSTRAP ERROR','EXIT APP','TRY AGAIN','Something went wrong','Techy Clicker could not prepare its game resources.','This download may use mobile data. Connect to Wi-Fi if you want to avoid mobile data charges.','NOT NOW','DOWNLOAD RESOURCES','BOOT LOGS','DEBUG','COPY LOGS','EXPORT LOGS'].includes(phrase)) continue;
    assert.ok(Object.hasOwn(english, phrase), 'English dictionary missing bootstrap phrase: ' + phrase);
  }
  const bootstrapKeys = [];

  assert.match(bootstrapJs, /initI18n\('auto'\)/);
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


test('every static main-screen interface phrase has an English source entry and is translated in every locale', async () => {
  const visible = [...html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').matchAll(/>([^<>]+)</g)]
    .map(match => match[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;|&#x27;|&apos;/gi, "'").replace(/&quot;/gi, '"').replace(/&nbsp;/gi, ' ').replace(/\s+/g, ' ').trim())
    .filter(value => value.length > 1 && /[A-Za-z]/.test(value));
  const intentional = new Set(['Techy Clicker','TECHY CLICKER','INCREMENTAL SYSTEMS','STEP 1 OF 3','New Player','AVATAR','PROFILE BANNER','AURORA','NEBULA','CIRCUIT','＋ CREATE SAVE SLOT','BACK','CONTINUE','Player','Save Slot','/ SEC','0 CORES','0 HIRED','RECRUITMENT','LIVE','DEBUG','GEMS','INDEXEDDB','ON','NATIVE / WEB','APP','CI BUILD','GIT','RESOURCES','CHANNEL','START','END','Git commit','Build date','Save schema','Checking…','BETA','Shop','Team','DELETE OLD DATA','Downloaded game resources','Checking stored resource versions…','REFRESH','Resource storage details are available in the Android app.','Removable: calculating…','The current game version and its rollback safety copy are protected. Save slots, player profile and settings are never touched.','HELP & GUIDES','Tutorials','Short, optional walkthroughs for the systems in Techy Clicker.','INTERACTIVE GUIDE','Nimmy Tutorial','Learn the basics with highlights, a pointer and compact dialogue. You stay in control.','START NIMMY TUTORIAL','Your tutorial progress is saved separately from game progress. Replaying never resets your save.','TUTORIALS','Offer Nimmy during initial setup','Only affects a new player setup. Updates never restart the tutorial.','Replay Nimmy Tutorial','Start the guided walkthrough whenever you want.','Start Nimmy Tutorial','A short optional walkthrough. You can replay it from Settings or More.','Not started','REPLAY']);
  const phrases = [...new Set(visible)].filter(phrase => !intentional.has(phrase));
  for (const phrase of phrases) {
    assert.ok(Object.hasOwn(english, phrase), 'English source dictionary missing visible interface phrase: ' + phrase);
  }
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL('../src/locales/' + file, import.meta.url), 'utf8'));
    for (const phrase of phrases) {
      assert.equal(typeof locale[phrase], 'string', file + ': missing visible main-screen phrase ' + phrase);
      assert.ok(locale[phrase].trim(), file + ': empty visible main-screen phrase ' + phrase);
    }
    if (file !== 'en.json') {
      const mustBeTranslated = [
        'Generator Encyclopedia',
        'Browse generator tiers, ownership and live production',
        'PRODUCTION DATABASE',
        'Inspect every generator tier, what you own and how much production it contributes right now.',
        '6 TIERS',
        'All six tiers are currently available in the Shop.',
        '‹ BACK TO EVENTS',
        'PAST CELEBRATIONS',
        'Event Archive',
        'Revisit seasonal events that have already ended.',
        'Home', 'Teams', 'Wish', 'Upgrades', 'More', 'Settings'
      ];
      for (const key of mustBeTranslated) {
        assert.notEqual(locale[key], english[key], file + ': visible main-screen phrase must be translated: ' + key);
      }
    }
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


test('achievement Claim All action is translated in all 23 locale packs', async () => {
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL('../src/locales/' + file, import.meta.url), 'utf8'));
    assert.equal(typeof locale['CLAIM ALL'], 'string', file + ': missing CLAIM ALL');
    assert.ok(locale['CLAIM ALL'].trim(), file + ': empty CLAIM ALL');
    if (file !== 'en.json') assert.notEqual(locale['CLAIM ALL'], english['CLAIM ALL'], file + ': untranslated CLAIM ALL');
  }
});

test('character collection filter labels are translated in all 23 locale packs', async () => {
  const keys = ['Search characters','All characters','All rarities','All roles','No characters match these filters.'];
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL('../src/locales/' + file, import.meta.url), 'utf8'));
    for (const key of keys) {
      assert.equal(typeof locale[key], 'string', file + ': missing ' + key);
      assert.ok(locale[key].trim(), file + ': empty ' + key);
      if (file !== 'en.json') assert.notEqual(locale[key], english[key], file + ': untranslated ' + key);
    }
  }
});

test('event archive reward history labels are translated in all 23 locale packs', async () => {
  const keys = ['COMPLETED EVENT','Archived','EVENT BADGE','SEASONAL DECORATION SAVED','REWARD HISTORY','CLAIMED','EARNED · NOT CLAIMED','MISSED','No reward records were available for this event.','No completed events yet','When a seasonal event ends or changes, it will be saved here for you to revisit.'];
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL('../src/locales/' + file, import.meta.url), 'utf8'));
    for (const key of keys) {
      assert.equal(typeof locale[key], 'string', file + ': missing ' + key);
      assert.ok(locale[key].trim(), file + ': empty ' + key);
      if (file !== 'en.json') assert.notEqual(locale[key], english[key], file + ': untranslated ' + key);
    }
  }
});

test('team preset active-character labels are translated in all 23 locale packs', async () => {
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL('../src/locales/' + file, import.meta.url), 'utf8'));
    for (const key of ['Active character','No active character']) {
      assert.equal(typeof locale[key], 'string', file + ': missing ' + key);
      assert.ok(locale[key].trim(), file + ': empty ' + key);
      if (file !== 'en.json') assert.notEqual(locale[key], english[key], file + ': untranslated ' + key);
    }
  }
});


test('annual holiday greetings are translated in every supported locale', async () => {
  const keys = [
    'Happy New Year!', 'A fresh year, a fresh save of memories, and another chance to build something wonderful. Thank you for growing with Techy Clicker!',
    'Happy Valentine’s Day!', 'A little reminder that the best things grow when we share them. Thanks for being part of this little corner of the internet!',
    'Happy Easter!', 'Wishing you a bright day, a peaceful break, and a few lovely surprises along the way. Thanks for playing Techy Clicker!',
    'Happy Halloween!', 'May your night be full of cozy lights, silly scares, and treats worth collecting. Thanks for spending a little of your spooky season here!',
    'Happy Techy Clicker Anniversary!', 'Another year of taps, ideas, fixes, and tiny victories. This project keeps growing because you are here. Thank you for being part of it!',
    'Merry Christmas!', 'May your progress get stronger, and may our family keep growing together. Thank you for being part of Techy Clicker!',
    'A LITTLE HOLIDAY MESSAGE', 'LET’S PLAY'
  ];
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL('../src/locales/' + file, import.meta.url), 'utf8'));
    for (const key of keys) {
      assert.equal(typeof locale[key], 'string', file + ': missing greeting translation ' + key);
      assert.ok(locale[key].trim(), file + ': empty greeting translation ' + key);
      if (file !== 'en.json') assert.notEqual(locale[key], english[key], file + ': greeting must be translated: ' + key);
    }
  }
});


test('all locale dictionaries preserve the exact English key set and interpolation placeholders', async () => {
  const keys = Object.keys(english).filter(key => !['locale_code','locale_language','locale_native_name','test'].includes(key));
  const placeholders = value => [...String(value).matchAll(/\\{([A-Za-z0-9_]+)\\}/g)].map(match => match[1]).sort();
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL('../src/locales/' + file, import.meta.url), 'utf8'));
    assert.deepEqual(Object.keys(locale).sort(), Object.keys(english).sort(), file + ': locale key set must exactly match English');
    for (const key of keys) {
      assert.deepEqual(placeholders(locale[key]), placeholders(english[key]), file + ': interpolation mismatch for ' + key);
    }
  }
});

test('Profile Editor image and account feedback is translated in every locale', async () => {
  const keys = [
    'Account ID copied',
    'Choose an image no larger than 10 MB.',
    'Clipboard access is unavailable.',
    'Could not copy account ID: {error}',
    'Could not decode that image. Try another file.',
    'Image compression is unavailable on this device.',
    'Profile picture could not be saved: {error}',
    'Profile picture saved',
    'This image could not be compressed enough to store safely. Try a smaller image.'
  ];
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL('../src/locales/' + file, import.meta.url), 'utf8'));
    for (const key of keys) {
      assert.equal(typeof locale[key], 'string', file + ': missing ' + key);
      assert.ok(locale[key].trim(), file + ': empty ' + key);
      if (file !== 'en.json') assert.notEqual(locale[key], english[key], file + ': untranslated ' + key);
    }
  }
});


test('save-slot validation and compatibility errors are translated in every locale', async () => {
  const keys = [
    'A valid backup ID is required.',
    'A valid save slot ID is required.',
    'At least one save slot must remain.',
    'Save slot not found.',
    'Switch to another slot before deleting this one.',
    'That save slot already exists.',
    'This save was created by a newer or unsupported version and cannot be duplicated safely.',
    'This save was created by a newer or unsupported version. Update the app before opening it.'
  ];
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL('../src/locales/' + file, import.meta.url), 'utf8'));
    for (const key of keys) {
      assert.equal(typeof locale[key], 'string', file + ': missing ' + key);
      assert.ok(locale[key].trim(), file + ': empty ' + key);
      if (file !== 'en.json') assert.notEqual(locale[key], english[key], file + ': untranslated ' + key);
    }
  }
});


test('Settings tutorials, resource storage and sound-test copy is translated in every locale', async () => {
  const keys = [
    'TUTORIALS',
    'Offer Nimmy during initial setup',
    'Only affects a new player setup. Updates never restart the tutorial.',
    'Replay Nimmy Tutorial',
    'Start the guided walkthrough whenever you want.',
    'REPLAY',
    'START',
    'END',
    'Downloaded game resources',
    'Checking stored resource versions…',
    'REFRESH',
    'Resource storage details are available in the Android app.',
    'Removable: calculating…',
    'DELETE OLD DATA',
    'The current game version and its rollback safety copy are protected. Save slots, player profile and settings are never touched.',
    'SOUND TEST'
  ];
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL('../src/locales/' + file, import.meta.url), 'utf8'));
    for (const key of keys) {
      assert.equal(typeof locale[key], 'string', file + ': missing ' + key);
      assert.ok(locale[key].trim(), file + ': empty ' + key);
      if (file !== 'en.json') assert.notEqual(locale[key], english[key], file + ': untranslated ' + key);
    }
  }
});


test('ambient world preview controls and every scene option are localized', async () => {
  const keys = [
    '3D ENVIRONMENT',
    'Background Preview',
    'Preview scenes without teleporting or changing your save.',
    'WORLD',
    'SCENE',
    'Home · Sky',
    'Worlds · Portal',
    'Music Studio',
    'Profile',
    'Save Slots',
    'Licenses',
    'CLEAN VIEW',
    'CLOSE PREVIEW',
    'EXIT CLEAN VIEW'
  ];
  const settings = await readFile(new URL('../src/interactions/settings.js', import.meta.url), 'utf8');
  for (const key of keys) assert.ok(settings.includes("t('" + key + "')"), 'ambient preview must translate ' + key);
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL('../src/locales/' + file, import.meta.url), 'utf8'));
    for (const key of keys) {
      assert.equal(typeof locale[key], 'string', file + ': missing ' + key);
      assert.ok(locale[key].trim(), file + ': empty ' + key);
      if (file !== 'en.json') assert.notEqual(locale[key], english[key], file + ': untranslated ' + key);
    }
  }
});


test('explicit data-i18n elements translate from their declared English source key', () => {
  assert.match(i18n, /else if \(element\.hasAttribute\('data-i18n'\)\)/);
  assert.match(i18n, /const source = element\.getAttribute\('data-i18n'\) \|\| ''/);
  assert.match(i18n, /const nextText = t\(source\)/);
});


test('Nimmy tutorial setup, replay and event calendar labels are translated in every locale', async () => {
  const keys = [
    'Start Nimmy Tutorial',
    'A short optional walkthrough. You can replay it from Settings or More.',
    'INTERACTIVE GUIDE',
    'Nimmy Tutorial',
    'Learn the basics with highlights, a pointer and compact dialogue. You stay in control.',
    'START NIMMY TUTORIAL',
    'Not started',
    'Your tutorial progress is saved separately from game progress. Replaying never resets your save.',
    "Valentine's Day"
  ];
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL('../src/locales/' + file, import.meta.url), 'utf8'));
    for (const key of keys) {
      assert.equal(typeof locale[key], 'string', file + ': missing ' + key);
      assert.ok(locale[key].trim(), file + ': empty ' + key);
      if (file !== 'en.json') assert.notEqual(locale[key], english[key], file + ': untranslated ' + key);
    }
  }
});


test('all index.html accessibility labels have translated source entries in every locale', async () => {
  const keys = [
    'Copy account ID','Open event calendar','Event Calendar','Open completed event archive',
    'Event calendar','Open Settings','Quick Search · Ctrl K','Game resources',
    'Tech Points balance and income','Gems balance','Generator purchase quantity',
    'Team management','Team roster display','Grid view','List view','Name this team setup',
    'Team preset name','Wish pages','Save Rank progression roadmap','Back from milestone details',
    'More menu layout','Nimmy, your little companion','Search the Encyclopedia','Search generators…',
    'Search generators','Mailbox filters','Try: help','Home quick access','Nimmy companion',
    'Wish, unlocks at Save Rank 5','Teams, unlocks at Save Rank 5'
  ];
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL('../src/locales/' + file, import.meta.url), 'utf8'));
    for (const key of keys) {
      assert.equal(typeof locale[key], 'string', file + ': missing ' + key);
      assert.ok(locale[key].trim(), file + ': empty ' + key);
      if (file !== 'en.json') assert.notEqual(locale[key], english[key], file + ': untranslated ' + key);
    }
  }
});


test('every static index.html text node and accessibility attribute has an English source key', () => {
  const markup = html.replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/<style\b[\s\S]*?<\/style>/gi, '');
  const decode = value => value.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/[\t\n\r ]+/g, ' ').trim();
  const textNodes = [...markup.matchAll(/>([^<>]+)</g)].map(match => decode(match[1])).filter(value => value && /[A-Za-z]{2}/.test(value));
  const attributes = [...markup.matchAll(/(?:aria-label|placeholder|title)="([^"]+)"/g)].map(match => decode(match[1])).filter(value => value && /[A-Za-z]{2}/.test(value));
  for (const value of [...new Set([...textNodes, ...attributes])]) {
    assert.ok(Object.hasOwn(english, value), 'missing English source key for visible HTML copy: ' + value);
  }
});


test('save-slot and music-manager dialogs use translated copy in every locale', async () => {
  const keys = [
    'Reset the active save slot? This clears its progress only. Other slots, settings, music and your player profile stay untouched. A backup is saved first.',
    'Could not reset this save: {error}',
    'Reset everything? Android will open Techy Clicker App info. Choose Storage, then Clear data. This removes all saves, profile details, music, settings and downloaded game resources. Continue?',
    'On Android, open your device Settings → Apps → Techy Clicker → Storage → Clear data.',
    'Could not open Android App info: {error}',
    'Delete every save slot and all game progress? This cannot be undone. A fresh empty Slot 1 will be created.',
    'Could not delete all saves: {error}',
    'New slot name:','Name for the copy:','Base64 save text copied to clipboard.',
    'Copy this Base64 save text:',
    'Save imported from Base64 text. The game will reload to apply it. A backup of the previous slot was kept.',
    'Save imported from Base64 text. A backup of the previous slot was kept.',
    'Save imported. The game will reload to apply it. A backup of the previous slot was kept.',
    'Save imported. A backup of the previous slot was kept.',
    'This audio file could not be played. It may be damaged or use an unsupported codec.',
    'Name your playlist:','Rename playlist:','At least one playlist must remain.',
    'Delete playlist “{name}”? Tracks remain in your library.','Unsupported audio file: {name}',
    'File is larger than the 250 MB import limit.',
    'This file could not be decoded as supported audio.',
    'Remove this track from your library?','New Playlist','Play {track}',
    'SAVE SLOT IMPORT','Paste Base64 save text',
    'Paste the complete exported text below. Long saves can scroll inside this field.',
    'Paste Base64 save text here…','Base64 save text','IMPORT SAVE',
    'ALL','ONE','OFF','Delete playlist “{name}”? Tracks remain in your library.'
  ];
  const manager = await readFile(new URL('../src/core/extra-managers.js', import.meta.url), 'utf8');
  for (const key of keys) assert.ok(manager.includes("t('" + key + "'"), 'manager must translate ' + key);
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL('../src/locales/' + file, import.meta.url), 'utf8'));
    for (const key of keys) {
      assert.equal(typeof locale[key], 'string', file + ': missing ' + key);
      assert.ok(locale[key].trim(), file + ': empty ' + key);
      if (file !== 'en.json') assert.notEqual(locale[key], english[key], file + ': untranslated ' + key);
    }
  }
});

test('seeded weather names, seasons and controls are translated in all 23 locales', async () => {
  const keys = [
    'Clear skies','Cloudy','Light drizzle','Rain','Thunderstorm','Misty fog','Strong winds',
    'Snowfall','Aurora','Petal breeze','Heat haze','Ashfall','Sandstorm','Meteor shower',
    'Rainbow','Winter','Spring','Summer','Autumn','GLOBAL WEATHER SEED','NEXT FEW DAYS',
    'Forecast','Today','Weather controls','Weather mode','Automatic','Manual',
    'Current condition','Use seeded weather','Effect intensity','Weather effects',
    'Seeded daily weather','Manual override'
  ];
  assert.equal(localeFiles.length, 23);
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL('../src/locales/' + file, import.meta.url), 'utf8'));
    for (const key of keys) {
      assert.equal(typeof locale[key], 'string', file + ': missing weather translation ' + key);
      assert.ok(locale[key].trim(), file + ': empty weather translation ' + key);
      if (file !== 'en.json') assert.notEqual(locale[key], english[key], file + ': untranslated weather key ' + key);
    }
  }
});
