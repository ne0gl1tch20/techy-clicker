import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { ChangelogView } from './ui/react/changelog-view.js';
import { SourceLicensesView } from './ui/react/source-licenses-view.js';
import { StatsDashboardView } from './ui/react/stats-dashboard-view.js';
import { MoreMenuView } from './ui/react/more-menu-view.js';
import { ChromeInstallPromoView } from './ui/react/chrome-install-promo.js';
import { PetsView, PetsCollectionView } from './ui/react/pets-view.js';
import { QuickSearchView, ReturningPlayerRecapView } from './ui/react/qol-tools.js';
import { AboutVersionsView, AboutAppUpdateView, SettingsCategoryMenuView, DeveloperLogsView, DevUITestLabView, ReactMarkupFragment, ResourceUpdateDialogView, HomeQuickBarView, WishCardGoalsView, AchievementsView, ObjectivesView, GeneratorEncyclopediaView, SaveRankRoadmapView, SaveRankDetailView, SaveRankProgressView, WorldMapNodesView, EventsView, EventArchiveView, EventCalendarView, NotificationCenterView, ProfileEditorView, SaveSlotsView, MusicTrackListView, MusicControlsView } from './ui/react/screen-views.js';
import { NimmyHelpBarView } from './ui/react/nimmy-help-bar.js';
import { Assets } from 'pixi.js';
import { BUILD_INFO } from './data/build-info.js';
import { GENERATOR_ART } from './data/generator-art.js';
import { createFormatters } from './ui/formatting.js';
import { createUISoundscape } from './ui/audio.js';
import { createUIAnimations } from './ui/animations.js';
import { createPageRenderers } from './ui/page-renderers.js';
import { createNotificationRenderer } from './ui/notification-renderer.js';
import { createEventRenderer } from './ui/event-renderer.js';
import { createNavigationController } from './navigation/controller.js';
import { bindGameplayInteractions } from './interactions/gameplay.js';
import { setupSettingsInteractions } from './interactions/settings.js';
import { setupNotificationPreferencesInteractions } from './interactions/notification-settings.js';
import { bindShellInteractions } from './interactions/shell.js';
import { startGameLoop } from './core/game-loop.js';
import { createPerformanceManager } from './core/performance-manager.js';
import { bindTapInteraction } from './interactions/tap.js';
import { createProfileInteractions } from './interactions/profile.js';
import { createShopRenderers } from './ui/shop-renderers.js';
import { renderPersonPortrait } from './ui/team-portraits.js';
import { createTeamRenderer } from './ui/team-renderer.js';
import { createAttentionIndicators } from './ui/attention-indicators.js';
import { createWishCinematic } from './ui/wish-cinematic.js';
import { createCinematicAudio } from './ui/cinematic-audio.js';
import { createWorldTravelCinematic } from './ui/world-travel-cinematic.js';
import { createAmbientWorld } from './ui/ambient-world.js';
import { createWorldRenderer } from './ui/world-renderer.js';
import { WORLDS, normalizeWorldState, setActiveWorld, getWorldProductionMultiplier } from './core/worlds.js';
import { getWorldPointsPackAmounts } from './core/currency-store.js';
import { createSeasonalExperience } from './ui/seasonal-experience.js';
import { createWeatherSystem } from './core/weather-system.js';
import { createWeatherRenderer } from './ui/weather-renderer.js';
import { createNewYearCountdown } from './ui/newyear-countdown.js';
import { createStageController } from './ui/stage-controller.js';
import { createSaveRankController } from './ui/save-rank-controller.js';
import { createNotificationSync } from './core/notification-sync.js';
import { createProductionBreakdownRenderer } from './ui/production-breakdown-renderer.js';
import { recordProductionHistory } from './core/production-history.js';
import { ensureObjectives, recordObjectiveProgress, claimObjectiveReward, claimObjectiveLevelReward, claimObjectivePaidLevelReward, purchaseObjectivePass, getObjectivesSummary } from './core/objectives.js';
import { ensureDailySpins, getDailySpinSummary, spinDailyReward, claimDailySpinReward } from './core/daily-spin.js';
import { canGrantGems } from './core/currency.js';
import { createObjectivesRenderer } from './ui/objectives-renderer.js';
import { createGeneratorEncyclopediaRenderer } from './ui/generator-encyclopedia-renderer.js';
import { createEncyclopediaRenderer } from './ui/encyclopedia-renderer.js';
import { createGameRenderer } from './ui/game-renderer.js';
import { createResourceCleanup } from './core/resource-cleanup.js';
import { startOptionalServices } from './core/optional-services.js';
import { initializeGameSession } from './core/game-session.js';
import { createResourceUpdateManager } from './core/resource-update-manager.js';
import { createDeveloperTools } from './core/developer-tools.js';
import { createWebPlaySync } from './core/web-play-sync.js';
import { createDeveloperConsole } from './core/developer-console.js';
import { createNimmyTutorial, getNimmyTutorialPreference } from './ui/nimmy-tutorial.js';
import { createNimmyPet } from './ui/nimmy-pet.js';
import { getPetScreenModel, equipPet, unequipPet, feedPet, expandPetSlots, performPetWishes } from './core/pets.js';

import { compareVersions } from './core/version-utils.js';
import { isChromeBrowser } from './core/browser-support.js';

