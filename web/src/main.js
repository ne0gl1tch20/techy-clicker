import { Assets } from 'pixi.js';
import { BUILD_INFO } from './data/build-info.js';
import { GENERATOR_ART } from './data/generator-art.js';
import { createFormatters } from './ui/formatting.js';
import { createUISoundscape } from './ui/audio.js';
import { createUIAnimations } from './ui/animations.js';
import { createPageRenderers } from './ui/page-renderers.js';
import { createNotificationRenderer } from './ui/notification-renderer.js';
import { createDailyRewardRenderer } from './ui/daily-reward-renderer.js';
import { createEventRenderer } from './ui/event-renderer.js';
import { createNavigationController } from './navigation/controller.js';
import { bindGameplayInteractions } from './interactions/gameplay.js';
import { setupSettingsInteractions } from './interactions/settings.js';
import { setupNotificationPreferencesInteractions } from './interactions/notification-settings.js';
import { bindShellInteractions } from './interactions/shell.js';
import { startGameLoop } from './core/game-loop.js';
import { bindTapInteraction } from './interactions/tap.js';
import { createProfileInteractions } from './interactions/profile.js';
import { createShopRenderers } from './ui/shop-renderers.js';
import { renderPersonPortrait } from './ui/team-portraits.js';
import { createTeamRenderer } from './ui/team-renderer.js';
import { createAttentionIndicators } from './ui/attention-indicators.js';
import { createWishCinematic } from './ui/wish-cinematic.js';
import { createWorldRenderer } from './ui/world-renderer.js';
import { WORLDS, normalizeWorldState, setActiveWorld, getWorldProductionMultiplier } from './core/worlds.js';
import { createSeasonalExperience } from './ui/seasonal-experience.js';
import { createStageController } from './ui/stage-controller.js';
import { createSaveRankController } from './ui/save-rank-controller.js';
import { createNotificationSync } from './core/notification-sync.js';
import { createProductionBreakdownRenderer } from './ui/production-breakdown-renderer.js';
import { createResourceUpdateManager } from './core/resource-update-manager.js';
import { createDeveloperTools } from './core/developer-tools.js';

import { dailyDateKey } from './core/date-utils.js';
import { compareVersions } from './core/version-utils.js';

