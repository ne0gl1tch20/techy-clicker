import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const root = new URL('../src/locales/', import.meta.url);
const english = JSON.parse(await readFile(new URL('en.json', root), 'utf8'));
const i18nRuntime = await readFile(new URL('../src/core/i18n.js', import.meta.url), 'utf8');
const launcherRuntime = await readFile(new URL('../src/core/launcher.js', import.meta.url), 'utf8');
const musicRuntime = await readFile(new URL('../src/core/extra-managers.js', import.meta.url), 'utf8');
const localeFiles = (await readdir(root)).filter(file => file.endsWith('.json'));
const meta = new Set(['locale_code','locale_language','locale_native_name','test']);
const normalize = value => String(value ?? '')
  .replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
  .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
  .replace(/\u00a0/g, ' ').replace(/[\t\n\r ]+/g, ' ').trim();
const placeholders = value => [...String(value).matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map(match => match[1]).sort();

test('English is the single authoritative source dictionary', () => {
  assert.equal(english.locale_code, 'en-US');
  assert.equal(english.locale_language, 'English');
  assert.equal(new Set(Object.keys(english).map(normalize)).size, Object.keys(english).length,
    'English dictionary contains keys that collide after HTML entity and whitespace normalization');
  assert.ok(Object.hasOwn(english, 'CHECK & INSTALL'));
  assert.equal(english.BUY, 'BUY');
  assert.equal(english.MAX, 'MAX');
});

test('all locale dictionaries have the same keys and valid metadata', async () => {
  const keys = Object.keys(english).sort();
  assert.equal(localeFiles.length, 23);
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL(file, root), 'utf8'));
    assert.deepEqual(Object.keys(locale).sort(), keys, file + ': key set differs from en.json');
    assert.ok(locale.locale_code && locale.locale_language && locale.locale_native_name, file + ': incomplete metadata');
    for (const key of keys) {
      assert.equal(typeof locale[key], 'string', file + ': non-string value for ' + key);
      assert.ok(locale[key].trim(), file + ': empty value for ' + key);
    }
  }
});


test('Weather menu copy is translated in every supported locale', async () => {\n  const keys = ['Weather', 'Weather controls are coming soon.'];\n  for (const file of localeFiles) {\n    const locale = JSON.parse(await readFile(new URL(file, root), 'utf8'));\n    for (const key of keys) assert.ok(Object.hasOwn(locale, key), file + ' is missing ' + key);\n  }\n});\n\ntest('runtime localization preserves original templates across language changes', () => {
  assert.match(i18nRuntime, /export function setLocalizedText/);
  assert.match(i18nRuntime, /localizedElements\.set/);
  assert.match(i18nRuntime, /function matchTemplate/);
  assert.match(i18nRuntime, /templateEntries\(\)/);
  assert.match(i18nRuntime, /normalizeSource/);
  assert.match(i18nRuntime, /\[data-i18n\]/);
  assert.match(i18nRuntime, /document\.documentElement\.dir/);
});

test('new Arcade descriptions and hints are translated in every supported locale', async () => {
  const arcadeKeys = [
    'MEDALS','NEXT STAGE','STAGE CLEARED','TRY AGAIN','NO MEDAL','REPLAY STAGE','GOLD MEDAL','SILVER MEDAL','BRONZE MEDAL',
    'Ten quick challenges. Play actively, chase a high score and earn Gems.','✦ Earn Gems by playing','Rewards use active playtime and score. Each completed run pays once, with a per-run cap.',
    'ARCADE · GEM REWARDS','MINIGAME SESSION','STAGE','SESSION COMPLETE','RUN COMPLETE','RUN ENDED','Final score: {score}','SCORE','TIME','BEST STREAK','GEMS EARNED','Reward added to your Gem wallet.','Play a little longer or score higher to earn Gems.','BACK TO ARCADE','END SESSION',
    'Rotate circuit tiles to connect the source to the target.',
    'Connect every tile in the power path before moves run out.',
    'Route each material to the matching production bin.',
    'Read the incoming material and choose the matching lane.',
    'Repeat the signal pattern, including its rule changes.',
    'Watch the pattern first. Some stages reverse or skip a marked signal.',
    'Sort data tiles using the active rule.',
    'Classify each tile correctly. Accuracy matters more than speed.',
    'Collect every energy core and reach the exit.',
    'Plan a route. You have a limited number of moves.'
  ];
  for (const file of localeFiles.filter(file => file !== 'en.json')) {
    const locale = JSON.parse(await readFile(new URL(file, root), 'utf8'));
    for (const key of arcadeKeys) {
      assert.ok(locale[key] && normalize(locale[key]) !== normalize(english[key]),
        file + ': Arcade string is missing a real translation: ' + key);
    }
  }
});