import { Capacitor, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
const BundleUpdater = registerPlugin('BundleUpdater');
const DevicePerformance = registerPlugin('DevicePerformance');
import { GENERATORS, CORE_UPGRADES, GEM_SHOP_ITEMS, ACHIEVEMENTS } from './data/game-data.js';
import { db, loadSave, loadSaveSession, saveGame, loadSettings, saveSettings } from './core/database.js';
import { listSaveSlots, exportSaveSlot, importSaveSlot, listSaveBackups, getActiveSaveSlotId } from './database/save-slots.js';
import { runFirstLaunchSetup, getLauncherProfile, getLauncherProfilePicture, updateLauncherProfile, emitLauncherLog, isLauncherDebugEnabled, isDebugBuild, resolveLauncherDebugMode } from './core/launcher.js';
import { setupExtraManagers } from './core/extra-managers.js';
import { getEventConfig, saveEventConfig, getEventView, getNarrativeEventView, advanceNarrativeEvent, claimNarrativeEventReward, buyNarrativeEventItem, getCompletedEventArchive, getVisibleEventContent, claimBetaReward, recordEventPlaytime, getSeasonalProductionMultiplier, getAutomaticSeason, SEASONAL_EVENTS } from './core/events.js';
import { normalizeTeamState, getTeamBonuses, getTeamRoster, getTeamCandidates, getTeamChillRoster, getTeamPresets, saveTeamPreset, applyTeamPreset, renameTeamPreset, deleteTeamPreset, restEmployee, hireEmployee, expandTeam, upgradeEmployee, nextSlotCost } from './core/team.js';
import { getProductionBreakdown, getGeneratorPurchasePreview, click, tick, buyGenerator, buyGeneratorUpgrade, generatorUpgradeCost, buyTapUpgrade, buyCoreUpgrade, buyGemShopItem, gemShopCost, prestige, applyOfflineProgress, generatorCost, coreUpgradeCost, getPrestigeRequirement, recalculateRate, claimAchievementReward, getAchievementProgress, evaluateAchievements } from './core/economy.js';
import { icon, mountIcons } from './ui/icons.js';
import { mountMinigames, createMinigameDevSuite, ARCADE_GAME_IDS } from './core/minigames.js';
import { addNotification, getNotifications, hasUnreadEventContent, markEventContentRead, markNotificationRead, dismissNotification, snoozeNotification, normalizeNotificationPreferences, claimNotificationRewards, claimAllNotificationRewards, markClaimedEventNotificationsRead } from './core/notifications.js';
import { supportsAndroidNotifications, getAndroidNotificationPermission, enableAndroidNotifications, disableAndroidNotifications, syncAndroidNotifications, addAndroidNotificationActionListener, getAndroidNotificationDiagnostics, scheduleAndroidTestNotification } from './core/android-notifications.js';
import { supportsWindowsNotifications, syncWindowsNotifications, scheduleWindowsTestNotification } from './core/windows-notifications.js';
import { parseMarkdown } from './core/markdown.js';
import { awardSaveRankExp, saveRankThreshold, getPrestigeSaveRankExp, getSaveRankBonuses } from './core/progression.js';
import { CHARACTERS, WISH_COST, WISH_TEN_COST, FIVE_STAR_PITY, FOUR_STAR_PITY, performWishes, performCombinedWishes, claimStarterCharacter, setActiveCharacter, upgradeCharacter, normalizeCollection, getWishCardGoalsSummary, claimWishCardGoalReward } from './core/wishes.js';
import { getLanguage, getLanguages, initI18n, setLanguage, t, setLocalizedText } from './core/i18n.js';
import { createAnimationLab } from './core/animation-lab.js';
import { createUiTestLab } from './core/ui-test-lab.js';

import CHANGELOG from './content/CHANGELOG.md?raw';
import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/jetbrains-mono';
import './styles.css';
import './ui/react/mailbox.css';

// Set to false to disable the unsupported-environment screen during local testing.
const UNSUPPORTED_ENVIRONMENT_ALERT_ENABLED = true;
const isSupportedEnvironment = Capacitor.isNativePlatform()
  || window.location.protocol === 'http:'
  || window.location.protocol === 'https:';

// Native Capacitor and HTTP/HTTPS browser sessions are supported.
// Only block locally opened HTML files when the alert toggle is enabled.
if (UNSUPPORTED_ENVIRONMENT_ALERT_ENABLED && !isSupportedEnvironment) {
  const message = 'Techy Clicker must be opened through the official app or an HTTP/HTTPS browser session.';
  document.documentElement.innerHTML = `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Unsupported environment · Techy Clicker</title></head><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#101418;color:#e8f1f7;font:16px system-ui,sans-serif"><main style="max-width:30rem;padding:2rem;text-align:center"><h1>Unsupported environment</h1><p>${message}</p><p>Please open Techy Clicker in Chrome or another browser using HTTP/HTTPS, or use the installed Android app.</p></main></body></html>`;
  throw new Error(message);
}

// Initialize the shared i18next instance before any React island can render useTranslation().
initI18n('auto');

const $ = selector => document.querySelector(selector);
const newYearCountdown = createNewYearCountdown({ document, window, translate: t, getReducedMotion: () => Boolean(settings?.reducedMotion) });
const isBrowserRuntime = !Capacitor.isNativePlatform()
  && typeof window.__TAURI__?.core?.invoke !== 'function';
if (isBrowserRuntime) {
  // App installer preferences only apply to installed Android/Windows builds.
  $('#main-app-update-settings')?.classList.add('hidden');
  $('#about-bootstrap-settings')?.classList.add('hidden');
  $('#about-app-update-react-root')?.classList.add('hidden');
}
const reactMarkupRoots = new Map();
function renderMarkup(target, html) { if (!target?.id) return; let root = reactMarkupRoots.get(target.id); if (!root) { root = createRoot(target); reactMarkupRoots.set(target.id, root); } root.render(createElement(ReactMarkupFragment, { html })); }
const staticReactRoots = new WeakMap();
function mountStaticReactGroups(selector, skipSelector = '') {
  document.querySelectorAll(selector).forEach(target => {
    if (skipSelector && target.querySelector(skipSelector)) return;
    if (staticReactRoots.has(target)) return;
    const root = createRoot(target);
    staticReactRoots.set(target, root);
    // Commit the replacement DOM before legacy controllers attach native listeners.
    // A deferred createRoot().render() would replace those nodes after listeners bind.
    flushSync(() => root.render(createElement(ReactMarkupFragment, { html: target.innerHTML })));
    mountIcons(target);
  });
}
const cinematicAudio = createCinematicAudio({
  window,
  getVolume: () => {
    try {
      const value = JSON.parse(localStorage.getItem('techy-clicker-music-v1') || '{}').sfxVolume;
      return Number.isFinite(value) ? value : 0.55;
    } catch { return 0.55; }
  }
});

let saveQueue = Promise.resolve();
let state, settings, pixi, processorTexture, coreVisual, tapPulse = 0, toastTimer;
const performanceManager = createPerformanceManager({ window, document, getSettings: () => settings, getNativeMetrics: Capacitor.isNativePlatform() ? () => DevicePerformance.getMetrics() : null });
let activeSaveSlotId = null;
const { format, formatRate } = createFormatters({ getSettings: () => settings, getLanguage });
const seasonalExperience = createSeasonalExperience({ document, $, getState: () => state, getEventConfig, getEventView, getSettings: () => settings, baseUrl: import.meta.env.BASE_URL });
const weatherSystem = createWeatherSystem({ storage: localStorage });
const ambientWorld = createAmbientWorld({ document, window, getSettings: () => settings, getPerformanceProfile: () => performanceManager.getProfile(), getSeasonalEvent: () => getEventView(state).seasonal, getWeather: () => weatherSystem.getWeather(state?.worldState?.activeWorldId || 'home'), getWorldId: () => state?.worldState?.activeWorldId || 'home', getPage: () => currentPage || 'home' });
const weatherRenderer = createWeatherRenderer({ document, root: $('#weather-dashboard-root'), getState: () => state, getWeatherSystem: () => weatherSystem, worlds: WORLDS, translate: t, onChange: () => ambientWorld.refresh() });
const stageController = createStageController({ $, window, getSettings: () => settings, getPerformanceProfile: () => performanceManager.getProfile(), getPixi: () => pixi, setPixi: value => { pixi = value; }, getProcessorTexture: () => processorTexture, getTapPulse: () => tapPulse, setTapPulse: value => { tapPulse = value; }, getCoreVisual: () => coreVisual, setCoreVisual: value => { coreVisual = value; } });
let worldMapNodesRoot = null;
let worldMapNodesRootTarget = null;
const worldRenderer = createWorldRenderer({
  $, document, getState: () => state, translate: t, worlds: WORLDS,
  normalizeWorldState, getWorldProductionMultiplier, onTravel: worldId => teleportToWorld(worldId),
  onNodes: nodes => {
    const target = $('.world-map-nodes');
    if (!target) return;
    // renderWorlds() rebuilds the map markup. Rebind the React island whenever
    // that replaces its host node, otherwise React keeps rendering into a
    // detached node and the planets disappear after returning from travel.
    if (target !== worldMapNodesRootTarget) {
      worldMapNodesRoot?.unmount();
      worldMapNodesRoot = createRoot(target);
      worldMapNodesRootTarget = target;
    }
    worldMapNodesRoot.render(createElement(WorldMapNodesView, { nodes }));
  }
});
const applyWorldTheme = () => { worldRenderer.applyWorldTheme(); ambientWorld.refresh(); };
const renderWorlds = () => worldRenderer.renderWorlds();
const pageRenderers = createPageRenderers({ $, getState: () => state, format, formatRate, t, achievements: ACHIEVEMENTS, getAchievementProgress, normalizeCollection, characters: CHARACTERS, fiveStarPity: FIVE_STAR_PITY, fourStarPity: FOUR_STAR_PITY, renderMarkup });
const objectivesRenderer = createObjectivesRenderer({ $, getState: () => state, format });
const generatorEncyclopediaRenderer = createGeneratorEncyclopediaRenderer({ $, getState: () => state, generators: GENERATORS, getProductionBreakdown, generatorCost, format, formatRate, icon, onSearch: () => renderGeneratorEncyclopedia() });
const encyclopediaRenderer = createEncyclopediaRenderer({ root: $('#encyclopedia-articles'), search: $('#encyclopedia-search'), t });
let moreMenuRoot = null;
let moreMenuAttention = {};
let achievementsRoot = null;
let objectivesRoot = null;
let generatorEncyclopediaRoot = null;
let saveRankRoadmapRoot = null;

function renderMoreMenu() {
  const target = $('#more-menu-react-root');
  if (!target) return;
  moreMenuRoot ||= createRoot(target);
  moreMenuRoot.render(createElement(MoreMenuView, {
    onNavigate: page => setPage(page),
    onProfile: () => { renderProfileEditor(); setPage('profile'); },
    onEvents: () => setPage('events'),
    onSettings: () => setPage('settings'),
    saveRank: state?.saveRank?.rank || 1,
    attention: moreMenuAttention,
    t
  }));
}

function mountChromeInstallPromo() {
  const isChromeBrowserSession = !Capacitor.isNativePlatform()
    && !window.__TAURI_INTERNALS__
    && isChromeBrowser();
  const host = document.getElementById('chrome-install-promo-root');
  if (!isChromeBrowserSession || !host || host.dataset.mounted === 'true') return;

  // The promo belongs to the More page and sits before its EXTRAS heading.
  host.dataset.mounted = 'true';
  createRoot(host).render(createElement(ChromeInstallPromoView));
}
function renderGeneratorEncyclopedia() {
  const target = $('#generator-encyclopedia-list');
  if (!target) return;
  const model = generatorEncyclopediaRenderer.getGeneratorEncyclopediaModel();
  const count = $('#generator-encyclopedia-count');
  if (count) count.textContent = model.count + ' TIERS';
  generatorEncyclopediaRoot ||= createRoot(target);
  generatorEncyclopediaRoot.render(createElement(GeneratorEncyclopediaView, {
    ...model,
    query: $('#generator-encyclopedia-search')?.value || ''
  }));
}
function renderObjectives() {
  const target = $('#objectives-content');
  if (!target) return;
  const summary = objectivesRenderer.refreshIndicator();
  const kicker = $('#objectives-heading-kicker');
  const heading = $('#objectives-heading-title');
  const description = $('#objectives-heading-description');
  if (kicker) kicker.textContent = t('Daily objectives') + ' · ' + t('Weekly objectives') + ' · ' + t('OBJECTIVE RANK');
  if (heading) heading.textContent = t('Daily objectives');
  if (description) description.textContent = t('Daily tasks, weekly tasks, season EXP and reward tracks.');
  objectivesRoot ||= createRoot(target);
  objectivesRoot.render(createElement(ObjectivesView, { summary, format }));
}
function updateObjectivesIndicator() { return objectivesRenderer.refreshIndicator(); }
function claimWishCardGoal(id,sourceRect=null) {
  const result=claimWishCardGoalReward(state,id);
  if(!result.ok){toast('This card goal is not ready to claim.');return result;}
  render();renderWishes();void persist();animateGemsToWallet(result.gems,sourceRect);
  toast('Card goal claimed · +'+format(result.gems)+' Gems');return result;
}
function claimObjective(period, id, sourceRect = null) {
  const result = claimObjectiveReward(state, period, id);
  if (!result.ok) { toast('This objective is not ready to claim.'); return result; }
  render(); renderObjectives(); void persist(); animateGemsToWallet(result.gems, sourceRect);
  if (period === 'daily' && id === 'login') void syncAndroidNotificationDelivery();
  toast('Objective claimed · +' + format(result.gems) + ' Gems · +' + result.exp + ' Objective EXP');
  return result;
}
function claimObjectiveLevel(level, sourceRect = null) {
  const result = claimObjectiveLevelReward(state, level);
  if (!result.ok) { toast('This level reward is not ready.'); return result; }
  render(); renderObjectives(); void persist(); animateGemsToWallet(result.gems, sourceRect);
  toast('Level ' + result.level + ' reward · +' + format(result.gems) + ' Gems');
  return result;
}
function claimObjectivePaidLevel(level, sourceRect = null) {
  const result = claimObjectivePaidLevelReward(state, level);
  if (!result.ok) { toast(result.reason === 'pass-required' ? 'Buy the paid pass first.' : 'This paid level reward is not ready to claim.'); return result; }
  render(); renderObjectives(); void persist(); animateGemsToWallet(result.gems, sourceRect);
  toast('Paid level ' + result.level + ' reward · +' + format(result.gems) + ' Gems');
  return result;
}
function claimAllObjectives(sourceRect = null) {
  const summary = getObjectivesSummary(state);
  const readyTasks = [...summary.daily, ...summary.weekly].filter(item => item.claimable);
  const taskGems = readyTasks.reduce((sum, item) => sum + item.gems, 0);
  const taskExp = readyTasks.reduce((sum, item) => sum + item.exp, 0);
  const projectedExp = Math.min(1200, summary.objectiveExp + taskExp);
  const readyLevels = summary.roadmapLevels.filter(item => item.level * 100 <= projectedExp);
  const levelGems = readyLevels.reduce((sum, item) =>
    sum + (!item.freeClaimed ? item.freeReward : 0) +
    (summary.objectives.passPurchased && !item.paidClaimed ? item.paidReward : 0), 0);
  const totalGems = taskGems + levelGems;
  if (!totalGems) { toast('No objective rewards are ready to claim.'); return { ok: false, claimed: 0 }; }
  if (!canGrantGems(state, totalGems)) {
    toast('Gem wallet is full. Spend some Gems before claiming these rewards.');
    return { ok: false, claimed: 0, reason: 'gem-wallet-full' };
  }
  let claimed = 0, gems = 0, exp = 0;
  for (const item of readyTasks) {
    const result = claimObjectiveReward(state, item.period || (summary.daily.includes(item) ? 'daily' : 'weekly'), item.id);
    if (!result.ok) continue;
    claimed++; gems += result.gems; exp += result.exp;
    if (result.task?.id === 'login') void syncAndroidNotificationDelivery();
  }
  const updated = getObjectivesSummary(state);
  for (const item of updated.roadmapLevels) {
    if (!item.unlocked) continue;
    if (!item.freeClaimed) {
      const result = claimObjectiveLevelReward(state, item.level);
      if (result.ok) { claimed++; gems += result.gems; }
    }
    if (updated.objectives.passPurchased && !item.paidClaimed) {
      const result = claimObjectivePaidLevelReward(state, item.level);
      if (result.ok) { claimed++; gems += result.gems; }
    }
  }
  if (claimed) {
    render(); renderObjectives(); void persist();
    animateGemsToWallet(gems, sourceRect);
    toast('Claimed ' + claimed + ' objective rewards · +' + format(gems) + ' Gems' + (exp ? ' · +' + exp + ' Objective EXP' : ''));
  }
  return { ok: claimed > 0, claimed, gems, exp };
}
function buyObjectivePass() {
  const result = purchaseObjectivePass(state);
  if (!result.ok) { toast(result.reason === 'insufficient-gems' ? 'You need 1,000,000 Gems to buy the pass.' : 'The paid pass is already active.'); return result; }
  render(); renderObjectives(); void persist();
  toast('Paid reward pass unlocked for this save.');
  return result;
}

let mailboxRoot = null;
const notificationRenderer = createNotificationRenderer({ getState: () => state, format, t, getNotifications, getFilter: () => activeMailFilter, onModel: model => { const target = $('.notifications-screen'); if (!target) return; mailboxRoot ||= createRoot(target); mailboxRoot.render(createElement(NotificationCenterView, { model, t })); } });
let saveRankOverviewRoot = null, lastSaveRankProgressKey = '';
let lastSaveRankRoadmapKey = '';
let saveRankDetailRoot = null;
const saveRankController = createSaveRankController({
  $, document, getState: () => state, getSettings: () => settings, format, translate: t, persist,
  onProgress: model => { const target = $('#save-rank-overview-react-root'); if (!target) return; const key = JSON.stringify(model); if (key === lastSaveRankProgressKey) return; lastSaveRankProgressKey = key; saveRankOverviewRoot ||= createRoot(target); saveRankOverviewRoot.render(createElement(SaveRankProgressView, { model })); },
  onRoadmap: nodes => { const target = $('#save-rank-unlocks'); if (!target) return; const key = JSON.stringify(nodes); if (key === lastSaveRankRoadmapKey) return; lastSaveRankRoadmapKey = key; saveRankRoadmapRoot ||= createRoot(target); saveRankRoadmapRoot.render(createElement(SaveRankRoadmapView, { nodes })); },
  onDetail: model => { const target = $('#save-rank-detail'); if (!target) return; saveRankDetailRoot ||= createRoot(target); saveRankDetailRoot.render(createElement(SaveRankDetailView, { model, onClose: () => saveRankController.closeRankDetails() })); }
});
function renderSaveRank() { return saveRankController.renderSaveRank(); }
const notificationSync = createNotificationSync({
  getState: () => state, getSettings: () => settings, getEventView,
  getActiveSaveSlotId: () => activeSaveSlotId,
  normalizeNotificationPreferences, markClaimedEventNotificationsRead, addNotification,
  persist, supportsAndroidNotifications, syncAndroidNotifications,
  supportsWindowsNotifications, syncWindowsNotifications,
  getAndroidNotificationPermission, saveSettings, disableAndroidNotifications,
  getNotifications, isAppActive: () => !document.hidden, $, toast: message => toast(message), translate: t
});
const productionBreakdownRenderer = createProductionBreakdownRenderer({
  $, getState: () => state, getProductionBreakdown, getTeamBonuses, getSeasonalProductionMultiplier, formatRate
});
let eventsRoot = null, eventArchiveRoot = null, eventCalendarRoot = null;
const renderEventCalendar = () => {
  const target = $('#event-calendar-root');
  if (!target) return;
  const config = getEventConfig();
  const activeId = config.enabled ? (config.seasonalEvent === 'auto' ? getAutomaticSeason() : config.seasonalEvent) : null;
  eventCalendarRoot ||= createRoot(target);
  eventCalendarRoot.render(createElement(EventCalendarView, {
    events: Object.values(SEASONAL_EVENTS),
    activeId,
    t,
    onClose: () => {
      $('#event-calendar-popover')?.classList.add('hidden');
      $('#event-calendar-launcher')?.setAttribute('aria-expanded', 'false');
    }
  }));
};
const eventRenderer = createEventRenderer({ $, getState: () => state, getEventView, getNarrativeEventView, getCompletedEventArchive, setLocalizedText, getVisibleEventContent: () => getVisibleEventContent(state), hasUnreadEventContent, markEventContentRead, persist, renderAttentionIndicators: () => renderAttentionIndicators(), translate: t,
  onEvents: model => { const target = $('.events-screen'); if (!target) return; eventsRoot ||= createRoot(target); eventsRoot.render(createElement(EventsView, { model, t })); },
  onArchive: items => { const target = $('.event-archive-screen'); if (!target) return; eventArchiveRoot ||= createRoot(target); eventArchiveRoot.render(createElement(EventArchiveView, { items, t })); }
});
let currentPage = 'home';
let minigameDevLaunch = null;
let backNavigationReady = false;

const { animateTPCount, animateChangedText, animatePurchase, animateGemsToWallet, showTapFeedback } = createUIAnimations({ $, format, getSettings: () => settings });
const toast = message => {
  const node = $('#toast'); node.textContent = message; node.classList.add('visible');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => node.classList.remove('visible'), 2100);
};
let developerLogsRoot = null;
const developerConsole = createDeveloperConsole({
  $, document, window, db, loadSettings, saveSettings, listSaveSlots,
  exportSaveSlot, importSaveSlot: importDevSaveSlot, listSaveBackups, getLauncherProfile,
  updateLauncherProfile, getLauncherProfilePicture, loadSave,
  getState: () => state, setState: value => { state = value; },
  getSettings: () => settings, setSettings: value => { settings = value; },
  setLanguage, render, renderLive, toast,
  isDebug: () => isDebugBuild() || isLauncherDebugEnabled(),
  onLogs: entries => { const target = $('#dev-logs-react-root'); if (!target) return; developerLogsRoot ||= createRoot(target); developerLogsRoot.render(createElement(DeveloperLogsView, { entries })); }
});
const { devLogs, installDeveloperLogging, openDevFileExplorer, renderDeveloperLogs, setDeveloperValue } = developerConsole;
let aboutAppUpdateRoot = null;
let aboutAppUpdateModel = { status: 'Not checked yet' };
function renderAboutAppUpdate(model = aboutAppUpdateModel) {
  aboutAppUpdateModel = { ...model };
  const target = $('#about-app-update-react-root');
  if (!target) return;
  aboutAppUpdateRoot ||= createRoot(target);
  aboutAppUpdateRoot.render(createElement(AboutAppUpdateView, { model: aboutAppUpdateModel, onCheck: () => checkApkUpdate(), onDownload: () => downloadApkUpdate(), onInstall: () => installApkUpdate() }));
}
let resourceUpdateRoot = null;
let resourceDialogModel = { visible: false };
let resourceDebugLogs = [];
let closeResourceDialogAction = () => {};
const RESOURCE_DIAGNOSTICS_POPUP_KEY = 'techy-clicker-show-resource-diagnostics';
function isResourceDiagnosticsPopupEnabled() {
  return isLauncherDebugEnabled() && localStorage.getItem(RESOURCE_DIAGNOSTICS_POPUP_KEY) === 'true';
}
function renderResourceDialog(model = resourceDialogModel) {
  resourceDialogModel = { ...model, onClose: closeResourceDialogAction };
  const target = $('#resource-update-react-root');
  if (!target) return;
  resourceUpdateRoot ||= createRoot(target);
  resourceUpdateRoot.render(createElement(ResourceUpdateDialogView, { model: resourceDialogModel, debugEnabled: isResourceDiagnosticsPopupEnabled(), debugLogs: resourceDebugLogs }));
}
const resourceUpdateManager = createResourceUpdateManager({
  $, window, document, navigator, location, Capacitor, BundleUpdater, App,
  compareVersions, BUILD_INFO, toast: message => toast(message), setLocalizedText,
  isLauncherDebugEnabled, emitLauncherLog,
  onResourceDialog: model => renderResourceDialog(model),
  onResourceDebugLogs: entries => { resourceDebugLogs = entries; renderResourceDialog(); },
  onApkUpdateModel: model => renderAboutAppUpdate(model)
});
renderResourceDialog();
const {
  checkBundleUpdate, showResourceUpdatePreview, setupResourceDebugLogs, setStartupStatus, hideStartupCover,
  showStartupFailure, closeResourceUpdateDialog, setupNativeUpdates,
  refreshAboutVersions: refreshAboutVersionsData, checkApkUpdate, downloadApkUpdate, installApkUpdate, refreshWebCacheStatus
} = resourceUpdateManager;
closeResourceDialogAction = closeResourceUpdateDialog;
renderResourceDialog();
renderAboutAppUpdate();
let aboutVersionsRoot = null;
let settingsCategoryRoot = null;
let profileRoot = null;
let saveSlotsRoot = null, musicTracksRoot = null, musicControlsRoot = null;
const profileInteractions = createProfileInteractions({
  document, FileReader: window.FileReader, alert: message => window.alert(message),
  getLauncherProfile, getLauncherProfilePicture, updateLauncherProfile, toast,
  onModel: model => { const target = $('.profile-screen'); if (!target) return; profileRoot ||= createRoot(target); profileRoot.render(createElement(ProfileEditorView, { model, onSave: values => profileInteractions.saveProfile(values), onPicture: (file, values) => profileInteractions.setProfilePicture(file, values), onCopy: () => profileInteractions.copyAccountId() })); }
});
const navigationController = createNavigationController({
  $, Capacitor, App, history, location, window, document, requestAnimationFrame,
  getCurrentPage: () => currentPage, setCurrentPage: value => { currentPage = value; const app = $('#app'); if (app) app.dataset.page = value; const screen = $('#screen'); if (screen) screen.classList.toggle('home-dock-active', value === 'home'); },
  getBackNavigationReady: () => backNavigationReady, setBackNavigationReady: value => { backNavigationReady = value; },
  getMinigameDevLaunch: () => minigameDevLaunch, setMinigameDevLaunch: value => { minigameDevLaunch = value; },
  getSettings: () => settings, getState: () => state, getPixi: () => pixi, getAmbientWorld: () => ambientWorld,
  mountMinigames, renderEventsPage, renderNotificationCenter, renderAchievements, renderObjectives, renderGeneratorEncyclopedia, renderEventArchive: (...args) => eventRenderer.renderEventArchive(...args),
  renderSaveRank, renderWorlds, renderWishes, renderChangelog, renderLicenses, renderPets: (...args) => renderPets(...args), renderMoreMenu, renderWeather: () => weatherRenderer.render(), translate: t,
  renderProductionBreakdown,
  // renderTeam is declared below; defer its lookup until a navigation event invokes it.
  renderTeam: (...args) => renderTeam(...args),
  renderDeveloperLogs, renderSaveEditor, drawStage, persist, awardSaveRankExp,
  render, animateGemsToWallet, toast
});
let devSaveImportPromise = null;
async function importDevSaveSlot(slotId, json) {
  const operation = saveQueue.catch(() => {}).then(async () => {
    await importSaveSlot(slotId, json);
    if (slotId === activeSaveSlotId) {
      const loaded = await loadSaveSession();
      state = loaded.save;
      activeSaveSlotId = loaded.slotId;
      render();
      renderLive();
    }
  });
  devSaveImportPromise = operation;
  saveQueue = operation;
  try {
    await operation;
  } finally {
    if (devSaveImportPromise === operation) devSaveImportPromise = null;
  }
}
let persistTimer = null;
function schedulePersist(delay = 350) {
  if (persistTimer !== null) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    persistTimer = null;
    void persist();
  }, delay);
}
async function persist() {
  // A lifecycle or periodic save supersedes any pending debounced tap save.
  if (persistTimer !== null) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  if (devSaveImportPromise) {
    await devSaveImportPromise.catch(() => {});
    return persist();
  }
  const snapshot = structuredClone(state);
  const expectedSlotId = activeSaveSlotId || await getActiveSaveSlotId();
  $('#save-status').textContent = 'SAVING';
  saveQueue = saveQueue.catch(() => {}).then(async () => {
    // Refresh only the revision token when a queued snapshot reaches the head
    // of the queue. Its gameplay payload remains the snapshot from call time.
    const queuedSnapshot = { ...snapshot, saveRevision: Math.max(0, Math.floor(Number(state?.saveRevision) || 0)) };
    const revision = await saveGame(queuedSnapshot, expectedSlotId);
    if (state) state.saveRevision = revision;
    return revision;
  });
  try {
    await saveQueue;
    $('#save-status').textContent = 'SAVED';
    return true;
  } catch (error) {
    $('#save-status').textContent = 'SAVE ERROR';
    toast(error?.message || 'Could not save locally');
    return false;
  }
}
const shopRenderers = createShopRenderers({
  $, getState: () => state, format, formatRate, generatorCost, generatorUpgradeCost, gemShopCost, coreUpgradeCost,
  icon, generators: GENERATORS, generatorArt: GENERATOR_ART, gemShopItems: GEM_SHOP_ITEMS,
  coreUpgrades: CORE_UPGRADES, baseUrl: import.meta.env.BASE_URL, getGeneratorPurchasePreview, getProductionBreakdown, renderMarkup, t
});
function renderGenerators(target, limit = Infinity) { const result = shopRenderers.renderGenerators(target, limit); const selected = state.purchaseQuantity === 'MAX' ? 'MAX' : String(Math.max(1, Number(state.purchaseQuantity) || 1)); document.querySelectorAll('[data-purchase-quantity]').forEach(quantity => { quantity.value = selected; }); return result; }
function renderGemShop() { return shopRenderers.renderGemShop(); }
function updateGeneratorMoney(force = false) { return shopRenderers.updateGeneratorMoney(force); }
function renderCoreUpgrades() { return shopRenderers.renderCoreUpgrades(); }
const teamRenderer = createTeamRenderer({
  $, getState: () => state, normalizeTeamState, getTeamBonuses, getTeamRoster,
  getTeamChillRoster, getTeamCandidates, getTeamPresets, renderPersonPortrait, format, nextSlotCost, translate: t, renderMarkup
});
const renderTeam = () => teamRenderer.renderTeam();
let petsRoot = null, petsCollectionRoot = null;
function renderPetsCollection() {
  const target = $('#wish-pet-collection-react-root');if(!target||!state)return;
  petsCollectionRoot ||= createRoot(target);petsCollectionRoot.render(createElement(PetsCollectionView,{model:getPetScreenModel(state)}));
}
function renderPets() {
  const target = $('#pets-react-root');
  if (!target || !state) return;
  const model = getPetScreenModel(state);
  petsRoot ||= createRoot(target);
  const refresh = () => { renderPets(); render(); void persist(); };
  petsRoot.render(createElement(PetsView, {
    model,
    onEquip: id => { const result = equipPet(state,id); if (!result.ok) { if(result.reason === 'full') toast(t('No hiring slots available. Expand your team first.')); return; } refresh(); },
    onUnequip: id => { const result = unequipPet(state,id); if (result.ok) refresh(); },
    onFeed: id => { const result = feedPet(state,id); if (!result.ok) { if(result.reason === 'insufficient-gems') toast(t('Not enough Gems.')); return; } refresh(); },
    onExpand: () => { const result = expandPetSlots(state); if (!result.ok) { if(result.reason === 'insufficient-gems') toast(t('Not enough Gems.')); return; } refresh(); },
    onWish: (mode,count) => { const result = performPetWishes(state,count,mode); if (!result.ok) { toast(t(result.reason === 'insufficient-gems' ? 'Not enough Gems.' : 'The limited-time banner has ended.')); return; } refresh(); },
    onBack: () => setPage('more')
  }));
}