import { Capacitor, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
const BundleUpdater = registerPlugin('BundleUpdater');
import { GENERATORS, CORE_UPGRADES, GEM_SHOP_ITEMS, ACHIEVEMENTS } from './data/game-data.js';
import { DAILY_GEM_REWARDS, dailyGemReward } from './core/daily-rewards.js';
import { db, loadSave, saveGame, loadSettings, saveSettings } from './core/database.js';
import { listSaveSlots, exportSaveSlot, importSaveSlot, listSaveBackups } from './database/save-slots.js';
import { runFirstLaunchSetup, getLauncherProfile, getLauncherProfilePicture, updateLauncherProfile, emitLauncherLog, isLauncherDebugEnabled } from './core/launcher.js';
import { setupExtraManagers } from './core/extra-managers.js';
import { getEventConfig, saveEventConfig, getEventView, getVisibleEventContent, claimBetaReward, recordEventPlaytime, getSeasonalProductionMultiplier } from './core/events.js';
import { EMPLOYEES, normalizeTeamState, getTeamBonuses, getTeamRoster, getTeamCandidates, getTeamChillRoster, restEmployee, hireEmployee, expandTeam, upgradeEmployee, nextSlotCost } from './core/team.js';
import { getProductionBreakdown, click, tick, buyGenerator, buyTapUpgrade, buyCoreUpgrade, buyGemShopItem, gemShopCost, prestige, applyOfflineProgress, generatorCost, coreUpgradeCost, recalculateRate, claimAchievementReward, getAchievementProgress, evaluateAchievements } from './core/economy.js';
import { icon, mountIcons } from './ui/icons.js';
import { mountMinigames, createMinigameDevSuite, ARCADE_GAME_IDS } from './core/minigames.js';
import { addNotification, getNotifications, hasUnreadEventContent, markEventContentRead, markNotificationRead, dismissNotification, snoozeNotification, normalizeNotificationPreferences, claimNotificationRewards, claimAllNotificationRewards, markClaimedEventNotificationsRead } from './core/notifications.js';
import { supportsAndroidNotifications, getAndroidNotificationPermission, enableAndroidNotifications, disableAndroidNotifications, syncAndroidNotifications, addAndroidNotificationActionListener } from './core/android-notifications.js';
import { parseMarkdown } from './core/markdown.js';
import { awardSaveRankExp, saveRankThreshold, getPrestigeSaveRankExp } from './core/progression.js';
import { CHARACTERS, WISH_COST, WISH_TEN_COST, WISH_RATES, FIVE_STAR_PITY, FOUR_STAR_PITY, performWishes, claimStarterCharacter, setActiveCharacter, upgradeCharacter, normalizeCollection } from './core/wishes.js';
import { getLanguage, getLanguages, initI18n, setLanguage, t, setLocalizedText } from './core/i18n.js';
import { createAnimationLab } from './core/animation-lab.js';
import { createUiTestLab } from './core/ui-test-lab.js';
import { createDevFileExplorer, createDevFileSystem } from './core/dev-file-explorer.js';

import CHANGELOG from './content/CHANGELOG.md?raw';
import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/jetbrains-mono';
import './styles.css';

const $ = selector => document.querySelector(selector);
let webRegistration = null;

const devLogs = [];
let saveQueue = Promise.resolve();
let state, settings, pixi, processorTexture, coreVisual, tapPulse = 0, toastTimer;
const { format, formatRate } = createFormatters({ getSettings: () => settings, getLanguage });
const seasonalExperience = createSeasonalExperience({ document, $, getState: () => state, getEventConfig, getEventView });
const stageController = createStageController({ $, window, getSettings: () => settings, getPixi: () => pixi, setPixi: value => { pixi = value; }, getProcessorTexture: () => processorTexture, getTapPulse: () => tapPulse, setTapPulse: value => { tapPulse = value; }, getCoreVisual: () => coreVisual, setCoreVisual: value => { coreVisual = value; } });
const worldRenderer = createWorldRenderer({
  $, document, getState: () => state, translate: t, worlds: WORLDS,
  normalizeWorldState, getWorldProductionMultiplier
});
const applyWorldTheme = () => worldRenderer.applyWorldTheme();
const renderWorlds = () => worldRenderer.renderWorlds();
const pageRenderers = createPageRenderers({ $, getState: () => state, format, formatRate, t, achievements: ACHIEVEMENTS, getAchievementProgress, normalizeCollection, characters: CHARACTERS, fiveStarPity: FIVE_STAR_PITY, fourStarPity: FOUR_STAR_PITY });
const notificationRenderer = createNotificationRenderer({ $, getState: () => state, format, t, getNotifications, getFilter: () => activeMailFilter, setFilter: value => { activeMailFilter = value; } });
const dailyRewardRenderer = createDailyRewardRenderer({ $, getDailyInfo: dailyInfo, format, dailyRewards: DAILY_GEM_REWARDS });
const saveRankController = createSaveRankController({
  $, document, getState: () => state, getSettings: () => settings, format, translate: t, persist
});
function renderSaveRank() { return saveRankController.renderSaveRank(); }
const notificationSync = createNotificationSync({
  getState: () => state, getSettings: () => settings, getEventView,
  normalizeNotificationPreferences, markClaimedEventNotificationsRead, addNotification,
  persist, supportsAndroidNotifications, syncAndroidNotifications,
  getAndroidNotificationPermission, saveSettings, disableAndroidNotifications,
  getNotifications, $, toast: message => toast(message)
});
const productionBreakdownRenderer = createProductionBreakdownRenderer({
  $, getState: () => state, getProductionBreakdown, formatRate
});
const eventRenderer = createEventRenderer({ $, getState: () => state, getEventView, setLocalizedText, getVisibleEventContent: () => getVisibleEventContent(state), markEventContentRead, persist, renderAttentionIndicators: () => renderAttentionIndicators() });
let currentPage = 'home';
let minigameDevLaunch = null;
let backNavigationReady = false;

const { animateTPCount, isTPCounterAnimating, animateChangedText, animatePurchase, animateGemsToWallet, showTapFeedback } = createUIAnimations({ $, format, getSettings: () => settings });
const toast = message => {
  const node = $('#toast'); node.textContent = message; node.classList.add('visible');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => node.classList.remove('visible'), 2100);
};
const resourceUpdateManager = createResourceUpdateManager({
  $, window, document, navigator, location, Capacitor, BundleUpdater, App,
  compareVersions, BUILD_INFO, toast: message => toast(message), setLocalizedText,
  isLauncherDebugEnabled, emitLauncherLog
});
const {
  showResourceDownloadProgressDialog, checkBundleUpdate, setupResourceDebugLogs,
  setStartupStatus, hideStartupCover, showStartupFailure, withStartupTimeout,
  updateResourceProgress, showResourceUpdateDialog, closeResourceUpdateDialog,
  setupNativeUpdates, refreshAboutVersions, checkApkUpdate, refreshWebCacheStatus
} = resourceUpdateManager;
const profileInteractions = createProfileInteractions({
  $, document, FileReader: window.FileReader, alert: message => window.alert(message),
  getLauncherProfile, getLauncherProfilePicture, updateLauncherProfile, toast
});
const navigationController = createNavigationController({
  $, Capacitor, App, history, location, window, document, requestAnimationFrame,
  getCurrentPage: () => currentPage, setCurrentPage: value => { currentPage = value; },
  getBackNavigationReady: () => backNavigationReady, setBackNavigationReady: value => { backNavigationReady = value; },
  getMinigameDevLaunch: () => minigameDevLaunch, setMinigameDevLaunch: value => { minigameDevLaunch = value; },
  getSettings: () => settings, getState: () => state, getPixi: () => pixi,
  mountMinigames, renderEventsPage, renderNotificationCenter, renderAchievements,
  renderSaveRank, renderWorlds, renderWishes, renderChangelog,
  // renderTeam is declared below; defer its lookup until a navigation event invokes it.
  renderTeam: (...args) => renderTeam(...args),
  renderDeveloperLogs, renderSaveEditor, drawStage, persist, awardSaveRankExp,
  render, animateGemsToWallet, toast
});
async function persist() {
  const snapshot = structuredClone(state);
  $('#save-status').textContent = 'SAVING';
  saveQueue = saveQueue.catch(() => {}).then(() => saveGame(snapshot));
  try {
    await saveQueue;
    $('#save-status').textContent = 'SAVED';
  } catch {
    $('#save-status').textContent = 'SAVE ERROR';
    toast('Could not save locally');
  }
}
const shopRenderers = createShopRenderers({
  $, getState: () => state, format, formatRate, generatorCost, gemShopCost, coreUpgradeCost,
  icon, generators: GENERATORS, generatorArt: GENERATOR_ART, gemShopItems: GEM_SHOP_ITEMS,
  coreUpgrades: CORE_UPGRADES, baseUrl: import.meta.env.BASE_URL
});
function renderGenerators(target, limit = Infinity) { return shopRenderers.renderGenerators(target, limit); }
function renderGemShop() { return shopRenderers.renderGemShop(); }
function renderCoreUpgrades() { return shopRenderers.renderCoreUpgrades(); }
const teamRenderer = createTeamRenderer({
  $, getState: () => state, normalizeTeamState, getTeamBonuses, getTeamRoster,
  getTeamChillRoster, getTeamCandidates, renderPersonPortrait, format, nextSlotCost
});
const renderTeam = () => teamRenderer.renderTeam();

