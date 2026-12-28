import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('Home and Shop share the persisted generator purchase quantity and preview the bulk cost', async () => {
  const html = await read('../index.html');
  const renderer = await read('../src/ui/shop-renderers.js');
  const main = await read('../src/main.js');
  const gameplay = await read('../src/interactions/gameplay.js');
  assert.match(html, /id="home-quick-bar-react-root"/);
  const homeBar = await read('../src/ui/react/screen-views.js');
  assert.match(homeBar, /id:'home-purchase-quantity','data-purchase-quantity'/);
  assert.match(html, /id="purchase-quantity" data-purchase-quantity/);
  assert.match(renderer, /target\.id === 'home-generators'/);
  assert.match(renderer, /data-buy-quantity=.*selectedQuantity/);
  assert.match(renderer, /purchaseLabel/);
  assert.match(main, /querySelectorAll\('\[data-purchase-quantity\]'\)/);
  assert.match(gameplay, /matches\?\.\('\[data-purchase-quantity\]'\)/);
});

test('account IDs expose compact copy actions in first launch and profile', async () => {
  const html = await read('../index.html');
  const launcher = await read('../src/core/launcher.js');
  const profile = await read('../src/interactions/profile.js');
  assert.match(html, /id="launcher-account-id-copy"/);
  assert.match(html, /id="profile-account-id-copy"/);
  assert.ok(launcher.includes('navigator.clipboard?.writeText'));
  assert.ok(launcher.includes('navigator.clipboard.writeText(id)'));
  assert.ok(profile.includes('navigator.clipboard?.writeText'));
  assert.ok(profile.includes('navigator.clipboard.writeText(id'));
});