const attentionIndicators = createAttentionIndicators({
  $, getState: () => state, getEventView, hasUnreadEventContent, getNotifications, translate: t,
  onMoreMenuAttention: attention => {
    const changed = Object.keys(attention).some(key =>
      attention[key].visible !== moreMenuAttention[key]?.visible
      || attention[key].label !== moreMenuAttention[key]?.label
    );
    if (!changed) return;
    moreMenuAttention = attention;
    renderMoreMenu();
  }
});
const renderAttentionIndicators = () => attentionIndicators.renderAttentionIndicators();
function syncContextualNotifications() { return notificationSync.syncContextualNotifications(); }
function syncAndroidNotificationDelivery() { return notificationSync.syncAndroidNotificationDelivery(); }
let activeMailFilter = 'all';
function renderNotificationCenter() { return notificationRenderer.renderNotificationCenter(); }

function renderAchievements() {
  const target = $('#achievement-list');
  if (!target) return;
  const model = pageRenderers.getAchievementsViewModel();
  const count = $('#achievement-count');
  const claimAll = $('#achievement-claim-all');
  if (count) count.textContent = model.countText;
  if (claimAll) {
    claimAll.disabled = model.claimable === 0;
    claimAll.textContent = model.claimAllText;
  }
  achievementsRoot ||= createRoot(target);
  achievementsRoot.render(createElement(AchievementsView, { ...model, t }));
}
const wishCinematic = createWishCinematic({
  document, window, getSettings: () => settings, getPerformanceProfile: () => performanceManager.getProfile(), translate: t,
  getWorldId: () => state?.worldState?.activeWorldId || 'home',
  playSound: (...args) => playWishSound(...args), cinematicAudio
});
const worldTravelCinematic = createWorldTravelCinematic({ document, window, audio: cinematicAudio, translate: t });
const closeWishReveal = () => wishCinematic.closeWishReveal();
const showWishSummary = () => wishCinematic.showWishSummary();
const revealNextWish = () => wishCinematic.revealNextWish();
const startWishReveal = (results, count, options) => wishCinematic.startWishReveal(results, options);
let wishCardGoalsRoot=null,homeQuickBarRoot=null;
function renderWishCardGoals() {
  const target=$('#wish-card-goals-react-root');if(!target)return;
  const summary=getWishCardGoalsSummary(state);
  wishCardGoalsRoot ||= createRoot(target);
  wishCardGoalsRoot.render(createElement(WishCardGoalsView,{summary,format,t}));
  if(summary.changed)schedulePersist(0);
}
let nimmyHelpOpen=false;
function renderHomeQuickBar() {
  const target=$('#home-quick-bar-react-root');if(!target)return;
  homeQuickBarRoot ||= createRoot(target);
  if(nimmyHelpOpen){
    homeQuickBarRoot.render(createElement(NimmyHelpBarView,{
      page:$('#app')?.dataset.page||'home',
      onNavigate:page=>{window.dispatchEvent(new CustomEvent('nimmy-help-closed'));setPage(page);},
      onClose:()=>window.dispatchEvent(new CustomEvent('nimmy-help-closed'))
    }));
    return;
  }
  const summary=getWishCardGoalsSummary(state);
  if(summary.changed)schedulePersist(0);
  const activeGoal=summary.goals.find(goal=>!goal.claimed);
  const description=activeGoal?.description||'';
  const onObjectiveHint=()=>{if(activeGoal){setPage('wishes');requestAnimationFrame(()=>$('#cards-tab')?.click());}else setPage('objectives');};
  homeQuickBarRoot.render(createElement(HomeQuickBarView,{quantity:state.purchaseQuantity||1,description,onObjectiveHint,onOpenUpgrades:()=>setPage('shop'),onOpenProduction:()=>setPage('production'),t}));
}
function setNimmyHelpDock(open){
  nimmyHelpOpen=Boolean(open);
  $('#home-quick-access-dock')?.classList.toggle('is-nimmy-help-open',nimmyHelpOpen);
  $('#screen')?.classList.toggle('nimmy-help-dock-active',nimmyHelpOpen);
  const generators=$('#home-generators');if(generators)generators.hidden=nimmyHelpOpen;
  renderHomeQuickBar();
}
window.addEventListener('nimmy-help-open',()=>setNimmyHelpDock(true));
window.addEventListener('nimmy-help-closed',()=>setNimmyHelpDock(false));
window.addEventListener('page-changed',()=>{if(nimmyHelpOpen&&($('#app')?.dataset.page||'home')!=='home')window.dispatchEvent(new CustomEvent('nimmy-help-closed'));});
function renderWishes() {
  const result=pageRenderers.renderWishes();
  renderWishCardGoals();
  renderPetsCollection();
  renderHomeQuickBar();
  return result;
}