const attentionIndicators = createAttentionIndicators({ $, getState: () => state, getEventView, hasUnreadEventContent, getNotifications });
const renderAttentionIndicators = () => attentionIndicators.renderAttentionIndicators();
function syncContextualNotifications() { return notificationSync.syncContextualNotifications(); }
function syncAndroidNotificationDelivery() { return notificationSync.syncAndroidNotificationDelivery(); }
let activeMailFilter = 'all';
function renderNotificationCenter() { return notificationRenderer.renderNotificationCenter(); }

function renderAchievements() { return pageRenderers.renderAchievements(); }
const wishCinematic = createWishCinematic({
  document, window, getSettings: () => settings, translate: t,
  playSound: (...args) => playWishSound(...args)
});
const closeWishReveal = () => wishCinematic.closeWishReveal();
const showWishSummary = () => wishCinematic.showWishSummary();
const revealNextWish = () => wishCinematic.revealNextWish();
const startWishReveal = (results, count) => wishCinematic.startWishReveal(results);
function renderWishes() { return pageRenderers.renderWishes(); }

function teleportToWorld(worldId) {
  const result = setActiveWorld(state, worldId);
  if (!result.ok) return result;
  applyWorldTheme();
  renderWorlds();
  void persist();
  return result;
}
function renderStatsDashboard() { return pageRenderers.renderStatsDashboard(); }
function renderProductionBreakdown() { return productionBreakdownRenderer.renderProductionBreakdown(); }
function render() {
  renderLive();
  renderSaveRank();
  renderGenerators($('#home-generators'),3);
  renderGenerators($('#shop-generators'));
  renderGemShop();
  $('#tap-upgrade').innerHTML = '<div><span class="kicker">TAP POWER · LEVEL '+state.upgradeLevel+'</span><h3>Double tap strength</h3><p>Increase your manual production.</p></div><button class="buy-button" id="buy-tap" '+(state.points<state.upgradeCost?'disabled':'')+'><b>'+format(state.upgradeCost)+'</b><small>UPGRADE</small></button>';
  $('#prestige-card').innerHTML = '<div><span class="kicker">PERMANENT PROGRESSION</span><h3>Prestige · '+state.prestige+'</h3><p>Requirement '+format(state.points)+' / '+format(state.prestigeCost)+' TP · Gain +'+format(getPrestigeSaveRankExp(state))+' Save Rank EXP and +1 Core.</p></div><button class="buy-button" id="prestige" '+(state.points<state.prestigeCost?'disabled':'')+'><b>'+format(state.prestigeCost)+'</b><small>PRESTIGE</small></button>';
  renderCoreUpgrades();
  renderTeam();
  renderSaveRank();
  renderStatsDashboard();
  renderProductionBreakdown();
  const info=dailyInfo();
  $('#daily-card').innerHTML = '<div><span class="kicker">DAILY GEM DROP</span><h3>Day '+info.day+' reward</h3><p>'+(info.claimed?'Come back tomorrow for your next reward.':'Claim '+format(info.reward)+' Gems. Miss a full day and your streak restarts.')+'</p></div><button class="buy-button" id="daily-claim" '+(info.claimed?'disabled':'')+'><b>'+(info.claimed?'CLAIMED':'CLAIM')+'</b><small>DAILY</small></button>';
  renderAchievements();
  syncContextualNotifications();
  renderAttentionIndicators();
}
function renderLive() {
  if (!isTPCounterAnimating()) $('#points').textContent = format(state.points);
  animateChangedText($('#rate'), formatRate(state.perSecond));
  animateChangedText($('#gems'), format(state.gems||0));
  animateChangedText($('#gem-shop-balance'), format(state.gems||0));
  animateChangedText($('#per-tap'), '+'+format(state.perClick*state.prestigeMultiplier*(1+(state.permanentClickLevel||0)*.25)*(1+(state.gemUpgrades?.tap||0)*.1)*getTeamBonuses(state).tapMultiplier));
  animateChangedText($('#lifetime'), format(state.lifetimePoints));
  animateChangedText($('#taps'), format(state.totalClicks));
  renderSaveRank();
  document.querySelectorAll('[data-buy]').forEach(button => { const i=Number(button.dataset.buy); button.disabled=state.points<generatorCost(i,state.generatorCounts[i]||0,state); });
  document.querySelectorAll('[data-gem-buy]').forEach(button=>{const item=GEM_SHOP_ITEMS.find(x=>x.id===button.dataset.gemBuy);const level=Number(state.gemUpgrades?.[item?.effect])||0;button.disabled=!item||level>=item.maxLevel||(state.gems||0)<gemShopCost(item,level);});
  const tap=$('#buy-tap'); if(tap) tap.disabled=state.points<state.upgradeCost;
  const prestigeButton=$('#prestige'); if(prestigeButton) prestigeButton.disabled=state.points<state.prestigeCost;
  document.querySelectorAll('[data-core]').forEach(button => {
    const item=CORE_UPGRADES.find(x=>x.id===button.dataset.core);
    const key=item.effect==='tap'?'permanentClickLevel':item.effect==='income'?'permanentIncomeLevel':'permanentDiscountLevel';
    button.disabled=(state[key]||0)>=item.maxLevel||state.cores<coreUpgradeCost(item,state[key]||0);
  });
  const daily=$('#daily-claim'); if(daily) daily.disabled=!!state.lastDailyClaim&&Date.now()-state.lastDailyClaim<86400000;
}

