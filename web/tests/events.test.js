import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { addNotification } from '../src/core/notifications.js';
import { hasUnreadEventContent, markEventContentRead } from '../src/core/notifications.js';
import {
  getAutomaticSeason, getEventConfig, getEventView, saveEventConfig,
  recordEventPlaytime, claimBetaReward, getSeasonalProductionMultiplier, getVisibleEventContent, getNarrativeEventView, advanceNarrativeEvent, claimNarrativeEventReward, buyNarrativeEventItem
} from '../src/core/events.js';

function installStorage() {
  const values = new Map();
  globalThis.localStorage = {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
    clear: () => values.clear()
  };
  return values;
}

test('Reduce Motion removes seasonal particles and fireworks while keeping static seasonal decoration', () => {
  const seasonal = readFileSync(new URL('../src/ui/seasonal-experience.js', import.meta.url), 'utf8');
  const settings = readFileSync(new URL('../src/interactions/settings.js', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(seasonal, /const reducedMotion = !!getSettings\(\)\?\.reducedMotion/);
  assert.match(seasonal, /layer\.classList\.toggle\('hidden', theme === 'none' \|\| reducedMotion\)/);
  assert.match(seasonal, /if \(!reducedMotion\) \{[\s\S]*?for \(let i = 0; i < particleCount; i\+\+\)/);
  assert.match(seasonal, /if \(theme === 'winter'\)[\s\S]*?winter-snow-cap/);
  assert.match(seasonal, /seasonalSurfaceArt\[theme\]/);
  assert.match(settings, /applySeasonalExperience\?\.\(\)/);
  assert.match(main, /getSettings: \(\) => settings/);
});

test('season calendar selects the expected seasonal event', () => {
  assert.equal(getAutomaticSeason(new Date(2026, 0, 2)), 'newyear');
  assert.equal(getAutomaticSeason(new Date(2026, 1, 17)), 'lunarnewyear');
  assert.equal(getAutomaticSeason(new Date(2026, 1, 18)), 'lunarnewyear');
  assert.equal(getAutomaticSeason(new Date(2026, 1, 23)), 'lunarnewyear');
  assert.equal(getAutomaticSeason(new Date(2026, 1, 24)), 'winter');
  assert.equal(getAutomaticSeason(new Date(2026, 9, 20)), 'halloween');
  assert.equal(getAutomaticSeason(new Date(2026, 6, 10)), 'summer');
  assert.equal(getAutomaticSeason(new Date(2026, 3, 10)), 'spring');
  assert.equal(getAutomaticSeason(new Date(2026, 8, 10)), 'autumn');
});

test('events and effects are on by default and support manual seasonal overrides', () => {
  installStorage();
  assert.equal(getEventConfig().enabled, true);
  assert.equal(getEventConfig().effectsEnabled, true);
  assert.equal(getEventView({}).enabled, true);
  const config = saveEventConfig({ enabled: true, seasonalEvent: 'halloween' });
  assert.equal(config.enabled, true);
  assert.equal(getEventView({}).seasonal.id, 'halloween');
  saveEventConfig({ seasonalEvent: 'none' });
  assert.equal(getEventView({}).seasonal, null);
});

test('beta milestones are claimed once and the gameplay handler grants Gems directly', () => {
  installStorage();
  saveEventConfig({ enabled: true });
  const state = { gems: 3, lifetimeGemsEarned: 3, totalClicks: 100, lifetimePoints: 0, generatorCounts: [] };
  const before = getEventView(state);
  assert.equal(before.tasks.find(task => task.id === 'beta-taps').complete, true);
  assert.equal(before.tasks.find(task => task.id === 'beta-lifetime').complete, false);
  assert.equal(claimBetaReward(state, 'beta-lifetime').ok, false);
  const reward = claimBetaReward(state, 'beta-taps');
  assert.equal(reward.ok, true);
  assert.equal(reward.reward, 40);
  assert.equal(state.gems, 3, 'the event domain records the claim; the interaction grants the wallet currency');
  assert.equal(reward.taskTitle, 'Stress-test the tap core');
  assert.equal(claimBetaReward(state, 'beta-taps').ok, false);
  assert.equal(getEventView(state).claimedCount, 1);

  const gameplay = readFileSync(new URL('../src/interactions/gameplay.js', import.meta.url), 'utf8');
  assert.match(gameplay, /const grant=grantGems\(state,result\.reward\)/);
  assert.match(gameplay, /animateGemsToWallet\(result\.reward,sourceRect\)/);
  assert.match(gameplay, /awardSaveRankExp\(state,'eventReward',\{amount:3\}\)/);
  assert.doesNotMatch(gameplay, /dedupeKey:'beta-reward-mail:'\+taskId/);
  assert.doesNotMatch(gameplay, /rewards:\{gems:result\.reward,saveRankExp:3\}/);
});

test('Beta reward claiming does not create a mailbox reward attachment', () => {
  const gameplay = readFileSync(new URL('../src/interactions/gameplay.js', import.meta.url), 'utf8');
  const start = gameplay.indexOf("const betaClaim=event.target.closest('[data-claim-beta]')");
  const end = gameplay.indexOf("const savePresetButton", start);
  const handler = gameplay.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(handler, /grantGems\(state,result\.reward\)/);
  assert.match(handler, /animateGemsToWallet\(result\.reward,sourceRect\)/);
  assert.doesNotMatch(handler, /addNotification|rewards:/);
});

test('beta playtime only advances through recorded visible play seconds', () => {
  installStorage();
  saveEventConfig({ enabled: true });
  recordEventPlaytime(120);
  const task = getEventView({}).tasks.find(item => item.id === 'beta-play');
  assert.equal(task.progress, 120);
  assert.equal(task.percent, 40);
});

test('minor seasonal events grant ×2 and major annual days grant ×3 production', () => {
  installStorage();
  const enabled = { enabled: true, seasonalEvent: 'auto' };
  assert.equal(getSeasonalProductionMultiplier(enabled, new Date(2026, 9, 20)), 2, 'Halloween season uses the standard boost');
  assert.equal(getSeasonalProductionMultiplier(enabled, new Date(2026, 11, 24)), 2, 'regular winter days use the standard boost');
  assert.equal(getSeasonalProductionMultiplier(enabled, new Date(2026, 11, 25)), 3, 'Christmas Day is a major celebration');
  assert.equal(getSeasonalProductionMultiplier(enabled, new Date(2027, 0, 1)), 3, 'New Year Day is a major celebration');
  assert.equal(getSeasonalProductionMultiplier({ enabled: true, seasonalEvent: 'none' }, new Date(2026, 11, 25)), 3, 'major calendar days keep their boost even when the theme is hidden');
  assert.equal(getSeasonalProductionMultiplier({ enabled: false, seasonalEvent: 'auto' }, new Date(2026, 11, 25)), 1, 'the master event switch disables celebration boosts');
  assert.equal(getSeasonalProductionMultiplier({ enabled: true, seasonalEvent: 'none' }, new Date(2026, 6, 10)), 1);
});


test('legacy event settings migrate from default-off to default-on once', () => {
  const values = installStorage();
  values.set('techy-clicker-events-config-v1', JSON.stringify({ enabled: false, seasonalEvent: 'auto', effectsEnabled: true }));
  const config = getEventConfig();
  assert.equal(config.enabled, true);
  assert.equal(config.version, 2);
  assert.equal(JSON.parse(values.get('techy-clicker-events-config-v1')).version, 2);
  saveEventConfig({ enabled: false });
  assert.equal(getEventConfig().enabled, false);
});


test('opening Events marks the exact displayed content read and claimed rewards stay read', () => {
  installStorage();
  saveEventConfig({ enabled: true, seasonalEvent: 'winter' });
  const state = { totalClicks: 100, lifetimePoints: 0, generatorCounts: [], eventReadState: {} };
  const visible = getVisibleEventContent(state, new Date(2026, 11, 13));
  assert.equal(visible.some(item => item.id === 'seasonal-winter'), true);
  assert.equal(hasUnreadEventContent(state, visible), true);
  for (const item of visible) markEventContentRead(state, item.id, item.contentVersion);
  assert.equal(hasUnreadEventContent(state, getVisibleEventContent(state, new Date(2026, 11, 13))), false);
  assert.equal(claimBetaReward(state, 'beta-taps').ok, true);
  assert.equal(hasUnreadEventContent(state, getVisibleEventContent(state, new Date(2026, 11, 13))), false);
});


test('Events guides the player to the first unclaimed event reward', () => {
  const renderer = readFileSync(new URL('../src/ui/react/screen-views.js', import.meta.url), 'utf8');
  const navigation = readFileSync(new URL('../src/navigation/controller.js', import.meta.url), 'utf8');
  const styles = readFileSync(new URL('../src/styles/04-seasonal.css', import.meta.url), 'utf8');
  assert.match(renderer, /event-reward-ready/);
  assert.match(renderer, /event-attention-cue/);
  assert.match(renderer, /event-guided-target/);
  assert.match(navigation, /next === 'events'[\s\S]*?beta-task\.event-guided-target[\s\S]*?scrollIntoView/);
  assert.match(styles, /\.beta-task\.event-guided-target/);
});

test('seasonal events are archived when the active event ends or changes', async () => {
  installStorage();
  const { getCompletedEventArchive } = await import('../src/core/events.js');
  saveEventConfig({ enabled: true, seasonalEvent: 'winter' });
  getEventView({}, new Date(2026, 0, 20));
  assert.equal(getCompletedEventArchive().length, 0);
  saveEventConfig({ seasonalEvent: 'spring' });
  getEventView({}, new Date(2026, 2, 1));
  assert.equal(getCompletedEventArchive()[0].id, 'winter');
  saveEventConfig({ seasonalEvent: 'none' });
  getEventView({}, new Date(2026, 5, 1));
  assert.equal(getCompletedEventArchive()[0].id, 'spring');
});
test('Event Archive shortcut is fixed at the top-right below the topbar', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const nav = readFileSync(new URL('../src/navigation/controller.js', import.meta.url), 'utf8');
  const styles = readFileSync(new URL('../src/styles/04-seasonal.css', import.meta.url), 'utf8');
  const appStart = html.indexOf('<div id="app">');
  const launcherAt = html.indexOf('event-archive-launcher');
  const topbarAt = html.indexOf('<header class="topbar">');
  const eventsAt = html.indexOf('<section class="events-screen');
  assert.ok(appStart < launcherAt && launcherAt < topbarAt && topbarAt < eventsAt, 'launcher remains a screen-level overlay outside the Events content');
  assert.match(html, /event-archive-launcher hidden/);
  assert.match(html, /event-archive-screen/);
  assert.match(nav, /next === 'event-archive'/);
  assert.match(nav, /event-archive-launcher[\s\S]*?next !== 'events'/);
  assert.match(styles, /\.event-archive-launcher\{position:fixed;top:calc\(env\(safe-area-inset-top,0px\) \+ 72px\);right:max\(12px,env\(safe-area-inset-right,0px\)\);left:auto;/);
});

test('Event Calendar shortcut sits immediately left of Event Archive and opens a compact schedule panel', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const nav = readFileSync(new URL('../src/navigation/controller.js', import.meta.url), 'utf8');
  const shell = readFileSync(new URL('../src/interactions/shell.js', import.meta.url), 'utf8');
  const views = readFileSync(new URL('../src/ui/react/screen-views.js', import.meta.url), 'utf8');
  const styles = readFileSync(new URL('../src/styles/04-seasonal.css', import.meta.url), 'utf8');
  const calendarAt = html.indexOf('event-calendar-launcher');
  const archiveAt = html.indexOf('event-archive-launcher');
  assert.ok(calendarAt >= 0 && calendarAt < archiveAt, 'calendar launcher appears before the archive launcher');
  assert.match(html, /id="event-calendar-popover"[^>]*role="dialog"/);
  assert.match(html, /id="event-calendar-root"/);
  assert.match(shell, /calendarLauncher\?\.addEventListener\('click'/);
  assert.match(shell, /event\.key === 'Escape'/);
  assert.match(nav, /event-calendar-launcher[\s\S]*?next !== 'events'/);
  assert.match(views, /export function EventCalendarView/);
  assert.match(views, /event\.dates/);
  assert.match(styles, /\.event-calendar-launcher\{right:max\(62px/);
  assert.match(styles, /\.event-calendar-popover\{position:fixed/);
});

test('event archive preserves claimed, earned-unclaimed and missed reward history', async () => {
  installStorage();
  const { getCompletedEventArchive } = await import('../src/core/events.js');
  saveEventConfig({ enabled: true, seasonalEvent: 'winter' });
  const state = { totalClicks: 100, lifetimePoints: 0, generatorCounts: [] };
  recordEventPlaytime(300);
  getEventView(state, new Date(2026, 0, 20));
  assert.equal(claimBetaReward(state, 'beta-taps').ok, true);
  saveEventConfig({ seasonalEvent: 'spring' });
  getEventView(state, new Date(2026, 2, 1));
  const archived = getCompletedEventArchive().find(item => item.id === 'winter');
  assert.equal(archived.theme, 'winter');
  assert.equal(archived.rewards.find(item => item.id === 'beta-taps').status, 'claimed');
  assert.equal(archived.rewards.find(item => item.id === 'beta-play').status, 'earned');
  assert.equal(archived.rewards.find(item => item.id === 'beta-build').status, 'missed');
  assert.equal(archived.rewards.find(item => item.id === 'beta-play').progress, 300);
});

test('Event Archive renders badge, decoration and all reward outcome states', () => {
  const views = readFileSync(new URL('../src/ui/react/screen-views.js', import.meta.url), 'utf8');
  assert.match(views, /EVENT BADGE/);
  assert.match(views, /SEASONAL DECORATION SAVED/);
  assert.match(views, /REWARD HISTORY/);
  assert.match(views, /EARNED · NOT CLAIMED/);
  assert.ok(views.includes("reward.status === 'claimed'"));
  assert.ok(views.includes("reward.status === 'earned'"));
});


test('every seasonal event has a persistent two-chapter narrative storyline', async () => {
  installStorage();
  const { NARRATIVE_EVENT_STORIES } = await import('../src/data/event-stories.js');
  for (const id of ['winter','halloween','summer','newyear','spring','autumn','valentine','easter','anniversary','lunarnewyear','earthday','worldmusic','friendship']) {
    assert.equal(NARRATIVE_EVENT_STORIES[id].chapters.length, 2, id + ' has two chapters');
    assert.ok(NARRATIVE_EVENT_STORIES[id].character, id + ' has an NPC');
    assert.ok(NARRATIVE_EVENT_STORIES[id].currency, id + ' has event currency');
    assert.ok(NARRATIVE_EVENT_STORIES[id].chapters.every(chapter => chapter.dialogue.length >= 2 && chapter.quest.target > 0));
  }
});

test('winter story dialogue, quest progress and rewards persist independently', () => {
  installStorage();
  saveEventConfig({ enabled: true, seasonalEvent: 'winter' });
  const state = { totalClicks: 100, generatorCounts: [0], lifetimePoints: 0 };
  let story = getNarrativeEventView(state);
  assert.equal(story.title, 'Christmas Wonderland');
  assert.equal(story.character, 'Santa Claus');
  assert.equal(story.dialogueComplete, false);
  for (let i = 0; i < story.dialogueCount; i++) assert.equal(advanceNarrativeEvent('winter').ok, true);
  story = getNarrativeEventView(state);
  assert.equal(story.dialogueComplete, true);
  assert.equal(story.canClaim, false);
  state.generatorCounts[0] = 10;
  story = getNarrativeEventView(state);
  assert.equal(story.canClaim, true);
  const reward = claimNarrativeEventReward(state, 'winter');
  assert.equal(reward.ok, true);
  assert.equal(reward.reward, 20);
  assert.equal(reward.worldPointsReward, 2000);
  assert.equal(String(state.points), '2000', 'the active world receives its own point reward');
  assert.equal(String(state.lifetimePoints), '2000', 'shared lifetime earnings include the reward');
  assert.equal(reward.completed, false);
  story = getNarrativeEventView(state);
  assert.equal(story.chapterIndex, 1);
  assert.equal(story.currency, 20);
  assert.equal(story.dialogueIndex, 0);
  assert.equal(claimNarrativeEventReward(state, 'winter').ok, false);
});

test('narrative story completion is permanent and event currency survives seasonal changes', () => {
  installStorage();
  saveEventConfig({ enabled: true, seasonalEvent: 'winter' });
  const state = { totalClicks: 0, generatorCounts: [0], lifetimePoints: 0 };
  let story = getNarrativeEventView(state);
  for (let chapter = 0; chapter < 2; chapter++) {
    for (let i = 0; i < story.dialogueCount; i++) advanceNarrativeEvent('winter');
    if (story.quest.metric === 'generators') state.generatorCounts = [10];
    else if (story.quest.metric === 'lifetimePoints') state.lifetimePoints += story.quest.target;
    const result = claimNarrativeEventReward(state, 'winter');
    assert.equal(result.ok, true);
    story = getNarrativeEventView(state);
  }
  assert.equal(story.completed, true);
  assert.equal(story.currency, 55);
  saveEventConfig({ seasonalEvent: 'spring' });
  const spring = getNarrativeEventView(state);
  assert.equal(spring.eventId, 'spring');
  saveEventConfig({ seasonalEvent: 'winter' });
  story = getNarrativeEventView(state);
  assert.equal(story.completed, true);
  assert.equal(story.currency, 55);
});

test('Events view renders story dialogue, quest progression and chapter reward actions', () => {
  const views = readFileSync(new URL('../src/ui/react/screen-views.js', import.meta.url), 'utf8');
  const gameplay = readFileSync(new URL('../src/interactions/gameplay.js', import.meta.url), 'utf8');
  assert.match(views, /SEASONAL STORY/);
  assert.match(views, /data-event-story-continue/);
  assert.match(views, /data-event-story-claim/);
  assert.match(gameplay, /advanceNarrativeEvent/);
  assert.match(gameplay, /claimNarrativeEventReward/);
});


test('seasonal event shop spends event currency once and permanently saves keepsakes', () => {
  installStorage();
  saveEventConfig({ enabled: true, seasonalEvent: 'winter' });
  const state = { totalClicks: 0, generatorCounts: [0] };
  let story = getNarrativeEventView(state);
  for (let i = 0; i < story.dialogueCount; i++) advanceNarrativeEvent('winter');
  state.generatorCounts[0] = 10;
  assert.equal(claimNarrativeEventReward(state, 'winter').ok, true);
  const purchase = buyNarrativeEventItem('winter', 'winter-badge');
  assert.equal(purchase.ok, true);
  assert.equal(purchase.currency, 0);
  assert.equal(buyNarrativeEventItem('winter', 'winter-badge').ok, false);
  story = getNarrativeEventView(state);
  assert.equal(story.shop.find(item => item.id === 'winter-badge').owned, true);
  assert.equal(story.badgeUnlocked, false);
});

test('finishing a seasonal story unlocks its permanent event badge', () => {
  installStorage();
  saveEventConfig({ enabled: true, seasonalEvent: 'winter' });
  const state = { totalClicks: 0, generatorCounts: [0], lifetimePoints: 0 };
  let story = getNarrativeEventView(state);
  for (let chapter = 0; chapter < 2; chapter++) {
    for (let i = 0; i < story.dialogueCount; i++) advanceNarrativeEvent('winter');
    if (story.quest.metric === 'generators') state.generatorCounts = [10];
    else if (story.quest.metric === 'lifetimePoints') state.lifetimePoints += story.quest.target;
    claimNarrativeEventReward(state, 'winter');
    story = getNarrativeEventView(state);
  }
  assert.equal(story.completed, true);
  assert.equal(story.badgeUnlocked, true);
  assert.equal(story.badgeName, 'Winter Helper');
});

test('event story UI exposes the keepsake exchange and story badge', () => {
  const views = readFileSync(new URL('../src/ui/react/screen-views.js', import.meta.url), 'utf8');
  const gameplay = readFileSync(new URL('../src/interactions/gameplay.js', import.meta.url), 'utf8');
  assert.match(views, /EVENT EXCHANGE/);
  assert.match(views, /event-story-badge/);
  assert.match(views, /data-event-shop-buy/);
  assert.match(gameplay, /buyNarrativeEventItem/);
});


test('Events screen routes seasonal story and seasonal metadata through the translator', () => {
  const views = readFileSync(new URL('../src/ui/react/screen-views.js', import.meta.url), 'utf8');
  const start = views.indexOf('export function EventsView');
  const end = views.indexOf('export function EventArchiveView', start);
  const eventsView = views.slice(start, end);
  for (const expression of [
    'translate(model.story.title)', 'translate(model.story.character)', 'translate(model.story.role)',
    'translate(model.story.chapterTitle)', 'translate(model.story.dialogueLine)',
    'translate(model.story.quest.title)', 'translate(model.story.quest.description)',
    'translate(item.title)', 'translate(item.description)',
    'translate(seasonal.name)', 'translate(seasonal.dates)', 'translate(seasonal.subtitle)'
  ]) assert.ok(eventsView.includes(expression), 'Events screen must translate ' + expression);
  assert.ok(eventsView.includes('model.story.currencyIcon'), 'Story currency icon must remain a separate field');
  assert.ok(eventsView.includes('translate(model.story.currencyName)'), 'Story currency name must be translated');
  assert.doesNotMatch(eventsView, /\)Icon|\)Name/, 'Currency translation must not corrupt property access');
});


test('seasonal stories use varied progression objectives instead of click-only quests', async () => {
  installStorage();
  const { NARRATIVE_EVENT_STORIES } = await import('../src/data/event-stories.js');
  const expectedMetrics = {
    winter: ['generators', 'lifetimePoints'],
    halloween: ['prestige', 'coreUpgrades'],
    summer: ['generators', 'generators'],
    newyear: ['wishes', 'wishes'],
    spring: ['coreUpgrades', 'lifetimePoints'],
    autumn: ['generators', 'prestige'],
    valentine: ['generatorUpgrades', 'teamLevels'],
    easter: ['generators', 'lifetimePoints'],
    anniversary: ['totalClicks', 'coreUpgrades']
  };
  for (const [eventId, metrics] of Object.entries(expectedMetrics)) {
    assert.deepEqual(
      NARRATIVE_EVENT_STORIES[eventId].chapters.map(chapter => chapter.quest.metric || 'totalClicks'),
      metrics,
      eventId + ' should have event-specific progression objectives'
    );
  }

  saveEventConfig({ enabled: true, seasonalEvent: 'winter' });
  const state = { totalClicks: 0, generatorCounts: [0, 0], lifetimePoints: 0, generatorUpgradeLevels: [], prestige: 0 };
  let view = getNarrativeEventView(state);
  for (let i = 0; i < view.dialogueCount; i++) advanceNarrativeEvent('winter');
  state.generatorCounts[0] = 10;
  view = getNarrativeEventView(state);
  assert.equal(view.quest.progress, 10);
  assert.equal(view.canClaim, true);
  assert.equal(claimNarrativeEventReward(state, 'winter').ok, true);

  view = getNarrativeEventView(state);
  assert.equal(view.quest.metric, 'lifetimePoints');
  state.lifetimePoints = 12000; // includes the 2,000 World Points earned in chapter one
  view = getNarrativeEventView(state);
  assert.equal(view.quest.progress, 10000);
  assert.equal(view.canClaim, false, 'the next chapter still requires its own dialogue');
});


test('calendar automatically activates Valentine, Easter and the December 6 anniversary week', () => {
  assert.equal(getAutomaticSeason(new Date(2026, 1, 14)), 'valentine');
  assert.equal(getAutomaticSeason(new Date(2026, 3, 5)), 'easter');
  assert.equal(getAutomaticSeason(new Date(2026, 11, 6)), 'anniversary');
  assert.equal(getAutomaticSeason(new Date(2027, 11, 6)), 'anniversary');
});


test('new seasonal stories have unique characters, two distinct chapters and valid objective metrics', async () => {
  const { NARRATIVE_EVENT_STORIES } = await import('../src/data/event-stories.js');
  const expected = {
    valentine: ['Mira', 'generatorUpgrades', 'teamLevels'],
    easter: ['Pipkin', 'generators', 'lifetimePoints'],
    anniversary: ['Byte', 'totalClicks', 'coreUpgrades']
  };
  for (const [id, [character, firstMetric, secondMetric]] of Object.entries(expected)) {
    const story = NARRATIVE_EVENT_STORIES[id];
    assert.equal(story.character, character);
    assert.equal(story.chapters.length, 2);
    assert.notEqual(story.chapters[0].title, story.chapters[1].title);
    assert.deepEqual(story.chapters.map(chapter => chapter.quest.metric), [firstMetric, secondMetric]);
    assert.ok(story.chapters.every(chapter => chapter.dialogue.length >= 2));
  }
});

test('annual greeting calendar covers New Year, Valentine, Easter, Halloween, anniversary and Christmas', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  for (const id of ['newyear','valentine','easter','halloween','anniversary','christmas']) {
    assert.ok(main.includes("id: '" + id + "'"), 'annual greeting missing ' + id);
  }
  assert.match(main, /annualGreeting-' \+ event\.id \+ '-' \+ year/);
  assert.match(main, /settings\[key\] = 'shown'/);
  assert.match(main, /await saveSettings\(settings\)/);
  assert.match(main, /t\(event\.title\)/);
  assert.match(main, /t\(event\.message\)/);
  assert.match(main, /easterSunday\(year\)/);
});


test('Valentine Easter and anniversary quests can be completed through their own gameplay systems', async () => {
  installStorage();
  const cases = [
    { id: 'valentine', state: { totalClicks: 0, generatorUpgradeLevels: [0], team: { levels: {} } },
      progress: [state => { state.generatorUpgradeLevels[0] = 3; }, state => { state.team.levels = { nova: 2, echo: 3 }; }] },
    { id: 'easter', state: { totalClicks: 0, generatorCounts: [0], lifetimePoints: 0 },
      progress: [state => { state.generatorCounts[0] = 5; }, state => { state.lifetimePoints += 5000; }] },
    { id: 'anniversary', state: { totalClicks: 0, permanentClickLevel: 0 },
      progress: [state => { state.totalClicks = 100; }, state => { state.permanentClickLevel = 1; }] }
  ];
  for (const entry of cases) {
    saveEventConfig({ enabled: true, seasonalEvent: entry.id });
    const state = entry.state;
    for (let chapter = 0; chapter < 2; chapter++) {
      let view = getNarrativeEventView(state);
      for (let line = 0; line < view.dialogueCount; line++) assert.equal(advanceNarrativeEvent(entry.id).ok, true);
      entry.progress[chapter](state);
      view = getNarrativeEventView(state);
      assert.equal(view.canClaim, true, entry.id + ' chapter ' + chapter);
      const reward = claimNarrativeEventReward(state, entry.id);
      assert.equal(reward.ok, true, entry.id + ' chapter ' + chapter);
      assert.ok(reward.worldPointsReward > 0);
    }
    assert.equal(getNarrativeEventView(state).completed, true, entry.id + ' story completion');
  }
});


test('archived event cards use the full-width Events-page banner layout', () => {
  const views = readFileSync(new URL('../src/ui/react/screen-views.js', import.meta.url), 'utf8');
  const styles = readFileSync(new URL('../src/styles/04-seasonal.css', import.meta.url), 'utf8');
  const start = views.indexOf('export function EventArchiveView');
  const end = views.indexOf('export function NotificationCenterView', start);
  const archive = views.slice(start, end);
  assert.match(archive, /h\(EventBanner, \{ eventId: resolveEventBannerTheme\(item\.theme, item\.id, item\.name\)/);
  assert.match(archive, /event-archive-heading/);
  assert.match(archive, /event-archive-content/);
  assert.ok(archive.includes("h('div', { className: 'event-archive-heading' }"));
  assert.match(styles, /\.event-archive-entry\{display:block/);
  assert.match(styles, /\.event-archive-entry \.event-banner-art\{height:148px/);
  assert.match(styles, /\.event-archive-heading\{display:flex/);
});

test('every live and archived event card uses the shared native SVG banner renderer', () => {
  const views = readFileSync(new URL('../src/ui/react/screen-views.js', import.meta.url), 'utf8');
  const banner = readFileSync(new URL('../src/ui/react/event-banner.js', import.meta.url), 'utf8');
  const styles = readFileSync(new URL('../src/styles/04-seasonal.css', import.meta.url), 'utf8');
  assert.ok(views.includes("import { EventBanner, resolveEventBannerTheme } from './event-banner.js'"));
  assert.ok(views.includes("h(EventBanner, { eventId: 'beta'"));
  assert.ok(views.includes("h(EventBanner, { eventId: resolveEventBannerTheme(item.theme, item.id, item.name)"));
  assert.ok(views.includes("h(EventBanner, { eventId: seasonal.id"));
  assert.ok(!banner.includes("from 'pixi.js'"));
  assert.ok(banner.includes("viewBox: '0 0 720 190'"));
  assert.ok(banner.includes('event-banner-stars'));
  assert.ok(styles.includes('.event-banner-art{'));
  assert.ok(styles.includes('.event-banner-svg{'));
  assert.ok(styles.includes('@media(prefers-reduced-motion:reduce)') && styles.includes('event-banner-star'));
  assert.ok(!styles.includes('event-banner-canvas'));
});

test('Dev Menu can select every registered seasonal event for live preview', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const sync = readFileSync(new URL('../src/core/web-play-sync.js', import.meta.url), 'utf8');
  for (const id of ['winter','halloween','summer','newyear','spring','autumn','valentine','easter','anniversary']) {
    assert.match(html, new RegExp('option value="' + id + '"'));
  }
  assert.match(sync, /seasonSelect\.value=eventConfig\.seasonalEvent/);
});


test('expanded celebration calendar selects new fixed and lunar festival dates', () => {
  assert.equal(getAutomaticSeason(new Date(2026, 1, 17)), 'lunarnewyear');
  assert.equal(getAutomaticSeason(new Date(2026, 3, 22)), 'earthday');
  assert.equal(getAutomaticSeason(new Date(2026, 5, 21)), 'worldmusic');
  assert.equal(getAutomaticSeason(new Date(2026, 7, 30)), 'friendship');
});

test('new calendar events have complete narrative story packs', async () => {
  const { NARRATIVE_EVENT_STORIES } = await import('../src/data/event-stories.js');
  for (const id of ['lunarnewyear','earthday','worldmusic','friendship']) {
    assert.equal(NARRATIVE_EVENT_STORIES[id].chapters.length, 2, id);
    assert.equal(NARRATIVE_EVENT_STORIES[id].shop.length, 2, id);
    assert.ok(NARRATIVE_EVENT_STORIES[id].character);
  }
});

test('event banners render inline SVG without creating a PixiJS or WebGL renderer', () => {
  const renderer = readFileSync(new URL('../src/ui/react/event-banner.js', import.meta.url), 'utf8');
  assert.ok(!renderer.includes("from 'pixi.js'"));
  assert.ok(renderer.includes("h('svg'"));
  assert.ok(renderer.includes("viewBox: '0 0 720 190'"));
  assert.ok(renderer.includes('event-banner-stars'));
  for (const forbidden of ['Application','ticker','ResizeObserver','IntersectionObserver']) assert.ok(!renderer.includes(forbidden), forbidden);
});

test('event banners are resolution-independent SVG and do not own renderer lifecycles', () => {
  const banner = readFileSync(new URL('../src/ui/react/event-banner.js', import.meta.url), 'utf8');
  assert.ok(banner.includes("preserveAspectRatio: 'xMidYMid slice'"));
  assert.ok(banner.includes("className: 'event-banner-svg'"));
  for (const forbidden of ['Application','app.destroy','ResizeObserver','IntersectionObserver','ticker']) assert.ok(!banner.includes(forbidden), forbidden);
});

test('archived event banners resolve the saved theme before the record id', () => {
 const views=readFileSync(new URL('../src/ui/react/screen-views.js',import.meta.url),'utf8'),banner=readFileSync(new URL('../src/ui/react/event-banner.js',import.meta.url),'utf8');
 assert.match(views,/resolveEventBannerTheme\(item\.theme, item\.id, item\.name\)/);assert.match(banner,/export function resolveEventBannerTheme/);assert.match(banner,/ALIASES/);
});
test('event banner motion uses CSS and respects reduced-motion preferences', () => {
  const navigation = readFileSync(new URL('../src/navigation/controller.js', import.meta.url), 'utf8');
  const styles = readFileSync(new URL('../src/styles/04-seasonal.css', import.meta.url), 'utf8');
  assert.ok(!navigation.includes('event-banner-paused'));
  assert.ok(!navigation.includes('event-banner-canvas'));
  assert.ok(styles.includes('@media(prefers-reduced-motion:reduce)'));
  assert.ok(styles.includes('.event-banner-star'));
  assert.ok(!styles.includes('event-banner-canvas'));
  assert.ok(!styles.includes('event-banner-paused'));
});

test('every supported locale includes translated names and descriptions for new celebrations', async () => {
  const { readdirSync } = await import('node:fs');
  const localeDir = new URL('../src/locales/', import.meta.url);
  const files = readdirSync(localeDir).filter(file => file.endsWith('.json'));
  assert.equal(files.length, 23);
  for (const file of files) {
    const locale = JSON.parse(readFileSync(new URL(file, localeDir), 'utf8'));
    for (const key of ['Lunar New Year Festival','Earth Day Celebration','World Music Day','Friendship Festival','Watch Countdown',
      'Welcome a bright new year with lanterns, lucky colors and fresh beginnings.',
      'A little greener, a little brighter. Celebrate the world we share.',
      'A celebration of rhythm, creativity and music from everywhere.',
      'Celebrate the connections that make every adventure better.']) {
      assert.ok(locale[key], file + ' missing ' + key);
    }
  }
});


test('event banners use layered ornate CSS artwork for every seasonal theme and beta', () => {
  const banner = readFileSync(new URL('../src/ui/react/event-banner.js', import.meta.url), 'utf8');
  const styles = readFileSync(new URL('../src/styles/04-seasonal.css', import.meta.url), 'utf8');
  for (const id of ['winter','halloween','summer','newyear','spring','autumn','valentine','easter','anniversary','lunarnewyear','earthday','worldmusic','friendship','beta']) {
    assert.ok(banner.includes(id + ': ['), 'missing banner palette: ' + id);
    assert.ok(styles.includes('.event-banner-art--' + id + '{--banner-foil:'), 'missing ornamental foil: ' + id);
  }
  for (const layer of ['event-banner-crest','event-banner-corner','event-banner-ribbon','event-banner-seal']) {
    assert.ok(banner.includes(layer), 'missing art layer ' + layer);
    assert.ok(styles.includes('.' + layer), 'missing CSS for ' + layer);
  }
  assert.ok(banner.includes('COMMUNITY TEST PROGRAM'));
  assert.ok(styles.includes('linear-gradient(115deg,transparent 0 35%'));
  assert.ok(styles.includes('prefers-reduced-motion:reduce'));
});


test('Beta Testing Program summary displays the number of claimed rewards, not their Gem value', () => {
  const renderer = readFileSync(new URL('../src/ui/react/screen-views.js', import.meta.url), 'utf8');
  assert.match(renderer, /const claimedCount = tasks\.filter\(task => task\.claimed\)\.length/);
  assert.match(renderer, /const claimedGems = tasks\.filter\(task => task\.claimed\)\.reduce\(\(sum, task\) => sum \+ task\.reward, 0\)/);
  assert.match(renderer, /claimedCount\+' \/ '\+tasks\.length\+' rewards claimed/);
  assert.match(renderer, /betaRewardTotal \|\| 0\)-claimedGems/);
  assert.doesNotMatch(renderer, /claimed\+' \/ '\+tasks\.length\+' rewards claimed/);
});


test('New Year countdown shortcut and debug preview share the same Three.js celebration scene', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const navigation = readFileSync(new URL('../src/navigation/controller.js', import.meta.url), 'utf8');
  const developerTools = readFileSync(new URL('../src/core/developer-tools.js', import.meta.url), 'utf8');
  const shell = readFileSync(new URL('../src/interactions/shell.js', import.meta.url), 'utf8');
  const countdown = readFileSync(new URL('../src/ui/newyear-countdown.js', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(html, /id="newyear-countdown-launcher"/);
  assert.match(html, /id="dev-test-newyear-countdown"/);
  assert.ok(shell.includes("$('#dev-test-newyear-countdown')") && shell.includes("runDevCommand('testui newyear_countdown')"));
  assert.match(navigation, /localNow\.getMonth\(\) === 11 && localNow\.getDate\(\) >= 26/);
  assert.match(navigation, /localNow\.getMonth\(\) === 0 && localNow\.getDate\(\) <= 5/);
  assert.match(developerTools, /type==='newyear_countdown'[\s\S]*newyear-countdown-test/);
  assert.match(main, /createNewYearCountdown/);
  assert.match(countdown, /new THREE\.WebGLRenderer/);
  assert.match(countdown, /openTest:seconds=>open\(Number\.isFinite\(seconds\)\?seconds:10\)/);
  assert.match(countdown, /new Date\(now\.getFullYear\(\)\+1,0,1,0,0,0,0\)/);
  assert.match(countdown, /AudioContext/);
  assert.match(countdown, /celebrate\(\)/);
  assert.doesNotMatch(countdown, /\\btestMode\\s*=/, 'Countdown cleanup must not assign an undeclared testMode global');
});


test('New Year countdown fills the safe viewport and scales its celebration content on mobile', () => {
  const styles = readFileSync(new URL('../src/styles/09-cinematics-world.css', import.meta.url), 'utf8');
  const countdown = readFileSync(new URL('../src/ui/newyear-countdown.js', import.meta.url), 'utf8');
  assert.match(styles, /\.tc-newyear-overlay\{[^}]*height:100dvh/);
  assert.match(styles, /\.tc-newyear-overlay\{[^}]*z-index:2147483000!important/);
  assert.match(styles, /\.tc-newyear-overlay\{[^}]*width:100vw!important/);
  assert.match(styles, /\.tc-newyear-overlay\{[^}]*env\(safe-area-inset-top/);
  assert.match(styles, /\.tc-newyear-content\{[^}]*width:min\(96vw,1000px\)/);
  assert.match(styles, /\.tc-newyear-clock\{[^}]*font-size:clamp\(52px,16vw,148px\)/);
  assert.match(styles, /@media\(max-height:560px\)/);
  assert.match(countdown, /renderer\.setSize\(window\.innerWidth,window\.innerHeight\)/);
});