function renderWishHistory() {
  const list=$('#wish-history-list'),count=$('#wish-history-count'),title=$('#wish-history-title');
  if(!list)return;
  const entries=Array.isArray(state?.collection?.wishHistory)?[...state.collection.wishHistory].sort((a,b)=>(Number(b.obtainedAt)||0)-(Number(a.obtainedAt)||0)):[];
  if(title)title.textContent=t('Wish')+' '+t('History');
  $('#wish-history-open')?.setAttribute('aria-label',t('Wish')+' '+t('History'));
  $('#wish-history-open')?.setAttribute('title',t('Wish')+' '+t('History'));
  $('#wish-history-close')?.setAttribute('aria-label',t('Close'));
  $('#wish-history-close')?.setAttribute('title',t('Close'));
  if(count)count.textContent=format(entries.length)+' '+t('Wish results');
  if(!entries.length){list.innerHTML='<div class="wish-history-empty">'+t('No wish history yet')+'</div>';return;}
  const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const worlds=Object.fromEntries(WORLDS.map(world=>[world.id,world.id==='home'?t('Home'):world.id==='candy'?t('CANDY'):world.id==='cosmic'?t('COSMIC'):t(world.name)]));
  list.innerHTML=entries.map(entry=>{
    const date=new Date(Math.max(0,Number(entry.obtainedAt)||0));
    const dateText=Number.isFinite(date.getTime())?date.toLocaleString():'';
    const duplicate=entry.duplicate?(' · '+t('Duplicate')+(entry.kind==='character'&&entry.fragments?' +'+format(entry.fragments):'')):' · '+t('New character');
    return '<article class="wish-history-entry rarity-'+entry.rarity+'"><span class="wish-history-rarity">'+entry.rarity+'★</span><div><strong>'+escape(entry.name)+'</strong><small>'+escape(entry.kind==='pet'?t('Pet'):t('Characters'))+' · '+escape(worlds[entry.worldId]||'Home')+escape(duplicate)+'</small></div><time datetime="'+escape(date.toISOString())+'">'+escape(dateText)+'</time></article>';
  }).join('');
}
const wishHistoryOverlay=$('#wish-history-overlay');
// Keep the modal attached to the document viewport, outside the transformed game shell.
if(wishHistoryOverlay&&wishHistoryOverlay.parentElement!==document.body)document.body.appendChild(wishHistoryOverlay);
$('#wish-history-open')?.setAttribute('aria-label',t('Wish')+' '+t('History'));
$('#wish-history-open')?.setAttribute('title',t('Wish')+' '+t('History'));
$('#wish-history-close')?.setAttribute('aria-label',t('Close'));
$('#wish-history-close')?.setAttribute('title',t('Close'));
$('#wish-history-open')?.addEventListener('click',()=>{
  renderWishHistory();
  wishHistoryOverlay?.classList.remove('hidden');
  wishHistoryOverlay?.setAttribute('aria-hidden','false');
  $('#wish-history-close')?.focus();
});
const closeWishHistory=()=>{
  wishHistoryOverlay?.classList.add('hidden');
  wishHistoryOverlay?.setAttribute('aria-hidden','true');
  $('#wish-history-open')?.focus();
};
$('#wish-history-close')?.addEventListener('click',closeWishHistory);
wishHistoryOverlay?.addEventListener('click',event=>{if(event.target===wishHistoryOverlay)closeWishHistory();});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!wishHistoryOverlay?.classList.contains('hidden'))closeWishHistory();});