function renderChangelog() {
  const target = $('#changelog-content');
  if (!target || target.dataset.rendered === 'true') return;
  target.innerHTML = parseMarkdown(CHANGELOG);
  target.dataset.rendered = 'true';
}
function setPage(next, options = {}) { return navigationController.setPage(next, options); }
function setupAndroidBackNavigation() { return navigationController.setupAndroidBackNavigation(); }

function installDeveloperLogging() {
  const push = (level, message) => {
    const entry = { time: new Date().toLocaleTimeString(), level, message: String(message).slice(0, 600) };
    devLogs.push(entry);
    if (devLogs.length > 150) devLogs.shift();
    if (!$('#developer-screen')?.classList.contains('hidden')) renderDeveloperLogs();
  };
  for (const level of ['warn', 'error']) {
    const original = console[level].bind(console);
    console[level] = (...args) => { push(level, args.map(value => value instanceof Error ? value.stack || value.message : typeof value === 'string' ? value : (() => { try { return JSON.stringify(value); } catch { return String(value); } })()).join(' ')); original(...args); };
  }
  window.addEventListener('error', event => push('error', event.message + (event.filename ? ' · ' + event.filename.split('/').pop() + ':' + event.lineno : '')));
  window.addEventListener('unhandledrejection', event => push('error', 'Unhandled promise: ' + (event.reason?.stack || event.reason?.message || String(event.reason))));
  push('info', 'Developer diagnostics started');
}

