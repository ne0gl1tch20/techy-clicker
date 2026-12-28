import { currencyStateValue, toCurrencyBigInt } from './bigint-currency.js';
// Loads the local player session and normalizes it before the game UI is mounted.
export async function initializeGameSession({
  $, window, runFirstLaunchSetup, setStartupStatus, setupResourceDebugLogs,
  installDeveloperLogging, applySeasonalExperience, mountIcons, loadSettings,
  setSettings, setupNotificationPreferencesInteractions,
  normalizeNotificationPreferences, supportsAndroidNotifications, supportsWindowsNotifications,
  enableAndroidNotifications, disableAndroidNotifications, saveSettings,
  syncAndroidNotificationDelivery, App, getAndroidNotificationPermission,
  toast, initI18n, loadSave, loadSaveSession, setState, setActiveSaveSlotId, normalizeCollection,
  claimStarterCharacter, applyWorldTheme, syncContextualNotifications,
  renderAttentionIndicators, baseUrl, document, Assets, setProcessorTexture,
  generators, normalizeTeamState, recalculateRate, persist,
  applyOfflineProgress, translate, format
}) {
  const markStage = stage => window.__TC_STARTUP_DIAGNOSTICS__?.mark('session: ' + stage);
  markStage('first-launch profile setup');
  window.__TC_STARTUP_GUARD__?.mark('Initializing first-launch profile setup');
  // First-launch HTML must become interactive before any optional WebView storage work.
  const firstLaunchConfirmed = await runFirstLaunchSetup();
  // Keep the HTML startup cover visible while the actual game state and UI load.
  // On first launch, the profile wizard sits above this cover and remains usable.
  setStartupStatus('Loading your player profile…');

  markStage('resource debug setup');
  setupResourceDebugLogs();
  installDeveloperLogging();
  applySeasonalExperience();
  mountIcons();
  markStage('load settings');
  const settings = await loadSettings();
  setSettings(settings);
  setupNotificationPreferencesInteractions({
    $, settings, normalizeNotificationPreferences, supportsAndroidNotifications, supportsWindowsNotifications,
    window, enableAndroidNotifications, disableAndroidNotifications,
    saveSettings, syncAndroidNotificationDelivery, App,
    getAndroidNotificationPermission, toast, translate
  });
  markStage('initialize localization');
  initI18n(settings.language || 'auto');
  markStage('load and normalize save session');
  const loaded = loadSaveSession ? await loadSaveSession() : { save: await loadSave(), slotId: null };
  const state = loaded.save;
  setState(state);
  if (loaded.slotId && setActiveSaveSlotId) setActiveSaveSlotId(loaded.slotId);
  if (loaded.unsupportedSlotId) toast('A newer-version save was preserved untouched in another slot. Open it with the app version that created it.');
  // The starter trio is part of the first playable save, not a separate shop card.
  let starterPackGranted = false;
  markStage('starter character initialization');
  if (!normalizeCollection(state.collection).starterPackClaimed) {
    starterPackGranted = claimStarterCharacter(state, 'nova').ok;
  }
  markStage('apply world theme');
  applyWorldTheme();
  markStage('sync contextual notifications');
  syncContextualNotifications();
  // Native scheduling is optional and must never hold up game startup.
  void Promise.resolve(syncAndroidNotificationDelivery?.()).catch(error => {
    console.warn('Initial Android notification reconciliation failed.', error);
  });
  renderAttentionIndicators();


  markStage('load processor art');
  try {
    const assetUrl = new URL(`${baseUrl}assets/ui/processor-core.svg`, document.baseURI).href;
    setProcessorTexture(await Assets.load(assetUrl));
  } catch (error) {
    console.warn('Bundled processor art unavailable; using vector fallback.', error);
  }

  markStage('normalize generator and team state');
  state.generatorCounts = Array.from({ length: generators.length }, (_, i) => Math.max(0, Number(state.generatorCounts?.[i]) || 0));
  normalizeTeamState(state);
  state.achievements = Array.isArray(state.achievements) ? state.achievements : [];
  state.permanentDiscountLevel = Number(state.permanentDiscountLevel) || 0;
  state.gems = currencyStateValue(toCurrencyBigInt(state.gems));
  state.gemUpgrades = { tap: 0, income: 0, discount: 0, ...(state.gemUpgrades || {}) };
  for (const key of ['tap', 'income', 'discount']) state.gemUpgrades[key] = Math.max(0, Math.min(5, Math.floor(Number(state.gemUpgrades[key]) || 0)));
  state.permanentClickLevel = Number(state.permanentClickLevel) || 0;
  state.permanentIncomeLevel = Number(state.permanentIncomeLevel) || 0;
  markStage('recalculate production rate');
  recalculateRate(state);
  if (starterPackGranted) await persist();
  markStage('apply offline progress');
  const previousLastSeen = Number(state.lastSeen) || Date.now();
  const offline = applyOfflineProgress(state);
  offline.awayElapsed = Math.max(0, (Date.now() - previousLastSeen) / 1000);
  const returning = offline.awayElapsed >= 3 * 24 * 60 * 60;
  if (offline.earned > 0 || returning) {
    // Keep the recap pending until the first successful game render. A multi-day
    // return replaces the ordinary offline summary instead of stacking another popup.
    window.__TC_PENDING_OFFLINE_SUMMARY__ = () => {
      window.__TC_PENDING_OFFLINE_RECAP__ = {
        summary: offline,
        awayElapsed: offline.awayElapsed,
        returning
      };
    };
  }


  markStage('session initialized');
  return firstLaunchConfirmed;
}