async function teleportToWorld(worldId) {
  const initial = normalizeWorldState(state?.worldState, state?.prestige);
  if (!initial.unlocked.includes(worldId)) {
    toast('That world is still locked.');
    return { ok: false, reason: 'world-locked' };
  }
  if (initial.activeWorldId === worldId) return { ok: true, changed: false, world: WORLDS.find(world => world.id === worldId) };
  const from = initial.activeWorldId;
  const completeArrival = async () => {
    const latest = normalizeWorldState(state?.worldState, state?.prestige);
    if (!latest.unlocked.includes(worldId)) {
      toast('That world is still locked.');
      return { ok: false, reason: 'world-locked' };
    }
    const result = setActiveWorld(state, worldId);
    if (!result.ok) return result;
    applyWorldTheme();
    weatherRenderer.refreshStage();
    recalculateRate(state);
    render();
    renderWorlds();
    setPage('home');
    const saved = await persist();
    toast('Entered ' + result.world.name + ' · ' + result.world.currency);
    return { ...result, saved };
  };
  return worldTravelCinematic.play({
    from, to: worldId, reducedMotion: Boolean(settings?.reducedMotion),
    onArrival: completeArrival
  });
}
let statsDashboardRoot = null;
function renderStatsDashboard() {
  const target = $('#stats-grid');
  if (!target) return;
  statsDashboardRoot ||= createRoot(target);
  statsDashboardRoot.render(createElement(StatsDashboardView, pageRenderers.getStatsDashboardModel()));
}
function renderProductionBreakdown() { productionBreakdownRenderer.renderProductionBreakdown(); productionBreakdownRenderer.renderProductionHistory(); }
const gameRenderer = createGameRenderer({
  $, getState: () => state, format, formatRate, getSeasonalProductionMultiplier, animateTPCount, animateChangedText,
  renderSaveRank, renderGenerators, renderGemShop, renderCoreUpgrades, renderTeam,
  renderStatsDashboard, renderProductionBreakdown, getTeamBonuses,
  gemShopItems: GEM_SHOP_ITEMS, coreUpgrades: CORE_UPGRADES, coreUpgradeCost,
  renderAchievements, syncContextualNotifications, renderAttentionIndicators,
  getPrestigeSaveRankExp, generatorCost, gemShopCost, recalculateRate, getSaveRankBonuses, updateGeneratorMoney, document, t, toast,
  onOpenWorld: worldId => { setPage('worlds'); renderWorlds(); worldRenderer.getMapController()?.select(worldId); }
});
function render() { return gameRenderer.render(); }
function renderLive(forceShopRefresh = false) { return gameRenderer.renderLive(forceShopRefresh); }

// Recheck mounted upgrade buttons while the Shop is open. This catches wallet
// changes from passive production and other systems even after the player stops tapping.
window.setInterval(() => {
  if (document.hidden || currentPage !== 'shop') return;
  renderLive(true);
}, 5000);

let aboutVersionsRequest = 0;
async function refreshAboutVersions() {
  const request = ++aboutVersionsRequest;
  renderAboutAppUpdate();
  const model = await refreshAboutVersionsData();
  // A slower earlier native-bridge response must not overwrite a newer refresh.
  if (request !== aboutVersionsRequest) return model;
  const target = $('#about-versions-react-root');
  if (!target) return model;
  aboutVersionsRoot ||= createRoot(target);
  aboutVersionsRoot.render(createElement(AboutVersionsView, model));
  return model;
}

function renderChangelog() {
  const target = $('#changelog-content');
  if (!target || target.dataset.rendered === 'true') return;
  const root = createRoot(target);
  root.render(createElement(ChangelogView, { html: parseMarkdown(CHANGELOG) }));
  target.dataset.rendered = 'true';
}
function renderLicenses() {
  const target = $('#licenses-content');
  if (!target || target.dataset.rendered === 'true') return;
  const root = createRoot(target);
  root.render(createElement(SourceLicensesView));
  target.dataset.rendered = 'true';
}
function setPage(next, options = {}) { const result = navigationController.setPage(next, options); if (next === 'shop') { if (!$('#shop-generators')?.querySelector('[data-buy]')) renderGenerators($('#shop-generators')); if (!$('#home-generators')?.querySelector('[data-buy]')) renderGenerators($('#home-generators'), 3); renderCoreUpgrades(); renderLive(true); } ambientWorld.refresh(); return result; }