test('starter character pack and selection rewards are translated in every supported locale', async () => {
  const starterKeys = [
    'STARTER CHARACTER PACK',
    'Starter character added to your team',
    'Collect through Wishes or the Starter Character Pack.',
    'Starter selection claimed',
    'Choose an active character in Wishes',
    'Choose one character to begin your collection.',
    '4-star starter selection',
    'Starter pack has already been claimed.',
    'Wish Shop',
    'This pack is free and can only be claimed once per save.',
    'Spend {cost} Gems on {count} Wish(es)?',
    'WISH ×1',
    'WISH ×10',
    'Wishes',
    'Total Wishes',
    'Spend Gems to discover characters. Rates and pity are shown before every pull.',
    'Every 10th Wish guarantees a 4★ or higher character. A 5★ character is guaranteed by the 50th Wish.',
    'One active character contributes its displayed perk. Employee bonuses remain separate and combine additively. Duplicate characters become fragments; 50 fragments upgrade a character by one level.',
    'Spend Gems to collect characters and discover perks',
    'Total Wishes:',
    'Characters collected',
    'Complete milestones, then claim both rewards when you are ready.',
    'Track milestones and claim Gems + Save Rank EXP',
    'MILESTONES & REWARDS',
    'Rank milestones',
    'Prestige, achievements and regular gameplay can grant EXP. Rank only increases when the next threshold is reached. EXP overflow carries forward.',
    'Achievements completed',
    'Achievements claimed',
    'CLAIMED',
    'REWARD READY',
    'CATEGORY',
    'IN PROGRESS',
    'SR EXP',
    'READY',
    'Clicking',
    'Earnings',
    'Progression',
    'Upgrades',
    'OVERVIEW',
    'CLICKING',
    'UPGRADES & TEAM',
    'STANDARD SIGNAL',
    'Signal Constellation',
    '5★ pity:',
    '4★ pity:',
    'Wish results',
    'Gems spent',
    'New character',
    'Not enough Gems for this Wish.',
    'Active character updated',
    'Character upgraded',
    'Not enough fragments',
    'Your wish results will appear here.',
    'RARITY',
    'NOT OWNED',
    'FRAGMENTS',
    'ACTIVE',
    'SET ACTIVE',
    'UPGRADE',
    'CHARACTER COLLECTION',
    'GEM BALANCE',
    'YOUR COLLECTION',
    'Total Wishes',
    'Characters'
  ];
  for (const file of localeFiles.filter(file => file !== 'en.json')) {
    const locale = JSON.parse(await readFile(new URL(file, root), 'utf8'));
    for (const key of starterKeys) {
      assert.ok(locale[key] && normalize(locale[key]) !== normalize(english[key]),
        file + ': starter character string is missing a real translation: ' + key);
    }
  }
});

test('translation placeholders match the English source exactly', async () => {
  const keys = Object.keys(english).filter(key => !meta.has(key));
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL(file, root), 'utf8'));
    for (const key of keys) {
      assert.deepEqual(placeholders(locale[key]), placeholders(english[key]),
        file + ': placeholder mismatch for ' + key);
    }
  }
});