const developerTools = createDeveloperTools({
  $, document, getState: () => state, setState: value => { state = value; },
  getSettings: () => settings, format, awardSaveRankExp, saveRankThreshold,
  render, persist, toast, addNotification, renderNotificationCenter,
  renderAttentionIndicators, createAnimationLab, performWishes, startWishReveal,
  createMinigameDevSuite, setMinigameDevLaunch: value => { minigameDevLaunch = value; },
  setPage, createUiTestLab, ARCADE_GAME_IDS, animateGemsToWallet, renderDailyPopup,
  GENERATORS, recalculateRate
});
const runDevCommand = raw => developerTools.runDevCommand(raw);
const renderSaveEditor = () => developerTools.renderSaveEditor();
const applySaveEditor = () => developerTools.applySaveEditor();

function dailyInfo() {
  const today=dailyDateKey(), last=state.lastDailyDay||(state.lastDailyClaim?dailyDateKey(state.lastDailyClaim):'');
  const date=k=>{const [y,mo,d]=k.split('-').map(Number);return Date.UTC(y,mo-1,d);};
  const gap=last?Math.round((date(today)-date(last))/86400000):Infinity;
  const streak=!last||gap>1?0:Number(state.dailyStreak)||0;
  const day=Math.min(7,streak+1);
  return {today,last,gap,day,reward:dailyGemReward(day),claimed:last===today};
}
function renderDailyPopup(force = false) { return dailyRewardRenderer.renderDailyPopup(force); }
async function claimDailyReward() {
  const info=dailyInfo(); if(info.claimed)return;
  const nextStreak=info.gap>1?1:Math.min(7,(Number(state.dailyStreak)||0)+1);
  const reward=dailyGemReward(nextStreak);
  // Daily Gems are granted directly. The mailbox is reserved for separate
  // letters and milestone rewards, so claiming this never creates duplicate mail.
  state.gems=(Number(state.gems)||0)+reward;
  state.dailyStreak=nextStreak;
  state.lastDailyClaim=Date.now(); state.lastDailyDay=info.today;
  render(); renderDailyPopup();
  await persist();
  animateGemsToWallet(reward
textCons.textContent='Not applied · '+(error.message||String(error)); }
}

function openDevFileExplorer() {
  const fileSystem = createDevFileSystem({
    db, loadSettings, saveSettings, listSaveSlots, exportSaveSlot, importSaveSlot, listSaveBackups,
    getLauncherProfile, updateLauncherProfile, getLauncherProfilePicture,
    getLogs: () => devLogs,
    onSaveChanged: async () => {
      state = await loadSave();
      render();
      renderLive();
    },
    onSettingsChanged: async () => {
      settings = await loadSettings();
      setLanguage(settings.language || 'auto');
      document.documentElement.classList.toggle('amoled-mode', !!settings.amoled);
      document.documentElement.classList.toggle('reduced-motion', !!settings.reducedMotion);
      renderLive();
    }
  });
  const explorer = createDevFileExplorer({ document, fileSystem });
  document.body.append(explorer);
}

function renderDeveloperLogs() {
  const target = $('#dev-log-list');
  if (!target) return;
  const count = $('#dev-log-count');
  if (count) count.textContent = devLogs.length ? '· ' + devLogs.length : '· 0';
  target.innerHTML = devLogs.length ? devLogs.slice().reverse().map(entry =>
    '<div class="dev-log-entry ' + entry.level + '"><span>' + entry.time + ' · ' + entry.level.toUpperCase() + '</span><code></code></div>'
  ).join('') : '<p class="dev-empty">No runtime warnings or errors captured.</p>';
  const rows = target.querySelectorAll('.dev-log-entry code');
  devLogs.slice().reverse().forEach((entry, index) => { if (rows[index]) rows[index].textContent = entry.message; });
}
function setDeveloperValue(id, value) {
  const node = $('#'+id);
  if (node) node.textContent = String(value ?? 'Unavailable');
}