let quickSearchRoot = null;
let quickSearchOpen = false;
let dailySpinOpen = false;
const dailySpinHost = document.createElement('div');
dailySpinHost.id = 'tc-daily-spin-root';
document.body.append(dailySpinHost);
const dailySpinRoot = createRoot(dailySpinHost);
function updateDailySpinIndicator() {
  const button = $('#daily-spin-open');
  if (!button || !state) return;
  const ready = getDailySpinSummary(state).spins.some(item => item.available);
  button.classList.toggle('has-spin-ready', ready);
  button.setAttribute('aria-label', t('Daily Spin'));
  button.setAttribute('title', t('Daily Spin'));
}
function renderDailySpin() {
  updateDailySpinIndicator();
  if (!dailySpinOpen || !state) { dailySpinRoot.render(null); return; }
  const summary = getDailySpinSummary(state);
  const cards = summary.spins.map(item => {
    const label = item.type === 'free' ? t('FREE') + ' ' + t('Spin') : item.type === 'regular' ? t('Regular Spin') : t('Gold Spin');
    const cost = item.cost ? format(item.cost) + ' ' + t('Gems') : t('FREE');
    const status = item.used ? t('CLAIMED') : item.available ? t('READY') : t('LOCKED');
    return createElement('article', { className: 'daily-spin-card daily-spin-' + item.type, key: item.type },
      createElement('div', { className: 'daily-spin-card-icon', 'aria-hidden': 'true' }, item.type === 'gold' ? '👑' : item.type === 'regular' ? '💎' : '🎁'),
      createElement('div', { className: 'daily-spin-card-copy' },
        createElement('strong', null, label),
        createElement('span', null, cost),
        createElement('small', null, t('World Points') + ' + ' + t('GEMS'))
      ),
      createElement('div', { className: 'daily-spin-card-action' },
        createElement('small', null, status),
        createElement('button', { type: 'button', className: 'buy-button', disabled: !item.available, 'data-daily-spin': item.type, onClick: () => handleDailySpin(item.type) }, item.used ? t('CLAIMED') : t('Spin'))
      )
    );
  });
  dailySpinRoot.render(createElement('div', { className: 'daily-spin-backdrop', role: 'presentation', onMouseDown: event => { if (event.target === event.currentTarget) closeDailySpin(); } },
    createElement('section', { className: 'daily-spin-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'daily-spin-title' },
      createElement('header', { className: 'daily-spin-heading' },
        createElement('div', null, createElement('span', { className: 'kicker' }, t('Daily objectives')), createElement('h2', { id: 'daily-spin-title' }, t('Daily Spin'))),
        createElement('button', { type: 'button', className: 'daily-spin-close', 'aria-label': t('Close'), onClick: closeDailySpin }, '×')
      ),
      createElement('p', { className: 'daily-spin-description' }, t('RESET EVERY DAY')),
      createElement('div', { className: 'daily-spin-cards' }, ...cards),
      summary.pending ? createElement('section', { className: 'daily-spin-reveal', role: 'status', 'aria-live': 'polite' },
        createElement('div', { className: 'daily-spin-wheel', 'aria-hidden': 'true' }, createElement('span', null, '✦'), createElement('i', null), createElement('b', null, '◆')),
        createElement('span', { className: 'kicker' }, t('READY')),
        createElement('h3', null, t('Spin') + ' ' + t('COMPLETE')),
        createElement('div', { className: 'daily-spin-reward-values' },
          createElement('strong', null, '+' + format(summary.pending.points) + ' ' + t('World Points')),
          createElement('strong', null, '+' + format(summary.pending.gems) + ' ' + t('Gems'))),
        createElement('button', { type: 'button', className: 'buy-button daily-spin-collect', onClick: () => handleDailySpinClaim(summary.pending.type) }, t('CLAIM'))
      ) : null,
      createElement('footer', { className: 'daily-spin-footer' }, t('RESET EVERY DAY'))
    )
  ));
}
function openDailySpin() { dailySpinOpen = true; renderDailySpin(); }
function closeDailySpin() { dailySpinOpen = false; renderDailySpin(); }
function handleDailySpin(type) {
  const result = spinDailyReward(state, type);
  if (!result.ok) {
    toast(result.reason === 'insufficient-gems' ? t('LOCKED') : result.reason === 'claim-pending' ? t('LOCKED') : t('CLAIMED'));
    renderDailySpin();
    return result;
  }
  render();
  renderDailySpin();
  updateDailySpinIndicator();
  void persist();
  return result;
}
function handleDailySpinClaim(type) {
  const result = claimDailySpinReward(state, type);
  if (!result.ok) { toast(t('LOCKED')); return result; }
  render();
  renderDailySpin();
  updateDailySpinIndicator();
  void persist();
  animateGemsToWallet(result.gems);
  toast('+' + format(result.points) + ' ' + t('World Points') + ' · +' + format(result.gems) + ' ' + t('Gems'));
  return result;
}
$('#daily-spin-open')?.addEventListener('click', openDailySpin);
window.setInterval(updateDailySpinIndicator, 60000);
const quickSearchHost = document.createElement('div');
quickSearchHost.id = 'tc-quick-search-root';
document.body.append(quickSearchHost);
quickSearchRoot = createRoot(quickSearchHost);
function getQuickSearchItems() {
  const pages = [
    ['Home','home','⌂'],['Shop','shop','▤'],['Team','team','♙'],['Worlds','worlds','◎'],
    ['Wishes','wishes','✦'],['Events','events','✧'],['Objectives','objectives','✓'],
    ['Achievements','achievements','◇'],['Save Rank','save-rank','↑'],['Statistics','stats','▥'],
    ['Arcade','minigames','▣'],['Notifications','notifications','♧'],['More','more','＋'],['Settings','settings','⚙']
  ].map(([label,page,icon]) => ({ id:'page-'+page,label:t(label),category:t('Navigation'),page,icon,keywords:label }));
  const generators = GENERATORS.map((item,index) => ({ id:'generator-'+item.id,label:t(item.name),category:t('Generators'),page:'shop',target:'#shop-generators [data-buy="'+index+'"]',icon:'▦',keywords:[item.description,item.id].join(' ') }));
  const ownedCharacterIds = new Set(Object.keys(state?.collection?.characters || {}));
  const characters = CHARACTERS.filter(item => ownedCharacterIds.has(item.id)).map(item => ({ id:'character-'+item.id,label:t(item.name),category:t('Characters'),page:'wishes',icon:item.portrait || '✦',keywords:[item.description,item.role,item.rarity+' star'].join(' ') }));
  const settingsItems = [
    {id:'setting-language',label:t('Interface language'),category:t('Settings'),page:'settings',target:'#language-select',icon:'文'},
    {id:'setting-scale',label:t('Interface scale'),category:t('Settings'),page:'settings',target:'#interface-scale',icon:'↔'},
    {id:'setting-compact',label:t('Compact interface'),category:t('Settings'),page:'settings',target:'#compact-interface',icon:'▤'},
    {id:'setting-motion',label:t('Reduced motion'),category:t('Settings'),page:'settings',target:'#reduced-motion',icon:'◌'},
    {id:'setting-slots',label:t('Save slots'),category:t('Settings'),page:'settings',target:'#open-save-slots',icon:'▣'}
  ];
  return [...pages,...generators,...characters,...settingsItems];
}
function renderQuickSearch() {
  quickSearchRoot.render(createElement(QuickSearchView, {
    open:quickSearchOpen, items:getQuickSearchItems(), t,
    onClose:() => { quickSearchOpen=false; renderQuickSearch(); },
    onNavigate:item => {
      setPage(item.page);
      if (item.target) requestAnimationFrame(() => document.querySelector(item.target)?.scrollIntoView({behavior:settings?.reducedMotion?'auto':'smooth',block:'center'}));
    }
  }));
}
function openQuickSearch() { quickSearchOpen=true; renderQuickSearch(); }
$('#quick-search-open')?.addEventListener('click', openQuickSearch);
window.addEventListener('keydown', event => {
  const typing = event.target?.matches?.('input,textarea,select,[contenteditable="true"]');
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault(); openQuickSearch();
  } else if (event.key === '/' && !typing && !event.altKey && !event.ctrlKey && !event.metaKey) {
    event.preventDefault(); openQuickSearch();
  }
});
function renderCurrencyStore(currency = 'points') {
  const target = $('.currency-store-screen');
  if (!target) return;
  const gemsSelected = currency === 'gems';
  const world = WORLDS.find(item => item.id === state?.worldState?.activeWorldId) || WORLDS[0];
  target.dataset.currency = gemsSelected ? 'gems' : 'points';
  $('#currency-store-title').textContent = t(gemsSelected ? 'Gems' : 'World Points');
  $('#currency-store-description').textContent = gemsSelected
    ? t('Choose a Gem bundle for your collection and upgrades.')
    : t('A little boost for your current world.');
  $('#currency-store-balance').textContent = format(gemsSelected ? state?.gems || 0 : state?.points || 0);
  $('#currency-store-world-label').textContent = gemsSelected ? t('Gems') : t(world.currency);
  document.querySelectorAll('[data-store-panel]').forEach(panel => {
    panel.classList.toggle('hidden', panel.dataset.storePanel !== (gemsSelected ? 'gems' : 'points'));
  });
  if (!gemsSelected) {
    const packs = getWorldPointsPackAmounts(state?.perSecond);
    document.querySelectorAll('[data-mock-purchase^="points:"]').forEach(button => {
      const tier = String(button.dataset.mockPurchase).split(':')[1];
      const amount = packs[tier];
      if (!amount) return;
      button.dataset.amount = amount;
      const value = button.closest('.currency-offer')?.querySelector('.currency-offer-copy b');
      if (value) value.textContent = format(amount);
      const label = button.closest('.currency-offer')?.querySelector('.currency-offer-copy small');
      if (label) label.textContent = t(world.currency);
    });
  }
  document.querySelectorAll('[data-mock-purchase]').forEach(button => {
    button.disabled = !isDebugBuild();
  });
}
function openCurrencyStore(currency) {
  renderCurrencyStore(currency);
  setPage('currency-store');
}
function setupAndroidBackNavigation() { return navigationController.setupAndroidBackNavigation(); }


const developerTools = createDeveloperTools({
  $, document, getState: () => state, setState: value => { state = value; },
  getSettings: () => settings, format, awardSaveRankExp, saveRankThreshold,
  render, persist, toast, addNotification, renderNotificationCenter,
  renderAttentionIndicators, checkBundleUpdate, showResourceUpdatePreview, createAnimationLab, performWishes, startWishReveal,
  translate: t, syncAndroidNotificationDelivery, getAndroidNotificationDiagnostics, scheduleAndroidTestNotification: supportsWindowsNotifications() ? scheduleWindowsTestNotification : scheduleAndroidTestNotification,
  createMinigameDevSuite, setMinigameDevLaunch: value => { minigameDevLaunch = value; },
  setPage, createUiTestLab, ARCADE_GAME_IDS, animateGemsToWallet, travelToWorld: worldId => teleportToWorld(worldId),
  GENERATORS, recalculateRate
});
const runDevCommand = raw => developerTools.runDevCommand(raw);
function renderSaveEditor() { return developerTools.renderSaveEditor(); }
function applySaveEditor() { return developerTools.applySaveEditor(); }

