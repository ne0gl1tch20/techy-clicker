import { NARRATIVE_EVENT_STORIES } from '../data/event-stories.js';
import { currencyStateValue, toCurrencyBigInt } from './bigint-currency.js';

const STORY_KEY = 'techy-clicker-narrative-events-v1';
const CONFIG_KEY = 'techy-clicker-events-config-v1';
const META_KEY = 'techy-clicker-events-meta-v1';
const ARCHIVE_KEY = 'techy-clicker-event-archive-v1';

export const SEASONAL_EVENTS = {
  winter: { id: 'winter', name: 'Winter Festival', subtitle: 'Frost, falling snow and a little seasonal sparkle.', dates: 'December to February', icon: '❄️', theme: 'winter' },
  halloween: { id: 'halloween', name: 'Halloween Haunt', subtitle: 'A spooky atmosphere with bats and eerie lights.', dates: 'October', icon: '🎃', theme: 'halloween' },
  summer: { id: 'summer', name: 'Summer Splash', subtitle: 'Sunny colors, warm skies and bright particles.', dates: 'June to August', icon: '☀️', theme: 'summer' },
  newyear: { id: 'newyear', name: 'Happy New Year', subtitle: 'A fresh year with a sky full of celebratory sparks.', dates: 'December 26 to January 5', icon: '🎆', theme: 'newyear' },
  spring: { id: 'spring', name: 'Spring Bloom', subtitle: 'Soft blossoms and fresh seasonal colors.', dates: 'March to May', icon: '🌸', theme: 'spring' },
  autumn: { id: 'autumn', name: 'Autumn Harvest', subtitle: 'Warm amber tones and drifting leaves.', dates: 'September', icon: '🍂', theme: 'autumn' },
  valentine: { id: 'valentine', name: "Valentine's Day", subtitle: 'A little extra warmth, kindness and color.', dates: 'February 10 to 16', icon: '💗', theme: 'valentine' },
  easter: { id: 'easter', name: 'Easter Celebration', subtitle: 'Fresh spring colors and a cheerful seasonal hunt.', dates: 'Easter weekend', icon: '🐣', theme: 'easter' },
  anniversary: { id: 'anniversary', name: 'Techy Clicker Anniversary', subtitle: 'A yearly celebration of the game and its players.', dates: 'December 6 to 12', icon: '🎂', theme: 'anniversary' },
  lunarnewyear: { id: 'lunarnewyear', name: 'Lunar New Year Festival', subtitle: 'Welcome a bright new year with lanterns, lucky colors and fresh beginnings.', dates: 'Lunar New Year', icon: '🏮', theme: 'lunarnewyear' },
  earthday: { id: 'earthday', name: 'Earth Day Celebration', subtitle: 'A little greener, a little brighter. Celebrate the world we share.', dates: 'April 22', icon: '🌍', theme: 'earthday' },
  worldmusic: { id: 'worldmusic', name: 'World Music Day', subtitle: 'A celebration of rhythm, creativity and music from everywhere.', dates: 'June 21', icon: '🎵', theme: 'worldmusic' },
  friendship: { id: 'friendship', name: 'Friendship Festival', subtitle: 'Celebrate the connections that make every adventure better.', dates: 'August 30', icon: '🤝', theme: 'friendship' }
};

const BETA_TASKS = [
  { id: 'beta-play', title: 'Stay and explore', description: 'Play for 5 minutes while the game is open.', target: 300, reward: 25, metric: 'playSeconds' },
  { id: 'beta-taps', title: 'Stress-test the tap core', description: 'Tap the core 100 times.', target: 100, reward: 40, metric: 'totalClicks' },
  { id: 'beta-build', title: 'Build a tiny tech empire', description: 'Own 10 generators in total.', target: 10, reward: 60, metric: 'generators' },
  { id: 'beta-lifetime', title: 'Push the production limits', description: 'Reach 25,000 lifetime Tech Points.', target: 25000, reward: 100, metric: 'lifetimePoints' }
];

function readJson(key, fallback) {
  try { return { ...fallback, ...(JSON.parse(localStorage.getItem(key) || 'null') || {}) }; }
  catch { return { ...fallback }; }
}