async function setupWebPlaySync() {
  // Native Android builds keep developer tools available across OTA bundles,
  // even when the shared web bundle was stamped with the production 'web' channel.
  let nativeDebug=false;
  if(Capacitor.isNativePlatform()&&Capacitor.isPluginAvailable('BundleUpdater')){try{nativeDebug=(await BundleUpdater.getAppInfo()).channel==='debug';}catch{}}
  const debug=nativeDebug||(!Capacitor.isNativePlatform()&&(BUILD_INFO.channel==='debug'||import.meta.env.DEV));
  $('#developer-menu')?.classList.toggle('hidden', !debug);
  $('#ota-test-card')?.classList.toggle('hidden', !debug);
  $('#open-developer')?.classList.toggle('hidden', !debug);
  if (debug) {
    const eventConfig=getEventConfig();
    const eventToggle=$('#events-enabled'), seasonSelect=$('#seasonal-event-select'), effectsToggle=$('#seasonal-effects-enabled');
    if(eventToggle)eventToggle.checked=eventConfig.enabled;
    if(seasonSelect)seasonSelect.value=eventConfig.seasonalEvent;
    if(effectsToggle)effectsToggle.checked=eventConfig.effectsEnabled;
    setDeveloperValue('dev-app-version', BUILD_INFO.app);
    setDeveloperValue('dev-build-channel', BUILD_INFO.channel);
    let stampedBuildMeta = null;
    try {
      const metadataUrl = new URL(`${import.meta.env.BASE_URL}build-meta.json`, document.baseURI);
      const metadataResponse = await fetch(metadataUrl, { cache: 'no-store', headers: { Accept: 'application/json' } });
      if (metadataResponse.ok) stampedBuildMeta = await metadataResponse.json();
    } catch (error) {
      console.warn('Stamped build metadata could not be loaded in the developer menu.', error);
    }
    setDeveloperValue('dev-build-id', BUILD_INFO.id);
    setDeveloperValue('dev-build-number', stampedBuildMeta?.buildNumber ?? 'Unavailable');
    const displayedCommit = stampedBuildMeta?.commit || BUILD_INFO.commit;
    setDeveloperValue('dev-commit', displayedCommit === 'local' ? 'local' : String(displayedCommit).slice(0, 12));
    setDeveloperValue('dev-build-date', BUILD_INFO.date);
    setDeveloperValue('dev-pixi-version', BUILD_INFO.pixi);
    setDeveloperValue('dev-capacitor-version', BUILD_INFO.capacitor);
    setDeveloperValue('dev-db-version', BUILD_INFO.database);
    await refreshWebCacheStatus();
    renderDeveloperLogs();
    $('#ota-test-manifest')?.addEventListener('click', async () => {
      const output = $('#ota-test-status');
      output.textContent = 'Requesting manifest…';
      try {
        const response = await fetch('https://ne0gl1tch20.github.io/techy-clicker/updates/manifest.json', {
          cache: 'no-store',
          headers: { Accept: 'application/json' }
        });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const manifest = await response.json();
        output.textContent = 'HTTP 200 · v' + (manifest.version || 'unknown') + ' · ' + (manifest.enabled === true ? 'enabled' : 'disabled');
        toast('Manifest connection successful');
      } catch (error) {
        output.textContent = 'FAILED · ' + (error.message || String(error));
        console.warn('OTA manifest test failed.', error);
      }
    });
    $('#ota-test-install')?.addEventListener('click', async event => {
      const button = event.currentTarget;
      const output = $('#ota-test-status');
      if (button.disabled) return;
      const originalLabel = button.textContent;
      button.disabled = true;
      button.classList.add('is-checking');
      button.setAttribute('aria-busy', 'true');
      button.textContent = 'CHECKING…';
      try {
        await checkBundleUpdate(true, message => { output.textContent = message; });
        await refreshWebCacheStatus();
      } finally {
        button.disabled = false;
        button.classList.remove('is-checking');
        button.removeAttribute('aria-busy');
        button.textContent = originalLabel;
      }
    });
  }
  if (Capacitor.isNativePlatform() || import.meta.env.DEV || !('serviceWorker' in navigator)) {
    await refreshWebCacheStatus();
    return;
  }
  try {
    let hadController = Boolean(navigator.serviceWorker.controller);
    webRegistration = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL });
    await webRegistration.update();
    await refreshWebCacheStatus();
    navigator.serviceWorker.addEventListener('controllerchange', async () => {
      if (hadController) { await persist(); location.reload(); }
      else hadController = true;
    });
    const checkForPublishedBuild = () => { if (navigator.onLine) webRegistration?.update().catch(error => console.warn('Update check failed.', error)); };
    window.addEventListener('focus', checkForPublishedBuild);
    window.addEventListener('online', checkForPublishedBuild);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForPublishedBuild(); });
    setInterval(checkForPublishedBuild, 5 * 60 * 1000);
    webRegistration.addEventListener('updatefound', () => {
      const worker = webRegistration.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) toast('Game update ready. Refreshing…');
      });
    });
  } catch (error) {
    console.warn('Web Play update service unavailable.', error);
    await refreshWebCacheStatus();
  }
}

function applySeasonalExperience() { return seasonalExperience.applySeasonalExperience(); }
function renderEventsPage() { return eventRenderer.renderEventsPage(); }