const webPlaySync = createWebPlaySync({
  $, Capacitor, BundleUpdater, BUILD_INFO, isDev: import.meta.env.DEV, isLauncherDebugEnabled,
  baseUrl: import.meta.env.BASE_URL, getEventConfig, setDeveloperValue,
  refreshWebCacheStatus, renderDeveloperLogs, checkBundleUpdate, persist,
  toast: message => toast(message), window, document, navigator, location
});
const setupWebPlaySync = () => webPlaySync.setupWebPlaySync();

function applySeasonalExperience() { return seasonalExperience.applySeasonalExperience(); }
function renderEventsPage() { return eventRenderer.renderEventsPage(); }

function renderProfileEditor() { return profileInteractions.renderProfileEditor(); }
function setupProfileEditor() { return profileInteractions.setupProfileEditor(); }
const resourceCleanup = createResourceCleanup({ $, Capacitor, BundleUpdater, window, toast });
const setupResourceStorage = () => resourceCleanup.setupResourceStorage();

function setupSettings() {
  mountStaticReactGroups('.settings-screen > .settings-group');
  setupSettingsInteractions({
    $, document, settings, getLanguages, t, setLanguage, saveSettings,
    setupProfileEditor, setupResourceStorage, refreshResourceStorage: resourceCleanup.refreshResourceStorage, weatherSystem, worlds: WORLDS, getUnlockedWorlds: () => state?.worldState?.unlocked || ['home'], getWorldId: () => state?.worldState?.activeWorldId || 'home',
    renderCategoryMenu: model => { const target = $('.settings-category-menu'); if (!target) return; settingsCategoryRoot ||= createRoot(target); settingsCategoryRoot.render(createElement(SettingsCategoryMenuView, model)); },
    ambientWorld, applySeasonalExperience,
    setTapPulse: value => { tapPulse = value; },
    getCoreVisual: () => coreVisual, getPixi: () => pixi, performanceManager,
    renderLive, drawStage, playSoundTest,
    getWorldId: () => state?.worldState?.activeWorldId || 'home', getPage: () => currentPage || 'home'
  });
}

async function setupStage() { return stageController.setupStage(); }
function drawStage() { return stageController.drawStage(); }