export function getEventConfig() {
  let raw = null;
  try { raw = JSON.parse(localStorage.getItem(CONFIG_KEY) || 'null'); } catch {}
  const stored = readJson(CONFIG_KEY, { version: 2, enabled: true, seasonalEvent: 'auto', effectsEnabled: true });
  // Version 1 used an off-by-default flag. Migrate existing installs once so
  // the new event experience is enabled by default without overriding later choices.
  if (raw && Number(raw.version || 1) < 2) {
    stored.version = 2;
    stored.enabled = true;
    try { localStorage.setItem(CONFIG_KEY, JSON.stringify(stored)); } catch {}
  }
  return {
    version: 2,
    enabled: typeof stored.enabled === 'boolean' ? stored.enabled : true,
    seasonalEvent: stored.seasonalEvent || 'auto',
    effectsEnabled: typeof stored.effectsEnabled === 'boolean' ? stored.effectsEnabled : true
  };
}

export function saveEventConfig(changes) {
  const current = getEventConfig();
  const next = {
    version: 2,
    enabled: typeof changes.enabled === 'boolean' ? changes.enabled : current.enabled,
    seasonalEvent: (Object.hasOwn(SEASONAL_EVENTS, changes.seasonalEvent) || changes.seasonalEvent === 'none' || changes.seasonalEvent === 'auto') ? changes.seasonalEvent : current.seasonalEvent,
    effectsEnabled: typeof changes.effectsEnabled === 'boolean' ? changes.effectsEnabled : current.effectsEnabled
  };
  localStorage.setItem(CONFIG_KEY, JSON.stringify(next));
  return next;
}

function getEasterSunday(year) {
  // Gregorian computus, used to keep Easter visuals aligned with the calendar.
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

export function getAutomaticSeason(now = new Date()) {
  const month = now.getMonth() + 1;
  const day = now.getDate();
  if (month === 12 && day >= 6 && day <= 12) return 'anniversary';
  if (month === 4 && day === 22) return 'earthday';
  if (month === 6 && day === 21) return 'worldmusic';
  if (month === 8 && day === 30) return 'friendship';
  const lunarNewYear = {2026:[2,17],2027:[2,6],2028:[1,26],2029:[2,13],2030:[2,3],2031:[1,23],2032:[2,11],2033:[1,31],2034:[2,19],2035:[2,8],2036:[1,28]}[now.getFullYear()];
  if (lunarNewYear && month === lunarNewYear[0] && day >= lunarNewYear[1] && day <= lunarNewYear[1] + 6) return 'lunarnewyear';
  if (month === 2 && day >= 10 && day <= 16) return 'valentine';
  const easter = getEasterSunday(now.getFullYear());
  const easterStart = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() - 2);
  const easterEnd = new Date(easter.getFullYear(), easter.getMonth(), easter.getDate() + 1);
  if (now >= easterStart && now <= easterEnd) return 'easter';
  if ((month === 12 && day >= 26) || (month === 1 && day <= 5)) return 'newyear';
  if (month === 10) return 'halloween';
  if (month === 6 || month === 7 || month === 8) return 'summer';
  if (month === 12 || month === 1 || month === 2) return 'winter';
  if (month >= 3 && month <= 5) return 'spring';
  return 'autumn';
}

export function getSeasonalEvent(config = getEventConfig(), now = new Date()) {
  if (!config.enabled || config.seasonalEvent === 'none') return null;
  const id = config.seasonalEvent === 'auto' ? getAutomaticSeason(now) : config.seasonalEvent;
  return Object.hasOwn(SEASONAL_EVENTS, id) ? SEASONAL_EVENTS[id] : null;
}

export function getSeasonalProductionMultiplier(config = getEventConfig(), now = new Date()) {
  if (!config?.enabled) return 1;
  const month = now.getMonth() + 1;
  const day = now.getDate();
  // Christmas Day and New Year's Day are the two major annual celebrations.
  if ((month === 12 && day === 25) || (month === 1 && day === 1)) return 3;
  // Every active seasonal event/day gets the standard celebration boost.
  return getSeasonalEvent(config, now) ? 2 : 1;
}