function renderProfileEditor() { return profileInteractions.renderProfileEditor(); }
function setupProfileEditor() { return profileInteractions.setupProfileEditor(); }
async function deleteDownloadedResources() {
  const button = $('#delete-game-resources');
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('BundleUpdater')) {
    toast('Resource cleanup is available in the Android app.');
    return;
  }
  const confirmed = window.confirm(
    'Delete downloaded game resources?\n\nOnly installed game files will be removed. Your save slots, player profile and settings will stay safe. Techy Clicker will close, and the game will download its resources again the next time you open it.'
  );
  if (!confirmed) return;
  if (button) { button.disabled = true; button.textContent = 'DELETING…'; }
  try {
    await BundleUpdater.clearResources();
  } catch (error) {
    console.error('Could not delete downloaded game resources.', error);
    toast('Could not delete game resources. Your save data was not changed.');
    if (button) { button.disabled = false; button.textContent = 'DELETE RESOURCES'; }
  }
}

function setupSettings() {
  setupSettingsInteractions({
    $, document, settings, getLanguages, t, setLanguage, saveSettings,
    setupProfileEditor, deleteDownloadedResources,
    setTapPulse: value => { tapPulse = value; },
    getCoreVisual: () => coreVisual, getPixi: () => pixi,
    renderLive, drawStage, playSoundTest
  });
}

async function setupStage() { return stageController.setupStage(); }
function drawStage() { return stageController.drawStage(); }