const { playUISound, playSoundTest, playWishSound, playPurchaseTone, setupUISoundscape, playTapSfx } = createUISoundscape();
function doTap(tapSoundProgress = 0) {
  // Keep the critical input path synchronous and tiny: update the model, paint
  // the live HUD, then let IndexedDB persistence happen after the tap burst.
  playTapSfx(tapSoundProgress);
  const before = new Set(state.achievements || []);
  const earned = click(state);
  recordObjectiveProgress(state, 'taps', 1);
  updateObjectivesIndicator();
  const unlocked = (state.achievements || []).filter(id => !before.has(id));
  if (unlocked.length) window.dispatchEvent(new CustomEvent('achievement-unlocked', { detail: { ids: unlocked } }));

  if (unlocked.length) render();
  else renderLive();

  showTapFeedback(earned);
  stageController.emitTapParticles();
  tapPulse = settings.reducedMotion ? 0 : 1;
  const button = $('#tap-button');
  button?.classList.remove('pressed');
  if (button) requestAnimationFrame(() => button.classList.add('pressed'));
  schedulePersist();

  if (settings.haptics) {
    void import('@capacitor/haptics')
      .then(({ Haptics }) => Haptics.impact({ style: 'LIGHT' }))
      .catch(() => {});
  }
  if (unlocked.length) {
    toast(unlocked.map(id => { const achievement = ACHIEVEMENTS.find(item => item.id === id); return achievement ? t(achievement.name, achievement.nameValues) : ''; }).filter(Boolean).join(' · '));
  }
}
const startupDiagnostics = window.__TC_STARTUP_DIAGNOSTICS__ = {
  currentStage: 'module initialization',
  startedAt: Date.now(),
  breadcrumbs: [],
  mark(stage) {
    this.currentStage = stage;
    this.breadcrumbs.push({ stage, at: Date.now() - this.startedAt });
    if (this.breadcrumbs.length > 80) this.breadcrumbs.shift();
  },
  capture(kind, error, extra = {}) {
    const detail = {
      kind, stage: this.currentStage, message: error?.message || String(error),
      stack: error?.stack || null, at: new Date().toISOString(),
      breadcrumbs: [...this.breadcrumbs], ...extra
    };
    console.error('[Techy Clicker startup diagnostic]', detail);
    try { localStorage.setItem('tc-last-startup-error', JSON.stringify(detail)); } catch {}
    return detail;
  }
};
window.addEventListener('error', event => {
  startupDiagnostics.capture('window.error', event.error || new Error(event.message || 'Unknown window error'), { filename: event.filename, line: event.lineno, column: event.colno });
});
window.addEventListener('unhandledrejection', event => {
  const reason = event.reason instanceof Error ? event.reason : new Error(String(event.reason));
  startupDiagnostics.capture('unhandledrejection', reason);
});
async function boot() {
  // A downloaded installer APK is only a handoff file. Once main.html launches,
  // remove stale APK update files without delaying gameplay startup.
  const canCleanupTemporaryApkDownloads = Capacitor.isNativePlatform()
    && Capacitor.getPlatform?.() === 'android'
    && Capacitor.isPluginAvailable('BundleUpdater')
    && typeof BundleUpdater.cleanupTemporaryApkDownloads === 'function';
  if (canCleanupTemporaryApkDownloads) {
    void Promise.resolve().then(() => BundleUpdater.cleanupTemporaryApkDownloads()).catch(error => {
      startupDiagnostics.capture('apk.cleanup', error);
    });
  }
  // Resolve APK identity in the background. Native metadata must not delay
  // gameplay initialization or prevent navigation handlers from attaching.
  void resolveLauncherDebugMode();
  startupDiagnostics.mark('initializeGameSession');
  const firstLaunchConfirmed = await initializeGameSession({
    $, window, runFirstLaunchSetup, setStartupStatus, setupResourceDebugLogs,
    installDeveloperLogging, applySeasonalExperience, mountIcons, loadSettings,
    setSettings: value => { settings = value; }, setupNotificationPreferencesInteractions,
    normalizeNotificationPreferences, supportsAndroidNotifications, supportsWindowsNotifications,
    enableAndroidNotifications, disableAndroidNotifications, saveSettings,
    syncAndroidNotificationDelivery, App, getAndroidNotificationPermission,
    toast, initI18n, loadSave, loadSaveSession, setState: value => { state = value; },
    setActiveSaveSlotId: value => { activeSaveSlotId = value; },
    normalizeCollection, claimStarterCharacter, applyWorldTheme,
    syncContextualNotifications, renderAttentionIndicators,
    baseUrl: import.meta.env.BASE_URL, document, Assets,
    setProcessorTexture: value => { processorTexture = value; },
    generators: GENERATORS, normalizeTeamState, recalculateRate, persist,
    applyOfflineProgress: save => applyOfflineProgress(save, Date.now(), getSeasonalProductionMultiplier()), translate: t, format
  });

  // Retry after profile/session initialization in case the native plugin bridge
  // was not ready during the first, non-blocking debug-channel probe.
  void resolveLauncherDebugMode();

  const objectiveInit = ensureObjectives(state);
  ensureDailySpins(state);
  updateDailySpinIndicator();
  if (objectiveInit.changed) await persist();
  updateObjectivesIndicator();

  startupDiagnostics.mark('ambientWorld.start');
  ambientWorld.start();

  // Render and bind the core game before revealing it. Optional storage, audio,
  // update and Web Play services must never prevent navigation or the developer menu.
  setStartupStatus('Preparing your game screen…');
  startupDiagnostics.mark('first game render');
  render();
  renderHomeQuickBar();
  // The local game engine and first UI render succeeded. Only now may a
  // previously calculated offline-earnings summary be shown.
  const preparePendingOfflineSummary = window.__TC_PENDING_OFFLINE_SUMMARY__;
  delete window.__TC_PENDING_OFFLINE_SUMMARY__;
  const showPendingOfflineSummary = () => {
    preparePendingOfflineSummary?.();
    const model = window.__TC_PENDING_OFFLINE_RECAP__;
    delete window.__TC_PENDING_OFFLINE_RECAP__;
    if (!model) return;
    const seconds = Math.max(0, Math.floor(Number(model.awayElapsed) || 0));
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const duration = [days ? days + ' ' + t(days === 1 ? 'day' : 'days') : '', hours ? hours + ' ' + t('hours') : '', (!days && !hours) ? Math.max(1, minutes) + ' ' + t('minutes') : ''].filter(Boolean).join(' ');
    const awayLabel = t('You were away for {duration}.').replace('{duration}', duration);
    const host = document.createElement('div');
    host.id = 'tc-return-recap-root';
    document.body.append(host);
    const root = createRoot(host);
    const close = () => { root.unmount(); host.remove(); };
    root.render(createElement(ReturningPlayerRecapView, {
      summary:model.summary, awayLabel, returning:model.returning, format, t, onClose:close
    }));
  };
  const showAnnualGreeting = async () => {
    const now = new Date();
    const year = now.getFullYear();
    const easterSunday = currentYear => {
      const a = currentYear % 19, b = Math.floor(currentYear / 100), c = currentYear % 100;
      const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
      const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
      const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
      const m = Math.floor((a + 11 * h + 22 * l) / 451);
      const month = Math.floor((h + l - 7 * m + 114) / 31);
      return new Date(currentYear, month - 1, ((h + l - 7 * m + 114) % 31) + 1);
    };
    const easter = easterSunday(year);
    const events = [
      { id: 'newyear', month: 0, day: 1, icon: '🎆', title: 'Happy New Year!', message: 'A fresh year, a fresh save of memories, and another chance to build something wonderful. Thank you for growing with Techy Clicker!' },
      { id: 'valentine', month: 1, day: 14, icon: '💗', title: 'Happy Valentine’s Day!', message: 'A little reminder that the best things grow when we share them. Thanks for being part of this little corner of the internet!' },
      { id: 'easter', month: easter.getMonth(), day: easter.getDate(), icon: '🐣', title: 'Happy Easter!', message: 'Wishing you a bright day, a peaceful break, and a few lovely surprises along the way. Thanks for playing Techy Clicker!' },
      { id: 'halloween', month: 9, day: 31, icon: '🎃', title: 'Happy Halloween!', message: 'May your night be full of cozy lights, silly scares, and treats worth collecting. Thanks for spending a little of your spooky season here!' },
      { id: 'anniversary', month: 11, day: 6, icon: '🎂', title: 'Happy Techy Clicker Anniversary!', message: 'Another year of taps, ideas, fixes, and tiny victories. This project keeps growing because you are here. Thank you for being part of it!' },
      { id: 'christmas', month: 11, day: 25, icon: '🎄', title: 'Merry Christmas!', message: 'May your progress get stronger, and may our family keep growing together. Thank you for being part of Techy Clicker!' }
    ];
    const event = events.find(item => now.getMonth() === item.month && now.getDate() === item.day);
    if (!event) { showPendingOfflineSummary?.(); return; }
    const key = event.id === 'christmas' ? 'christmasGreeting-' + year : 'annualGreeting-' + event.id + '-' + year;
    const legacyKey = event.id === 'christmas' ? 'techy-clicker-christmas-greeting-' + year : null;
    try {
      // All yearly greeting flags live in the same JS-managed settings.json preferences record.
      if (settings?.[key] === 'shown') { showPendingOfflineSummary?.(); return; }
      if (legacyKey && localStorage.getItem(legacyKey) === 'shown') {
        settings[key] = 'shown';
        await saveSettings(settings);
        localStorage.removeItem(legacyKey);
        showPendingOfflineSummary?.();
        return;
      }
      settings[key] = 'shown';
      await saveSettings(settings);
    } catch (error) {
      console.warn('[SETTINGS] Annual greeting state could not be saved; skipping one-time greeting.', error);
      showPendingOfflineSummary?.();
      return;
    }
    const overlay = document.createElement('div');
    overlay.className = 'christmas-greeting-overlay';
    overlay.setAttribute('role', 'presentation');
    const dialog = document.createElement('section');
    dialog.className = 'christmas-greeting-card';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'annual-greeting-title');
    const icon = document.createElement('div');
    icon.className = 'christmas-greeting-icon';
    icon.textContent = event.icon;
    const eyebrow = document.createElement('p');
    eyebrow.className = 'christmas-greeting-eyebrow';
    eyebrow.textContent = t('A LITTLE HOLIDAY MESSAGE');
    const title = document.createElement('h2');
    title.id = 'annual-greeting-title';
    title.textContent = t(event.title);
    const message = document.createElement('p');
    message.className = 'christmas-greeting-message';
    message.textContent = t(event.message);
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'christmas-greeting-continue';
    close.textContent = t('LET’S PLAY');
    const finish = () => { overlay.remove(); showPendingOfflineSummary?.(); };
    close.addEventListener('click', finish, { once: true });
    overlay.addEventListener('click', event => { if (event.target === overlay) finish(); });
    dialog.append(icon, eyebrow, title, message, close);
    overlay.append(dialog);
    document.body.append(overlay);
    close.focus();
  };
  // A fresh setup session stays quiet. Leave the yearly greeting unclaimed so
  // it can welcome the player on the next normal app launch.
  if (firstLaunchConfirmed) showPendingOfflineSummary?.();
  else void showAnnualGreeting();
  startupDiagnostics.mark('setupUISoundscape');
  setupUISoundscape();
  bindGameplayInteractions({
  document, window, $, getState: () => state, getMailFilter: () => activeMailFilter,
  setMailFilter: value => { activeMailFilter = value; }, getActiveWishReveal: wishCinematic.getActiveWishReveal,
  claimNotificationRewards, claimAllNotificationRewards, awardSaveRankExp, render, renderLive, schedulePersist,
  renderNotificationCenter, renderAttentionIndicators, persist, animateGemsToWallet,
  toast, getNotifications, markNotificationRead, syncAndroidNotificationDelivery,
  openCurrencyStore, renderCurrencyStore, isDebugBuild,
  revealNextWish, showWishSummary, closeWishReveal, dismissNotification,
  snoozeNotification, setPage, claimStarterCharacter, setActiveCharacter,
  recalculateRate, t, WISH_TEN_COST, WISH_COST, format, performWishes:performCombinedWishes,
  evaluateAchievements, renderWishes, startWishReveal, upgradeCharacter,
  claimAchievementReward, achievements: ACHIEVEMENTS, claimBetaReward, advanceNarrativeEvent, claimNarrativeEventReward, buyNarrativeEventItem, addNotification, renderEventsPage,
  teamRenderer, renderTeam, restEmployee, hireEmployee, upgradeEmployee, getTeamPresets, saveTeamPreset, applyTeamPreset, renameTeamPreset, deleteTeamPreset,
  animatePurchase, expandTeam, buyGemShopItem, buyGenerator, buyGeneratorUpgrade, buyCoreUpgrade,
  buyTapUpgrade, getPrestigeSaveRankExp, getPrestigeRequirement, prestige,
  recordObjectiveProgress: (target, action, amount) => { recordObjectiveProgress(target, action, amount); updateObjectivesIndicator(); },
  claimObjective, claimObjectiveLevel, claimObjectivePaidLevel, claimAllObjectives, buyObjectivePass, claimWishCardGoal, teleportToWorld,
  playPurchaseTone
});
  startupDiagnostics.mark('setupSettings');
  setupSettings();
  const nimmyTutorial = createNimmyTutorial({ document, window, setPage, t });
  nimmyTutorial.mount();
  const nimmyPet = createNimmyPet({ document, window, t });
  nimmyPet.mount();
  encyclopediaRenderer.render();
  // Allow the browser to paint the completed home screen before fading the cover.
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  startupDiagnostics.mark('hideStartupCover and navigation setup');
  hideStartupCover();
  if (firstLaunchConfirmed && getNimmyTutorialPreference()) requestAnimationFrame(() => nimmyTutorial.start({ fromSetup: true }));
  setupAndroidBackNavigation();
  addAndroidNotificationActionListener(async extra => {
    const page = ['home','shop','team','more','events','minigames','achievements','wishes','objectives'].includes(extra.actionPage) ? extra.actionPage : 'notifications';
    const notice = state.notifications?.find(item => item.id === extra.notificationId);
    if (notice) markNotificationRead(state, notice.id);
    await persist();
    void syncAndroidNotificationDelivery();
    setPage(page);
    renderNotificationCenter();
    renderAttentionIndicators();
  });

  renderMoreMenu();
  mountChromeInstallPromo();
  // Mount static presentation before shell listeners attach to their existing IDs.
  mountStaticReactGroups('.about-screen > .settings-group');
  mountStaticReactGroups('.developer-screen > .developer-menu', '#dev-logs-react-root');
  const devUiTestLabRoot = createRoot($('#dev-ui-test-lab-root'));
  devUiTestLabRoot.render(createElement(DevUITestLabView));
  const resourceDiagnosticsToggle = $('#dev-show-download-diagnostics');
  if (resourceDiagnosticsToggle) {
    resourceDiagnosticsToggle.checked = localStorage.getItem(RESOURCE_DIAGNOSTICS_POPUP_KEY) === 'true';
    resourceDiagnosticsToggle.addEventListener('change', () => {
      localStorage.setItem(RESOURCE_DIAGNOSTICS_POPUP_KEY, String(resourceDiagnosticsToggle.checked));
      renderResourceDialog();
    });
  }

  bindShellInteractions({
    $, document, window, setPage, refreshAboutVersions, renderProfileEditor,
    saveEventConfig, applySeasonalExperience, renderEventsPage, checkApkUpdate, downloadApkUpdate, installApkUpdate,
    closeResourceUpdateDialog, checkBundleUpdate, renderSaveEditor, applySaveEditor,
    runDevCommand, devLogs, renderDeveloperLogs,
    openDevFileExplorer, renderEventCalendar
  });

  bindTapInteraction({ $, doTap });

  startupDiagnostics.mark('startGameLoop');
  startGameLoop({
    state, tick, getSeasonalProductionMultiplier, document, window, $,
    getEventConfig, recordEventPlaytime, renderEventsPage, render, persist, syncContextualNotifications,
    renderLive, drawStage, recordProductionHistory, syncAndroidNotificationDelivery, getPerformanceProfile: () => performanceManager.getProfile()
  });

  startupDiagnostics.mark('startOptionalServices');
  startOptionalServices({
    setupStage, emitLauncherLog, setupWebPlaySync, setupExtraManagers,
    persist, setPage, Capacitor, BundleUpdater, setupNativeUpdates,
    firstLaunchConfirmed,
    onSaveSlots: model => { const target = $('#save-slot-list'); if (!target) return; saveSlotsRoot ||= createRoot(target); saveSlotsRoot.render(createElement(SaveSlotsView, model)); },
    onMusicTracks: model => { const target = $('#music-track-list'); if (target) { musicTracksRoot ||= createRoot(target); musicTracksRoot.render(createElement(MusicTrackListView, model)); } const controls = $('#music-controls-react-root'); if (controls) { musicControlsRoot ||= createRoot(controls); flushSync(() => musicControlsRoot.render(createElement(MusicControlsView, model))); } }
  });
  try {
    const updatePreferences = JSON.parse(localStorage.getItem('techy-clicker-update-preferences') || '{}');
    if (updatePreferences.autoAppCheck && Capacitor.isNativePlatform()) {
      void checkApkUpdate();
    }
  } catch {}

}
boot().catch(error => {
  startupDiagnostics.capture('boot.catch', error);
  showStartupFailure(error);
});