function readArchive() {
  try { const data = JSON.parse(localStorage.getItem(ARCHIVE_KEY) || 'null'); return Array.isArray(data?.completed) ? data : { completed: [], lastActiveId: null }; }
  catch { return { completed: [], lastActiveId: null }; }
}
function writeArchive(data) { try { localStorage.setItem(ARCHIVE_KEY, JSON.stringify(data)); } catch {} }
function syncArchive(seasonal, now, state = {}) {
  const data = readArchive(), nextId = seasonal?.id || null;
  const eventMeta = readMeta();
  const claimedIds = Array.isArray(eventMeta.claimed) ? eventMeta.claimed : [];
  const metrics = {
    playSeconds: Math.max(0, Number(eventMeta.playSeconds) || 0),
    totalClicks: Math.max(0, Number(state?.totalClicks) || 0),
    generators: (state?.generatorCounts || []).reduce((sum, value) => sum + Math.max(0, Number(value) || 0), 0),
    lifetimePoints: Math.max(0, Number(state?.lifetimePoints) || 0)
  };
  const changed = data.lastActiveId !== nextId;
  if (data.lastActiveId && changed) {
    const previous = SEASONAL_EVENTS[data.lastActiveId];
    if (previous) data.completed.push({
      id: previous.id, name: previous.name, subtitle: previous.subtitle, dates: previous.dates,
      icon: previous.icon, theme: previous.theme, completedAt: now.toISOString(),
      rewards: BETA_TASKS.map(task => {
        const progress = Math.min(task.target, metrics[task.metric] || 0);
        const claimed = claimedIds.includes(task.id);
        return { id: task.id, title: task.title, reward: task.reward, progress, target: task.target, status: claimed ? 'claimed' : progress >= task.target ? 'earned' : 'missed' };
      })
    });
    data.completed = data.completed.slice(-60);
  }
  if (changed) { data.lastActiveId = nextId; writeArchive(data); }
  return data.completed.slice().sort((a, b) => String(b.completedAt).localeCompare(String(a.completedAt)));
}
export function getCompletedEventArchive() {
  return readArchive().completed.slice().sort((a,b) => String(b.completedAt).localeCompare(String(a.completedAt)));
}
function readMeta() {
  return readJson(META_KEY, { playSeconds: 0, claimed: [] });
}

function writeMeta(meta) {
  localStorage.setItem(META_KEY, JSON.stringify(meta));
}

export function recordEventPlaytime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return;
  const meta = readMeta();
  meta.playSeconds = Math.min(100000000, Math.max(0, Number(meta.playSeconds) || 0) + seconds);
  writeMeta(meta);
}

export function getEventView(state, now = new Date()) {
  const config = getEventConfig();
  const seasonal = getSeasonalEvent(config, now);
  const meta = readMeta();
  const completedEvents = syncArchive(seasonal, now, state);
  const generators = (state?.generatorCounts || []).reduce((sum, count) => sum + Math.max(0, Number(count) || 0), 0);
  const metrics = {
    playSeconds: meta.playSeconds,
    totalClicks: Math.max(0, Number(state?.totalClicks) || 0),
    generators,
    lifetimePoints: Math.max(0, Number(state?.lifetimePoints) || 0)
  };
  const tasks = BETA_TASKS.map(task => {
    const progress = Math.min(task.target, metrics[task.metric]);
    const claimed = meta.claimed.includes(task.id);
    return { ...task, progress, claimed, complete: progress >= task.target, percent: Math.min(100, Math.floor(progress / task.target * 100)) };
  });
  return { enabled: config.enabled, effectsEnabled: config.effectsEnabled, seasonal, completedEvents, tasks, betaRewardTotal: tasks.reduce((sum, task) => sum + task.reward, 0), claimedCount: tasks.filter(task => task.claimed).length };
}

// The same versioned content list drives both the Events screen read action and its attention badge.
export function getVisibleEventContent(state, now = new Date()) {
  const view = getEventView(state, now);
  if (!view.enabled) return [];
  const items = [];
  if (view.seasonal) items.push({
    id: 'seasonal-' + view.seasonal.id,
    contentVersion: [view.seasonal.name, view.seasonal.subtitle, view.seasonal.dates].join('|')
  });
  items.push({ id: 'beta-program', contentVersion: 'beta-program-v1' });
  return items;
}

export function claimBetaReward(state, taskId) {
  const view = getEventView(state);
  if (!view.enabled) return { ok: false, message: 'Events are currently disabled.' };
  const task = view.tasks.find(item => item.id === taskId);
  if (!task) return { ok: false, message: 'That beta task does not exist.' };
  if (task.claimed) return { ok: false, message: 'This reward has already been claimed.' };
  if (!task.complete) return { ok: false, message: 'Complete the task before claiming its reward.' };
  const meta = readMeta();
  if (meta.claimed.includes(taskId)) return { ok: false, message: 'This reward has already been claimed.' };
  meta.claimed.push(taskId);
  writeMeta(meta);
  return { ok: true, reward: task.reward, taskTitle: task.title, message: 'Beta reward claimed: +' + task.reward + ' Gems.' };
}