const { playUISound, playSoundTest, playWishSound, setupUISoundscape, playTapSfx } = createUISoundscape();
async function doTap() {
  playTapSfx();
  const previousPoints = Number(state.points) || 0;
  const before=new Set(state.achievements||[]), earned=click(state);
  const unlocked=(state.achievements||[]).filter(id=>!before.has(id));
  render();persist();
  animateTPCount(state.points, previousPoints);
  showTapFeedback(earned);
  tapPulse=settings.reducedMotion?0:1;
  const button=$('#tap-button');button.classList.remove('pressed');void button.offsetWidth;button.classList.add('pressed');
  if(settings.haptics){try{const {Haptics}=await import('@capacitor/haptics');await Haptics.impact({style:'LIGHT'});}catch{}}
  if(unlocked.length) toast(unlocked.map(id=>ACHIEVEMENTS.find(a=>a.id===id)?.name).join(' · '));
}
async function boot() {
  window.__TC_STARTUP_GUARD__?.mark('Initializing first-launch profile setup');
  // First-launch HTML must become interactive before any optional WebView storage work.
  const firstLaunchConfirmed = await runFirstLaunchSetup();
  // Keep the HTML startup cover visible while the actual game state and UI load.
  // On first launch, the profile wizard sits above this cover and remains usable.
  setStartupStatus('Loading your player profile…');

  setupResourceDebugLogs();
  installDeveloperLogging();
  applySeasonalExperience();
  mountIcons();
  settings = await loadSettings();
  setupNotificationPreferencesInteractions({
    $, settings, normalizeNotificationPreferences, supportsAndroidNotifications,
    window, enableAndroidNotifications, disableAndroidNotifications,
    saveSettings, syncAndroidNotificationDelivery, App,
    getAndroidNotificationPermission, toast
  });
  initI18n(settings.language || 'auto');
  state = await loadSave();
  // The starter trio is part of the first playable save, not a separate shop card.
  let starterPackGranted = false;
  if (!normalizeCollection(state.collection).starterPackClaimed) {
    starterPackGranted = claimStarterCharacter(state, 'nova').ok;
  }
  applyWorldTheme();
  state.version = 5;
  syncContextualNotifications();
  renderAttentionIndicators();


  try {
    const assetUrl = new URL(`${import.meta.env.BASE_URL}resources/processor-core.svg`, document.baseURI).href;
    processorTexture = await Assets.load(assetUrl);
  } catch (error) {
    console.warn('Bundled processor art unavailable; using vector fallback.', error);
  }

  state.generatorCounts = Array.from({ length: GENERATORS.length }, (_, i) => Math.max(0, Number(state.generatorCounts?.[i]) || 0));
  normalizeTeamState(state);
  state.achievements = Array.isArray(state.achievements) ? state.achievements : [];
  state.permanentDiscountLevel = Number(state.permanentDiscountLevel) || 0;
  state.gems = Math.max(0, Math.floor(Number(state.gems) || 0));
  state.gemUpgrades = { tap: 0, income: 0, discount: 0, ...(state.gemUpgrades || {}) };
  for (const key of ['tap', 'income', 'discount']) state.gemUpgrades[key] = Math.max(0, Math.min(5, Math.floor(Number(state.gemUpgrades[key]) || 0)));
  state.permanentClickLevel = Number(state.permanentClickLevel) || 0;
  state.permanentIncomeLevel = Number(state.permanentIncomeLevel) || 0;
  recalculateRate(state);
  if (starterPackGranted) await persist();
  const offline = applyOfflineProgress(state);
  if (offline.earned > 0) toast(t('Welcome back · +{amount} offline TP', { amount: format(offline.earned) }));

  // Render and bind the core game before revealing it. Optional storage, audio,
  // update and Web Play services must never prevent navigation or the developer menu.
  setStartupStatus('Preparing your game screen…');
  render();
  setupUISoundscape();
  bindGameplayInteractions({
  document, window, $, getState: () => state, getMailFilter: () => activeMailFilter,
  setMailFilter: value => { activeMailFilter = value; }, getActiveWishReveal: wishCinematic.getActiveWishReveal,
  claimNotificationRewards, claimAllNotificationRewards, awardSaveRankExp, render,
  renderNotificationCenter, renderAttentionIndicators, persist, animateGemsToWallet,
  toast, getNotifications, markNotificationRead, syncAndroidNotificationDelivery,
  revealNextWish, showWishSummary, closeWishReveal, dismissNotification,
  snoozeNotification, setPage, claimStarterCharacter, setActiveCharacter,
  recalculateRate, t, WISH_TEN_COST, WISH_COST, format, performWishes,
  evaluateAchievements, renderWishes, startWishReveal, upgradeCharacter,
  claimAchievementReward, claimBetaReward, addNotification, renderEventsPage,
  teamRenderer, renderTeam, restEmployee, hireEmployee, upgradeEmployee,
  animatePurchase, expandTeam, buyGemShopItem, buyGenerator, buyCoreUpgrade,
  buyTapUpgrade, getPrestigeSaveRankExp, prestige, claimDailyReward, teleportToWorld
});
  setupSettings();
  // Allow the browser to paint the completed home screen before fading the cover.
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  hideStartupCover();
  setupAndroidBackNavigation();
  addAndroidNotificationActionListener(async extra => {
    const page = ['home','shop','team','more','events','minigames','achievements'].includes(extra.actionPage) ? extra.actionPage : 'notifications';
    const notice = state.notifications?.find(item => item.id === extra.notificationId);
    if (notice) markNotificationRead(state, notice.id);
    await persist();
    setPage(page);
    renderNotificationCenter();
    renderAttentionIndicators();
  });

  const suppressFirstDailyPopup = firstLaunchConfirmed || localStorage.getItem('techy-clicker-suppress-daily-popup-once') === 'true';
  if (suppressFirstDailyPopup) {
    localStorage.removeItem('techy-clicker-suppress-daily-popup-once');
    const dailyModal = $('#daily-reward-modal');
    dailyModal?.classList.add('hidden');
    dailyModal?.setAttribute('aria-hidden', 'true');
  } else {
    renderDailyPopup();
  }
  bindShellInteractions({
    $, document, window, setPage, refreshAboutVersions, renderProfileEditor,
    saveEventConfig, applySeasonalExperience, renderEventsPage, checkApkUpdate,
    closeResourceUpdateDialog, checkBundleUpdate, renderSaveEditor, applySaveEditor,
    runDevCommand, devLogs, renderDeveloperLogs, claimDailyReward,
    openDevFileExplorer
  });

  bindTapInteraction({ $, doTap });

  startGameLoop({
    state, tick, getSeasonalProductionMultiplier, document, window, $,
    getEventConfig, recordEventPlaytime, renderEventsPage, render, persist,
    renderLive, drawStage
  });

  // Each subsystem is isolated: a failed Pixi init, database helper, audio plugin,
  // updater or Web Play cache must not cancel the other systems or core controls.
  setupStage().catch(error => {
    console.error('Pixi stage initialization failed; game controls remain available.', error);
    emitLauncherLog('ERROR', 'Graphics initialization failed: ' + (error.message || String(error)));
  });
  setupWebPlaySync().catch(error => {
    console.warn('Web Play sync initialization failed.', error);
    emitLauncherLog('WARN', 'Web Play sync unavailable: ' + (error.message || String(error)));
  });
  setupExtraManagers({ persist, setPage }).catch(error => {
    console.error('Optional save-slot and music services failed to initialize.', error);
    emitLauncherLog('ERROR', 'Save-slot/music services failed: ' + (error.message || String(error)));
  });
  (async () => {
    if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('BundleUpdater')) {
      try { await BundleUpdater.markReady(); }
      catch (error) { console.warn('Could not confirm the current web bundle is ready.', error); }
    }
    await setupNativeUpdates(firstLaunchConfirmed);
  })().catch(error => {
    console.warn('Native update service initialization failed.', error);
    emitLauncherLog('WARN', 'Native update service unavailable: ' + (error.message || String(error)));
  });
}
boot().catch(showStartupFailure);