test('settings use More-style category navigation and curated contextual help in an animated scrollable drawer', async () => {
  const settings = await read('../src/interactions/settings.js');
  const styles = await read('../src/styles/02-interactions.css');
  assert.match(settings, /settings-category-menu/);
  assert.match(settings, /settings-category-action/);
  assert.match(settings, /settings-category-detail/);
  assert.match(settings, /BACK TO SETTINGS/);
  assert.doesNotMatch(settings, /settings-tab-nav|role', 'tablist/);
  assert.match(settings, /parseMarkdown\(t\(guide\[1\]\)\)/);
  assert.match(settings, /MutationObserver/);
  assert.match(settings, /guideTargets = \[/);
  assert.match(settings, /Guide: Tap Upgrade/);
  assert.match(settings, /Guide: Interface Language/);
  assert.match(settings, /\.wish-banner/);
  assert.doesNotMatch(settings, /\.stat-card|\.team-card|\.character-card|\.achievement-row/);
  assert.match(settings, /requestAnimationFrame\(\(\) => \{/);
  assert.match(settings, /is-closing/);
  assert.match(styles, /\.context-help-content\{[^}]*overflow-y:auto/);
  assert.match(styles, /\.context-help-dialog\.is-open \.context-help-sheet/);
  assert.match(styles, /\.context-help-dialog\.is-closing \.context-help-sheet/);
  assert.match(styles, /prefers-reduced-motion:reduce/);
  assert.match(styles, /\.settings-category-action/);
  assert.match(styles, /\.settings-category-detail\{[^}]*overflow-y:auto/);
  assert.doesNotMatch(styles, /\.settings-tab-nav/);
});

test('save slots keep Switch, Rename and More visible while secondary actions live in the popup', async () => {
  const manager = await read('../src/core/extra-managers.js');
  const views = await read('../src/ui/react/screen-views.js');
  assert.match(views, /'data-slot-switch': slot.id/);
  assert.match(views, /'data-slot-rename': slot.id/);
  assert.match(views, /'data-slot-more-toggle': slot.id/);
  assert.match(views, /save-slot-more-menu hidden/);
  assert.match(manager, /button\.dataset\.slotMoreToggle/);
});

test('claimable achievements expose a scroll target and keep reward-ready cards readable', async () => {
  const renderer = await read('../src/ui/page-renderers.js');
  const navigation = await read('../src/navigation/controller.js');
  const styles = await read('../src/styles/02-interactions.css');
  const layout = await read('../src/styles/01-foundation.css');
  assert.match(renderer, /data-achievement-id=/);
  assert.match(renderer, /ready\?'<span class="attention-guide-cue">/);
  assert.doesNotMatch(renderer, /guidedTarget\.prepend\(cue\)/);
  assert.match(renderer, /attention-guided-target/);
  assert.match(navigation, /target\.scrollIntoView/);
  assert.match(styles, /\.achievement-row\.attention-guided-target/);
  assert.match(layout, /\.achievement-row\.claimable\{display:grid;grid-template-columns:28px minmax\(0,1fr\) auto/);
  assert.match(layout, /\.achievement-row>\.achievement-reward\{flex:0 0 auto/);
});;


test('all curated contextual guides have distinct translations in every shipped locale', async () => {
  const guideKeys = [
    'Guide: Tap Upgrade', 'Guide: Prestige', 'Guide: Production Breakdown',
    'Guide: Character Wishes', 'Guide: Save Rank', 'Guide: Seasonal Event',
    'Guide: Beta Testing Event', 'Guide: Ambient World', 'Guide: Interface Language'
  ];
  const english = JSON.parse(await read('../src/locales/en.json'));
  const localeFiles = ['ar','bn','de','es','fil','fr','hi','id','it','ja','ko','ms','nl','pl','pt-BR','ru','th','tr','uk','vi','zh-CN','zh-TW'];
  for (const locale of localeFiles) {
    const dictionary = JSON.parse(await read('../src/locales/' + locale + '.json'));
    for (const key of guideKeys) {
      assert.equal(typeof dictionary[key], 'string', locale + ' is missing ' + key);
      assert.ok(dictionary[key].trim(), locale + ' has an empty ' + key);
      assert.notEqual(dictionary[key], english[key], locale + ' falls back to English for ' + key);
    }
  }
});


test('achievement titles and descriptions are localized in every supported locale', async () => {
  const keys = [
    'First Signal', 'Make your first Wish.',
    'Constellation Search', 'Make 10 Wishes.',
    'Brightest Signal', 'Collect a 5-star character.'
  ];
  const english = JSON.parse(await read('../src/locales/en.json'));
  const localeFiles = ['ar','bn','de','es','fil','fr','hi','id','it','ja','ko','ms','nl','pl','pt-BR','ru','th','tr','uk','vi','zh-CN','zh-TW'];
  const renderer = await read('../src/ui/page-renderers.js');
  assert.match(renderer, /t\(item\.name\)/);
  assert.match(renderer, /t\(item\.description\)/);
  for (const locale of localeFiles) {
    const dictionary = JSON.parse(await read('../src/locales/' + locale + '.json'));
    for (const key of keys) {
      assert.ok(dictionary[key] && dictionary[key].trim(), locale + ' is missing ' + key);
      assert.notEqual(dictionary[key], english[key], locale + ' has an untranslated achievement string: ' + key);
    }
  }
});


test('achievement milestone templates and metric labels are translated in all 23 locales', async () => {
  const keys = [
    'Achievement milestone {target}', 'Reach {target} {metric}.',
    'Achievement metric: total taps',
    'Achievement metric: lifetime Tech Points',
    'Achievement metric: TP per second',
    'Achievement metric: generators',
    'Achievement metric: tap upgrades',
    'Achievement metric: active teammates',
    'Achievement metric: combined team levels',
    'Achievement metric: Wishes',
    'Achievement metric: unique characters',
    'Achievement metric: 4-star characters',
    'Achievement metric: 5-star characters',
    'Achievement metric: arcade stages',
    'Achievement metric: lifetime Gems earned',
    'Lifetime Gems Earned'
  ];
  const english = JSON.parse(await read('../src/locales/en.json'));
  const localeFiles = ['ar','bn','de','es','fil','fr','hi','id','it','ja','ko','ms','nl','pl','pt-BR','ru','th','tr','uk','vi','zh-CN','zh-TW'];
  const renderer = await read('../src/ui/page-renderers.js');
  assert.match(renderer, /t\(item\.name, item\.nameValues\)/);
  assert.match(renderer, /metric: t\(item\.descriptionValues\?\.metric/);
  for (const locale of localeFiles) {
    const dictionary = JSON.parse(await read('../src/locales/' + locale + '.json'));
    for (const key of keys) {
      assert.ok(dictionary[key] && dictionary[key].trim(), locale + ' is missing ' + key);
      assert.notEqual(dictionary[key], english[key], locale + ' has untranslated achievement copy: ' + key);
    }
  }
});


test('Achievements offers a localized bulk-claim action for all ready rewards', async () => {
  const html = await read('../index.html');
  const renderer = await read('../src/ui/page-renderers.js');
  const gameplay = await read('../src/interactions/gameplay.js');
  const main = await read('../src/main.js');
  assert.match(html, /id="achievement-claim-all"/);
  assert.match(renderer, /claimAll\.disabled = claimable === 0/);
  assert.match(renderer, /t\('CLAIM ALL'\)/);
  assert.match(gameplay, /event\.target\.closest\('#achievement-claim-all'\)/);
  assert.match(gameplay, /state\.achievementStates\?\.\[item\.id\]\?\.status === 'claimable'/);
  assert.match(gameplay, /claimAchievementReward\(state, item\.id\)/);
  assert.match(gameplay, /canGrantGems\(state, totalGems\)/);
  assert.match(main, /achievements: ACHIEVEMENTS/);
});


test('generator cards keep a compact current-to-after-buy rate preview visible when unaffordable', async () => {
  const renderer = await read('../src/ui/shop-renderers.js');
  const economy = await read('../src/core/economy.js');
  const main = await read('../src/main.js');
  const styles = await read('../src/styles/05-home-gameplay.css');
  assert.match(economy, /export function getGeneratorPurchasePreview/);
  assert.match(economy, /previewUnaffordable = false/);
  assert.match(renderer, /getGeneratorPurchasePreview\?\.\(state, index, previewQuantity, \{ previewUnaffordable: true \}\)/);
  assert.match(renderer, /formatRate\(runningRate, true\).*→.*formatRate\(purchasePreview\.projectedRateScaled, true\)/);
  assert.match(renderer, /purchaseCount > 0 \? purchaseCount : 1/);
  assert.match(main, /getGeneratorPurchasePreview/);
  assert.match(styles, /\.generator-impact-preview/);
});


test('universal quick search is compact, keyboard-accessible and covers navigation, generators, characters and settings', async () => {
  const html = await read('../index.html');
  const main = await read('../src/main.js');
  const view = await read('../src/ui/react/qol-tools.js');
  const styles = await read('../src/styles/19-qol-tools.css');
  assert.match(html, /id="quick-search-open"/);
  assert.match(main, /Control\+K|event\.key\.toLowerCase\(\) === 'k'/);
  assert.match(main, /getQuickSearchItems/);
  assert.match(main, /GENERATORS\.map/);
  assert.match(main, /CHARACTERS\.filter\(item => ownedCharacterIds\.has\(item\.id\)\)\.map/);
  assert.match(view, /ArrowDown/);
  assert.match(view, /ArrowUp/);
  assert.match(view, /role: 'dialog'/);
  assert.match(styles, /\.tc-quick-search-backdrop/);
  assert.match(styles, /\.resource-wallet\{max-width:calc\(100% - 98px\)\}/);
  assert.match(main, /new Set\(Object\.keys\(state\?\.collection\?\.characters \|\| \{\}\)\)/);
});

test('returning players get one combined compact recap after three days, with offline details collapsed', async () => {
  const session = await read('../src/core/game-session.js');
  const main = await read('../src/main.js');
  const view = await read('../src/ui/react/qol-tools.js');
  const styles = await read('../src/styles/19-qol-tools.css');
  assert.match(session, /offline\.awayElapsed >= 3 \* 24 \* 60 \* 60/);
  assert.match(session, /__TC_PENDING_OFFLINE_RECAP__/);
  assert.match(main, /ReturningPlayerRecapView/);
  assert.match(view, /tc-return-recap-details/);
  assert.match(view, /summary\.earned/);
  assert.match(styles, /\.tc-return-recap-earnings/);
});

test('interface customization and purchase comparison remain lightweight and localized', async () => {
  const settings = await read('../src/interactions/settings.js');
  const defaults = await read('../src/data/defaults.js');
  const html = await read('../index.html');
  const renderer = await read('../src/ui/shop-renderers.js');
  const styles = await read('../src/styles/19-qol-tools.css');
  assert.match(settings, /applyInterfacePreferences/);
  assert.match(settings, /--tc-ui-scale/);
  assert.match(settings, /compactInterface/);
  assert.match(defaults, /uiScale: 1, compactInterface: false/);
  assert.match(html, /id="interface-scale"/);
  assert.match(html, /id="compact-interface"/);
  assert.match(renderer, /purchasePreview\.gainRateScaled/);
  assert.match(renderer, /purchasePreview\.percent/);
  assert.match(styles, /tc-compact-interface/);
});

test('new player QoL copy is present and translated in every shipped locale', async () => {
  const keys = [
    'QUICK ACCESS','Quick Search','Search anything...','Search results','Navigation','Generators','Characters',
    'No results found','Use ↑ ↓ to navigate · Enter to open · Esc to close','A LITTLE CATCH-UP','SESSION SUMMARY',
    'Welcome back!','You were away for {duration}.','Offline earnings','Offline progress is capped at 8 hours.',
    'Production details','No automated production was active.','Continue','INTERFACE','Interface scale',
    'Adjust the size of game controls and text.','Compact interface','Reduce spacing across screens without hiding features.',
    'day','days','hours','minutes','Close'
  ];
  const english = JSON.parse(await read('../src/locales/en.json'));
  const localeFiles = ['ar','bn','de','es','fil','fr','hi','id','it','ja','ko','ms','nl','pl','pt-BR','ru','th','tr','uk','vi','zh-CN','zh-TW'];
  for (const locale of localeFiles) {
    const dictionary = JSON.parse(await read('../src/locales/' + locale + '.json'));
    for (const key of keys) {
      assert.ok(dictionary[key]?.trim(), locale + ' is missing ' + key);
      assert.notEqual(dictionary[key], english[key], locale + ' falls back to English for ' + key);
    }
  }
});