export function resetBetaProgress() {
  writeMeta({ playSeconds: 0, claimed: [] });
}


// Narrative event progress is stored separately from the main save and beta milestones.
function readNarrativeStore() {
  try {
    const value = JSON.parse(localStorage.getItem(STORY_KEY) || 'null');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch { return {}; }
}
function writeNarrativeStore(value) {
  try { localStorage.setItem(STORY_KEY, JSON.stringify(value)); } catch {}
}
function getNarrativeMetrics(state = {}) {
  const sum = values => (Array.isArray(values) ? values : []).reduce((total, value) => total + Math.max(0, Number(value) || 0), 0);
  const teamLevels = Object.values(state.team?.levels || {}).reduce((total, value) => total + Math.max(0, Number(value) || 0), 0);
  return {
    totalClicks: Math.max(0, Number(state.totalClicks) || 0),
    generators: sum(state.generatorCounts),
    generatorUpgrades: sum(state.generatorUpgradeLevels),
    prestige: Math.max(0, Number(state.prestige) || 0),
    lifetimePoints: Math.max(0, Number(state.lifetimePoints) || 0),
    coreUpgrades: ['permanentClickLevel','permanentIncomeLevel','permanentDiscountLevel'].reduce((total, key) => total + Math.max(0, Number(state[key]) || 0), 0),
    wishes: Math.max(0, Number(state.collection?.wish?.totalWishes) || 0),
    teamLevels
  };
}

function narrativeQuestProgress(state, progress, quest) {
  const metrics = getNarrativeMetrics(state);
  const metric = quest.metric || 'totalClicks';
  const current = metrics[metric] ?? 0;
  const baseline = Number(progress.baselineMetrics?.[metric] ?? (metric === 'totalClicks' ? progress.baselineClicks : current)) || 0;
  return Math.min(quest.target, Math.max(0, current - baseline));
}

function ensureNarrativeProgress(eventId, state = {}) {
  const store = readNarrativeStore();
  if (!store[eventId]) {
    const meta = readMeta();
    store[eventId] = {
      chapterIndex: 0, dialogueIndex: 0, currency: 0, completed: false,
      baselineClicks: Math.max(0, Number(state?.totalClicks) || 0),
      baselineMetrics: getNarrativeMetrics(state),
      baselinePlaySeconds: Math.max(0, Number(meta.playSeconds) || 0),
      claimedChapters: []
    };
    writeNarrativeStore(store);
  } else if (!store[eventId].baselineMetrics) {
    // Migrate existing story progress without granting free progress for metrics
    // that were not tracked by the original click-only quest format.
    store[eventId].baselineMetrics = getNarrativeMetrics(state);
    writeNarrativeStore(store);
  }
  return { store, progress: store[eventId] };
}

export function getNarrativeEventView(state = {}, now = new Date()) {
  const config = getEventConfig();
  const seasonal = getSeasonalEvent(config, now);
  if (!config.enabled || !seasonal) return null;
  const story = NARRATIVE_EVENT_STORIES[seasonal.id];
  if (!story) return null;
  const { progress } = ensureNarrativeProgress(seasonal.id, state);
  const chapter = story.chapters[Math.min(progress.chapterIndex, story.chapters.length - 1)];
  if (!chapter) return null;
  const dialogueDone = progress.dialogueIndex >= chapter.dialogue.length;
  const questProgress = narrativeQuestProgress(state, progress, chapter.quest);
  return {
    eventId: seasonal.id, title: story.title, character: story.character, role: story.role,
    currencyName: story.currency, currencyIcon: story.currencyIcon,
    chapterIndex: progress.chapterIndex, chapterCount: story.chapters.length,
    chapterTitle: chapter.title, dialogueLine: dialogueDone ? null : chapter.dialogue[progress.dialogueIndex],
    dialogueIndex: progress.dialogueIndex, dialogueCount: chapter.dialogue.length,
    dialogueComplete: dialogueDone, quest: { ...chapter.quest, progress: questProgress,
      percent: Math.min(100, Math.floor(questProgress / chapter.quest.target * 100)) },
    currency: Math.max(0, Number(progress.currency) || 0),
    badgeName: story.badge, badgeUnlocked: Boolean(progress.badgeUnlocked),
    shop: (story.shop || []).map(item => ({ ...item, owned: (progress.ownedItems || []).includes(item.id), canAfford: (Number(progress.currency) || 0) >= item.cost })),
    completed: Boolean(progress.completed),
    canClaim: dialogueDone && questProgress >= chapter.quest.target && !progress.completed
  };
}

export function advanceNarrativeEvent(eventId, now = new Date()) {
  const story = NARRATIVE_EVENT_STORIES[eventId];
  if (!story) return { ok: false, message: 'That story is not available.' };
  const { store, progress } = ensureNarrativeProgress(eventId);
  if (progress.completed) return { ok: false, message: 'This story is already complete.' };
  const chapter = story.chapters[progress.chapterIndex];
  if (!chapter || progress.dialogueIndex >= chapter.dialogue.length) return { ok: false, message: 'Finish the current quest before continuing.' };
  progress.dialogueIndex += 1;
  store[eventId] = progress;
  writeNarrativeStore(store);
  return { ok: true, dialogueComplete: progress.dialogueIndex >= chapter.dialogue.length };
}

export function claimNarrativeEventReward(state, eventId, now = new Date()) {
  const story = NARRATIVE_EVENT_STORIES[eventId];
  if (!story) return { ok: false, message: 'That story is not available.' };
  const { store, progress } = ensureNarrativeProgress(eventId, state);
  if (progress.completed) return { ok: false, message: 'This story is already complete.' };
  const chapter = story.chapters[progress.chapterIndex];
  if (!chapter || progress.dialogueIndex < chapter.dialogue.length) return { ok: false, message: 'Finish the conversation first.' };
  const questProgress = narrativeQuestProgress(state, progress, chapter.quest);
  if (questProgress < chapter.quest.target) return { ok: false, message: 'Complete the event quest first.' };
  const reward = chapter.quest.reward;
  // Seasonal chapter rewards also contribute to the active world's own points.
  // The points balance is world-scoped; lifetimePoints remains the shared total.
  const worldPointsReward = Math.max(100, reward * 100);
  state.points = currencyStateValue(toCurrencyBigInt(state.points) + BigInt(worldPointsReward));
  state.lifetimePoints = currencyStateValue(toCurrencyBigInt(state.lifetimePoints) + BigInt(worldPointsReward));
  progress.currency = Math.max(0, Number(progress.currency) || 0) + reward;
  progress.claimedChapters = Array.isArray(progress.claimedChapters) ? progress.claimedChapters : [];
  progress.claimedChapters.push(progress.chapterIndex);
  progress.chapterIndex += 1;
  progress.dialogueIndex = 0;
  progress.baselineClicks = Math.max(0, Number(state?.totalClicks) || 0);
  progress.baselineMetrics = getNarrativeMetrics(state);
  const completed = progress.chapterIndex >= story.chapters.length;
  if (completed) { progress.completed = true; progress.badgeUnlocked = true; }
  store[eventId] = progress;
  writeNarrativeStore(store);
  return { ok: true, reward, worldPointsReward, currencyName: story.currency, currencyIcon: story.currencyIcon,
    chapterTitle: chapter.title, completed, currency: progress.currency };
}


export function buyNarrativeEventItem(eventId, itemId) {
  const story = NARRATIVE_EVENT_STORIES[eventId];
  if (!story) return { ok: false, message: 'That event shop is not available.' };
  const item = (story.shop || []).find(entry => entry.id === itemId);
  if (!item) return { ok: false, message: 'That event item does not exist.' };
  const { store, progress } = ensureNarrativeProgress(eventId);
  progress.ownedItems = Array.isArray(progress.ownedItems) ? progress.ownedItems : [];
  if (progress.ownedItems.includes(itemId)) return { ok: false, message: 'You already own this event item.' };
  if ((Number(progress.currency) || 0) < item.cost) return { ok: false, message: 'You need more event currency for this item.' };
  progress.currency -= item.cost;
  progress.ownedItems.push(itemId);
  store[eventId] = progress;
  writeNarrativeStore(store);
  return { ok: true, item, currency: progress.currency };
}