test('translation coverage is measured honestly and enforced before release', async () => {
  const keys = Object.keys(english).filter(key => !meta.has(key));
  const report = [];
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL(file, root), 'utf8'));
    const missing = keys.filter(key => typeof locale[key] !== 'string' || !locale[key].trim());
    const fallback = file === 'en.json' ? [] : keys.filter(key =>
      !missing.includes(key) && normalize(locale[key]) === normalize(english[key])
    );
    const translated = keys.length - missing.length - fallback.length;
    const percentage = keys.length ? translated / keys.length * 100 : 100;
    report.push({ locale: file.slice(0, -5), translated, total: keys.length, fallback: fallback.length, missing: missing.length, percentage });
  }
  assert.equal(report.length, 23);
  assert.ok(report.every(item => item.missing === 0), 'Every locale must contain every authoritative English key');
  assert.ok(report.every(item => item.percentage >= 90),
    'Release blocked: each non-English locale must reach 90% real translation coverage. Current coverage: ' +
    report.filter(item => item.locale !== 'en').map(item => item.locale + ' ' + item.percentage.toFixed(1) + '%').join(', '));
});


test('notification engine copy is translated in all 23 supported locales', async () => {
  const notificationKeys = [
    'Notification diagnostics',
    'Android permission: {status}',
    'Pending Android notifications: {count}',
    'Scheduled Android notifications: {count}',
    'Test notification scheduled.',
    'Notification test could not be scheduled: {reason}',
    'Notification reconciliation completed: {scheduled} scheduled, {cancelled} cancelled.',
    'Techy Clicker notification test',
    'Your Android notification delivery is working.',
    'Daily reward ready',
    'A new daily check-in reward is ready. Open Objectives to claim it.',
    '{task} is complete. Open Events to review and claim its Gem reward.'
  ];
  for (const file of localeFiles.filter(file => file !== 'en.json')) {
    const locale = JSON.parse(await readFile(new URL(file, root), 'utf8'));
    for (const key of notificationKeys) {
      assert.ok(typeof locale[key] === 'string' && locale[key].trim(), file + ': missing notification translation ' + key);
      assert.notEqual(normalize(locale[key]), normalize(english[key]), file + ': notification string is still English fallback ' + key);
      assert.deepEqual(placeholders(locale[key]), placeholders(english[key]), file + ': notification placeholder mismatch ' + key);
    }
  }
});

test('dynamic launcher and music interface strings use the authoritative translator', () => {
  assert.match(launcherRuntime, /import \{ t \} from '\.\/i18n\.js'/);
  assert.match(launcherRuntime, /t\('SELECTED FOR NEW PROFILE'\)/);
  assert.match(launcherRuntime, /t\('Last played \{date\}'/);
  assert.match(launcherRuntime, /t\('Name your new save slot:'\)/);
  assert.match(launcherRuntime, /t\('Import failed: \{error\}'/);
  assert.match(musicRuntime, /import \{ t \} from '\.\/i18n\.js'/);
  assert.match(musicRuntime, /t\('Duration unknown'\)/);
  assert.match(musicRuntime, /t\('Your playlist is empty\. Import a local audio file to begin\.'\)/);
  assert.match(musicRuntime, /t\('Android audio focus is currently unavailable\.'\)/);
});

test('runtime localization has explicit safety guards for dynamic content and language switching', () => {
  assert.match(i18nRuntime, /function normalizeSource/);
  assert.match(i18nRuntime, /function matchTemplate/);
  assert.match(i18nRuntime, /export function setLocalizedText/);
  assert.match(i18nRuntime, /localizedElements\.set/);
  assert.match(i18nRuntime, /node\.parentElement\.closest\('script,style,code,pre,\[data-i18n-skip\],\[data-i18n\]'\)/);
  assert.match(i18nRuntime, /observer\.observe\(document\.body/);
  assert.match(i18nRuntime, /characterData: true/);
  assert.match(i18nRuntime, /attributeFilter: \[\.\.\.ATTRIBUTES, 'value'\]/);
  assert.match(i18nRuntime, /activeLanguage === 'ar' \? 'rtl' : 'ltr'/);
  assert.match(i18nRuntime, /Object\.hasOwn\(values, key\)/);
});

test('localization regression audit: no missing keys, new English fallbacks or placeholder drift', async () => {
  // Baseline ceilings capture the existing untranslated-copy debt. They may go down
  // as translations are completed, but must never increase without an explicit review.
  const fallbackCeilings = {
    ar:80, bn:70, de:119, es:109, fil:96, fr:114, hi:81,
    id:90, it:82, ja:101, ko:68, ms:89, nl:89, pl:85,
    'pt-BR':109, ru:69, th:67, tr:74, uk:77, vi:77,
    'zh-CN':64, 'zh-TW':72
  };
  const sourceKeys = Object.keys(english).filter(key => !meta.has(key));
  assert.equal(localeFiles.length, 23, 'expected exactly 23 locale files');
  for (const file of localeFiles) {
    const code = file.slice(0, -5);
    const locale = JSON.parse(await readFile(new URL(file, root), 'utf8'));
    const missing = sourceKeys.filter(key =>
      typeof locale[key] !== 'string' || !locale[key].trim()
    );
    const extra = Object.keys(locale).filter(key => !Object.hasOwn(english, key));
    // Character names may legitimately remain identical across locales.
    const fallback = code === 'en' ? [] : sourceKeys.filter(key =>
      !['Santa Claus', 'Marlow the Lantern Keeper', 'Sunny', 'Pip the Firework Maker', 'Petal the Gardener', 'Rowan the Orchard Keeper'].includes(key) && normalize(locale[key]) === normalize(english[key])
    );
    const mismatched = sourceKeys.filter(key =>
      JSON.stringify(placeholders(locale[key])) !== JSON.stringify(placeholders(english[key]))
    );
    assert.deepEqual(missing, [], file + ': missing translations');
    assert.deepEqual(extra, [], file + ': unexpected translation keys');
    assert.deepEqual(mismatched, [], file + ': placeholder mismatches');
    if (code !== 'en') {
      assert.ok(Object.hasOwn(fallbackCeilings, code), file + ': missing fallback regression baseline');
      assert.ok(
        fallback.length <= fallbackCeilings[code],
        file + ': English fallback count increased from ' + fallbackCeilings[code] +
          ' to ' + fallback.length + ': ' + fallback.slice(0, 12).join(' | ')
      );
    }
  }
});


test('Valentine, Easter and anniversary story copy is present in the narrative source', async () => {
  const storySource = await readFile(new URL('../src/data/event-stories.js', import.meta.url), 'utf8');
  const newStoryCopy = [
    'Hearts in Sync', 'Keeper of the Signal Garden', 'Heart Bits', 'Signal Sweetheart',
    'Heart Antenna', 'A little signal with a lot of heart.', 'Lovebug',
    'A tiny friend for the signal garden.', 'Reconnect the Heartline',
    'The Signal Garden has gone quiet. Every heart-shaped antenna has lost its glow.',
    'The garden runs on little signals sent between its lights. Could you help reconnect them?',
    'Signal Boost', 'Purchase 3 generator upgrades.', 'Broadcast a Little Kindness',
    'There it is! The whole garden is glowing again, and the signals are reaching everyone.',
    'One last thing: a garden works best when its crew grows together. Let us strengthen the team!',
    'Stronger Together', 'Reach 5 combined team levels.',
    'Egg Hunt at Dawn', 'Courier of the Spring Garden', 'Egg Tokens', 'Golden Egg Finder',
    'Golden Basket', 'A keepsake from the spring garden hunt.', 'Chick Buddy',
    'A cheerful little garden companion.', 'The Missing Map',
    'The spring egg hunt is ready, but the garden map has blown away!',
    'The trail markers are still here. Help me power the garden so we can find the path.',
    'Build the Trail', 'Own 5 generators in total.', 'The Last Golden Egg',
    'We found the map! The golden egg is tucked beside the oldest bloom.',
    'The garden is almost ready for its visitors. Give it one final burst of power!',
    'Power the Nest', 'Earn 5,000 lifetime Tech Points.',
    'The First Signal', 'Curator of the Game Archive', 'Memory Chips', 'Founding Technician',
    'First Build Badge', 'A keepsake from the very first release.', 'Pixel Pal',
    'A tiny friend from the archive.', 'The Archive Wakes',
    'Welcome to the archive! The first Techy Clicker build is waiting, but its signal is fading.',
    'Every tap leaves a little history behind. Help me bring the old signal back to life!',
    'Leave Your Mark', 'Tap the core 100 times.', 'A Future Worth Building',
    'The archive is glowing again. Look at how far this little project has come!',
    'The next chapter belongs to everyone still building. Let us make one more lasting upgrade.',
    'Build the Next Chapter', 'Purchase a Core upgrade.'
  ];
  for (const copy of newStoryCopy) {
    assert.ok(storySource.includes(copy),
      'Narrative event source is missing story copy: ' + copy);
  }
  // IDs and progress metric names are implementation data, not player-facing copy.
  for (const implementationKey of [
    'valentine-badge', 'valentine-companion', 'generatorUpgrades', 'teamLevels',
    'easter-badge', 'easter-companion', 'generators', 'lifetimePoints',
    'anniversary-badge', 'anniversary-companion', 'totalClicks', 'coreUpgrades'
  ]) {
    assert.ok(storySource.includes(implementationKey),
      'Narrative event source is missing implementation key: ' + implementationKey);
  }
});

test('all seasonal story copy is translated in all 23 locales', async () => {
  const seasonalKeys = [
    'Christmas Wonderland', 'The Lantern Mystery', 'The Great Summer Splash',
    'Countdown to Tomorrow', 'The Bloomlight Garden', 'The Golden Harvest',
    'Snowflakes', 'Candies', 'Sun Tokens', 'Spark Tokens', 'Petals', 'Acorns',
    'Keeper of the Christmas Core', 'Keeper of Hollow Street', 'Festival Lifeguard',
    'New Year Celebration Crew', 'Guardian of the Bloomlight Garden', 'Keeper of the Golden Orchard',
    'Winter Helper', 'Lantern Keeper', 'Wave Rider', 'Star Starter', 'Bloom Keeper', 'Golden Gatherer',
    'Santa Claus', 'A little hat for a big helper.', 'A tiny friend for the snowy season.',
    'A Broken Christmas', 'Ho ho ho! Wait... why is my Christmas Core offline?!',
    'The workshop has gone quiet and the delivery map is covered in errors.',
    'Could you help me restart the Core, little technician?', 'Warm up the workshop',
    'Tap the Tech Core 15 times to help the workshop wake up.', 'The Missing Presents',
    "Santa's Workshop Badge", 'Snow Buddy', 'Hollow Street Badge', 'Pumpkin Pal',
    'Sunny Beach Badge', 'Beach Ball', 'Midnight Sky Badge', 'Sparkler',
    'Bloomlight Garden Badge', 'Petal Friend', 'Golden Orchard Badge', 'Acorn Friend',
    "The Core is glowing again! But the presents are still missing.",
    "The elves found gift tags scattered around the workshop. We can follow them!",
    "One last push and Christmas delivery can begin. Thank you for helping!",
    "Recover the gift energy",
    "Tap the Tech Core 30 more times to power the gift scanner.",
    "Marlow the Lantern Keeper",
    "A badge for solving the lantern mystery.",
    "A pocket-sized pumpkin companion.",
    "Lights Out on Hollow Street",
    "The lanterns have gone dark across Hollow Street.",
    "Something has scattered their little ember stones.",
    "Will you help me bring the glow back?",
    "Relight the lanterns",
    "Tap the Tech Core 15 times to gather ember sparks.",
    "The Friendly Phantom",
    "There you are! The lanterns are glowing again.",
    "The phantom was only trying to find its way home.",
    "Let us light the final lantern and welcome it back.",
    "Guide the phantom home",
    "Tap the Tech Core 30 more times to light the path.",
    "Sunny",
    "A badge for powering the summer festival.",
    "A bright beach companion.",
    "A Festival Without Power",
    "The beach festival is ready, but the power is out!",
    "The wave machine needs a little extra energy.",
    "Can you help us get the summer party started?",
    "Power the wave machine",
    "Tap the Tech Core 15 times to charge the wave machine.",
    "The Big Wave",
    "The wave machine is back! The beach is cheering.",
    "One final wave will make this festival unforgettable.",
    "Ready? Let us bring on the splash!",
    "Launch the big wave",
    "Tap the Tech Core 30 more times to build the final wave.",
    "Pip the Firework Maker",
    "A badge for saving the countdown.",
    "A tiny celebration to carry around.",
    "A Countdown Glitch",
    "The countdown clock is stuck!",
    "Its star batteries have run completely flat.",
    "Help me recharge them before midnight arrives.",
    "Recharge the countdown",
    "Tap the Tech Core 15 times to charge the clock.",
    "A Sky Full of Stars",
    "The clock is ticking again. We made it!",
    "The fireworks are ready, but the launch sequence needs power.",
    "Let us send the new year off with a brilliant sky.",
    "Power the fireworks",
    "Tap the Tech Core 30 more times to prepare the finale.",
    "Petal the Gardener",
    "A badge for bringing the garden back to life.",
    "A little flower companion.",
    "The Sleeping Garden",
    "The garden has not bloomed this spring.",
    "Its Bloomlight crystal has lost its sparkle.",
    "Could you help me wake the flowers?",
    "Wake the flowerbeds",
    "Tap the Tech Core 15 times to gather Bloomlight.",
    "A Garden in Color",
    "Look! The first flowers are opening.",
    "The old tree still needs one burst of Bloomlight.",
    "Let us make the whole garden bloom together.",
    "Restore the old tree",
    "Tap the Tech Core 30 more times to restore the tree.",
    "Rowan the Orchard Keeper",
    "A badge for saving the harvest.",
    "A tiny orchard companion.",
    "The Missing Harvest",
    "The orchard baskets are empty. What happened?",
    "A gust scattered the golden harvest seeds.",
    "Help me gather enough energy to find them.",
    "Gather the harvest",
    "Tap the Tech Core 15 times to gather harvest energy.",
    "The Lantern Feast",
    "The harvest is safe and the orchard is glowing.",
    "Now we can prepare the lantern feast.",
    "One final burst of energy will light the celebration.",
    "Light the harvest feast",
    "Tap the Tech Core 30 more times to light the orchard."
  ];
  for (const file of localeFiles) {
    const locale = JSON.parse(await readFile(new URL(file, root), 'utf8'));
    for (const key of seasonalKeys) {
      assert.ok(typeof locale[key] === 'string' && locale[key].trim(), file + ': missing seasonal translation ' + key);
      if (file !== 'en.json' && !['Santa Claus', 'Marlow the Lantern Keeper', 'Sunny', 'Pip the Firework Maker', 'Petal the Gardener', 'Rowan the Orchard Keeper'].includes(key)) {
        assert.notEqual(normalize(locale[key]), normalize(english[key]),
          file + ': seasonal string is still an English fallback: ' + key);
      }
      assert.deepEqual(placeholders(locale[key]), placeholders(english[key]),
        file + ': seasonal placeholder mismatch: ' + key);
    }
  }
});

test('all React view translation calls resolve to authoritative source keys', async () => {
  const paths = ['../src/ui/react/screen-views.js','../src/ui/react/more-menu-view.js','../src/ui/react/stats-dashboard-view.js'];
  for (const path of paths) {
    const source = await readFile(new URL(path, import.meta.url), 'utf8');
    const keys = [...source.matchAll(/translate\('((?:[^'\\]|\\.)*)'/g)].map(match => match[1]);
    for (const key of keys) assert.ok(Object.hasOwn(english, key), path + ': missing English source key ' + key);
  }
  const moreMenu = await readFile(new URL('../src/ui/react/more-menu-view.js', import.meta.url), 'utf8');
  const statsView = await readFile(new URL('../src/ui/react/stats-dashboard-view.js', import.meta.url), 'utf8');
  assert.match(moreMenu, /useTranslation\(\)/);
  assert.match(statsView, /useTranslation\(\)/);
});

test('generator, save-slot, music and React utility copy is translated in all 23 locales', async () => {
  const labels = [
    'TIER {tier}','NEXT UNIT','Generator details',
    'Base output: {rate}/s per unit. Cost grows ×{growth} per purchase.',
    'Factors: Economy {stage} ×{economicScale}, Prestige ×{prestige}, Core ×{core}, Gems ×{gems}, Save Rank ×{saveRank}, plus team bonuses.',
    'Switch save','Rename save','More save actions','BACKUPS · {count}','Backup · {reason}',
    'Backup details','Backup snapshot','Save Slot: {name} · {id}',
    'Player profile: {name} · Shared across slots','Current: {value}',
    'Your current save stays safe until you confirm the restore.','No backups found for this slot.',
    'Play {title}','PREVIOUS TRACK','REPEAT · {mode}','No runtime logs captured.',
    'COMPLETE','EARNED','CHAPTER QUEST','EVENT EXCHANGE','Seasonal Keepsakes','MARK READ','UNREAD',
    'Your mailbox is empty.','Profile picture','PREVIEW','Restore backup',
    'This backup is damaged and cannot be restored.','Remove track','CLAIM','SEASONAL STORY','EXPORT FILE','IMPORT FILE','EXPORT TEXT','IMPORT TEXT','CREATE BACKUP','IMPORT BACKUP','RESTORE','Statistics overview','Playing in Chrome?','Install the Android app for the full native experience, with dedicated app integration and updates.','Get the app'
  ];
  for (const label of labels) assert.equal(english[label], label, 'Missing English source key: ' + label);
  for (const file of localeFiles.filter(file => file !== 'en.json')) {
    const locale = JSON.parse(await readFile(new URL(file, root), 'utf8'));
    for (const label of labels) {
      assert.notEqual(normalize(locale[label]), normalize(english[label]), file + ': untranslated React utility string ' + label);
      assert.deepEqual(placeholders(locale[label]), placeholders(english[label]), file + ': interpolation mismatch ' + label);
    }
  }
});

test('React localization is backed by i18next and react-i18next', async () => {
  const packageJson = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  const reactViews = await readFile(new URL('../src/ui/react/screen-views.js', import.meta.url), 'utf8');
  assert.ok(packageJson.dependencies.i18next, 'i18next dependency is missing');
  assert.ok(packageJson.dependencies['react-i18next'], 'react-i18next dependency is missing');
  assert.match(i18nRuntime, /from 'i18next'/);
  assert.match(i18nRuntime, /from 'react-i18next'/);
  assert.match(i18nRuntime, /initReactI18next/);
  assert.match(i18nRuntime, /Object\.entries\(dictionaries\)/);
  assert.match(i18nRuntime, /keySeparator: false/);
  assert.match(i18nRuntime, /syncReactI18next\(\)/);
  assert.match(reactViews, /import \{ useTranslation \} from 'react-i18next'/);
  assert.match(reactViews, /function ObjectiveTask[\s\S]*?useTranslation\(\)/);
  assert.match(reactViews, /export function ObjectivesView[\s\S]*?useTranslation\(\)/);
});

test('Objective Rank roadmap labels are translated in all 23 locales', async () => {
  const reactViews = await readFile(new URL('../src/ui/react/screen-views.js', import.meta.url), 'utf8');
  const labels = ['PASS REQUIRED','FREE','PAID','TRACK COMPLETE','OBJECTIVE RANK TRACK','READY TO CLAIM','KEEP PROGRESSING','RESET EVERY DAY','Daily objectives','RESET EVERY MONDAY','Weekly objectives','FREE + PAID REWARDS','Level roadmap'];
  for (const label of labels) {
    assert.ok(reactViews.includes("translate('" + label + "')"), 'React Objectives label is not localized: ' + label);
    assert.equal(english[label], label, 'English source key missing or not self-labelled: ' + label);
  }
  for (const file of localeFiles.filter(file => file !== 'en.json')) {
    const locale = JSON.parse(await readFile(new URL(file, root), 'utf8'));
    for (const label of labels) {
      assert.notEqual(normalize(locale[label]), normalize(english[label]),
        file + ': Objective Rank label still falls back to English: ' + label);
    }
  }
});

test('React screen components subscribe to react-i18next instead of injected legacy translators', async () => {
  const reactViews = await readFile(new URL('../src/ui/react/screen-views.js', import.meta.url), 'utf8');
  for (const name of ['HomeQuickBarView','WishCardGoalsView','AchievementsView','ObjectivesView','EventsView','EventArchiveView','NotificationCenterView','EventCalendarView','GeneratorEncyclopediaView','ProfileEditorView','SaveSlotsView','MusicTrackListView','MusicControlsView','SaveRankRoadmapView','WorldMapNodesView','SaveRankDetailView','SaveRankProgressView','AboutVersionsView','SettingsCategoryMenuView','DeveloperLogsView','ResourceUpdateDialogView','AboutAppUpdateView']) {
    const start = reactViews.indexOf('export function ' + name + '(');
    assert.notEqual(start, -1, 'Missing React view: ' + name);
    const next = reactViews.indexOf('\nexport function ', start + 1);
    const body = reactViews.slice(start, next === -1 ? reactViews.length : next);
    assert.match(body, /const \{ t: translate \} = useTranslation\(\)/, name + ' must subscribe to react-i18next');
    assert.doesNotMatch(body.slice(0, body.indexOf('{') + 1), /\bt\s*=\s*value\s*=>/,
      name + ' must not accept an injected identity translator');
  }
});

test('Objective Rank details and Premium Pass copy are translated in every locale', async () => {
  const reactViews = await readFile(new URL('../src/ui/react/screen-views.js', import.meta.url), 'utf8');
  const start = reactViews.indexOf('export function ObjectivesView');
  const end = reactViews.indexOf('export function GeneratorEncyclopediaView', start);
  const objectivesView = reactViews.slice(start, end);
  const labels = [
    'LEVEL {{level}}','OBJECTIVE EXP {{current}} / 100','Progress is earned through Objective EXP',
    'Daily and weekly tasks grant Objective EXP. Every 100 Objective EXP unlocks the next reward level.',
    'PREMIUM PASS ACTIVE','PREMIUM PASS','Paid rewards unlocked','Unlock the right-side reward lane',
    'Paid rewards can now be claimed at every unlocked Objective Rank level.',
    'One purchase unlocks the paid reward at every current and future Objective Rank level this season.',
    'OWNED','BUY PASS · 1,000,000 GEMS','FREE ZONE','OBJECTIVE RANK','PAID ZONE',
    'Roadmap progress follows Objective EXP and resets with the 28-day season. Free rewards remain available without the pass.',
    'OR {{level}}'
  ];
  for (const label of labels) {
    assert.ok(objectivesView.includes("translate('" + label + "'"), 'React Objectives copy is not routed through react-i18next: ' + label);
    assert.equal(english[label], label, 'English source key missing: ' + label);
  }
  for (const file of localeFiles.filter(file => file !== 'en.json')) {
    const locale = JSON.parse(await readFile(new URL(file, root), 'utf8'));
    for (const label of labels) {
      assert.notEqual(normalize(locale[label]), normalize(english[label]),
        file + ': Objective Rank copy still falls back to English: ' + label);
      assert.deepEqual(placeholders(locale[label]), placeholders(english[label]),
        file + ': Objective Rank interpolation mismatch: ' + label);
    }
  }
});

test('Objectives status labels use the shared localization runtime', async () => {
  const renderer = await readFile(new URL('../src/ui/objectives-renderer.js', import.meta.url), 'utf8');
  const reactViews = await readFile(new URL('../src/ui/react/screen-views.js', import.meta.url), 'utf8');
  assert.match(renderer, /import\s*\{\s*t\s*\}/);
  assert.match(renderer, /const task=\(taskData,p\)/, 'task data must not shadow the localization function');
  assert.doesNotMatch(renderer, /const task=\(t,p\)/, 'task data shadows the localization function');
  for (const label of ['CLAIMED', 'READY', 'IN PROGRESS', 'LOCKED', 'GEMS']) {
    assert.ok(renderer.includes("t('" + label + "')"), 'Legacy Objectives status is not localized: ' + label);
    assert.ok(
      reactViews.includes("translate('" + label + "')") || reactViews.includes("t('" + label + "')"),
      'React Objectives status is not localized: ' + label
    );
  }
  for (const label of ['COMPLETE', 'CLAIM']) {
    assert.ok(renderer.includes("t('" + label + "')"), 'Legacy Objectives action is not localized: ' + label);
    assert.ok(
      reactViews.includes("translate('" + label + "')") || reactViews.includes("t('" + label + "')"),
      'React Objectives action is not localized: ' + label
    );
  }
  for (const file of localeFiles.filter(file => file !== 'en.json')) {
    const locale = JSON.parse(await readFile(new URL(file, root), 'utf8'));
    for (const label of ['CLAIMED', 'READY', 'IN PROGRESS', 'LOCKED', 'GEMS']) {
      assert.notEqual(normalize(locale[label]), normalize(english[label]),
        file + ': Objectives status still falls back to English: ' + label);
    }
  }
});
