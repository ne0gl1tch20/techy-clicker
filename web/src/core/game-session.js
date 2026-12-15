import { currencyStateValue, toCurrencyBigInt } from './bigint-currency.js';
// Loads the local player session and normalizes it before the game UI is mounted.
export async function initializeGameSession({
  $, window, runFirstLaunchSetup, setStartupStatus, setupResourceDebugLogs,
  installDeveloperLogging, applySeasonalExperience, mountIcons, loadSettings,
  setSettings, setupNotificationPreferencesInteractions,
  normalizeNotificationPreferences, supportsAndroidNotifications,
  enableAndroidNotifications, disableAndroidNotifications, saveSettings,
  syncAndroidNotificationDelivery, App, getAndroidNotificationPermission,
  toast, initI18n, loadSave, loadSaveSession, setState, setActiveSaveSlotId, normalizeCollection,
  claimStarterCharacter, applyWorldTheme, syncContextualNotifications,
  renderAttentionIndicators, baseUrl, document, Assets, setProcessorTexture,
  generators, normalizeTeamState, recalculateRate, persist,
  applyOfflineProgress, translate, format
}) {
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
  const settings = await loadSettings();
  setSettings(settings);
  setupNotificationPreferencesInteractions({
    $, settings, normalizeNotificationPreferences, supportsAndroidNotifications,
    window, enableAndroidNotifications, disableAndroidNotifications,
    saveSettings, syncAndroidNotificationDelivery, App,
    getAndroidNotificationPermission, toast
  });
  initI18n(settings.language || 'auto');
  const loaded = loadSaveSession ? await loadSaveSession() : { save: await loadSave(), slotId: null };
  const state = loaded.save;
  setState(state);
  if (loaded.slotId && setActiveSaveSlotId) setActiveSaveSlotId(loaded.slotId);
  if (loaded.unsupportedSlotId) toast('A newer-version save was preserved untouched in another slot. Open it with the app version that created it.');
  // The starter trio is part of the first playable save, not a separate shop card.
  let starterPackGranted = false;
  if (!normalizeCollection(state.collection).starterPackClaimed) {
    starterPackGranted = claimStarterCharacter(state, 'nova').ok;
  }
  applyWorldTheme();
  syncContextualNotifications();
  renderAttentionIndicators();


  try {
    const assetUrl = new URL(`${baseUrl}resources/processor-core.svg`, document.baseURI).href;
    setProcessorTexture(await Assets.load(assetUrl));
  } catch (error) {
    console.warn('Bundled processor art unavailable; using vector fallback.', error);
  }

  state.generatorCounts = Array.from({ length: generators.length }, (_, i) => Math.max(0, Number(state.generatorCounts?.[i]) || 0));
  normalizeTeamState(state);
  state.achievements = Array.isArray(state.achievements) ? state.achievements : [];
  state.permanentDiscountLevel = Number(state.permanentDiscountLevel) || 0;
  state.gems = currencyStateValue(toCurrencyBigInt(state.gems));
  state.gemUpgrades = { tap: 0, income: 0, discount: 0, ...(state.gemUpgrades || {}) };
  for (const key of ['tap', 'income', 'discount']) state.gemUpgrades[key] = Math.max(0, Math.min(5, Math.floor(Number(state.gemUpgrades[key]) || 0)));
  state.permanentClickLevel = Number(state.permanentClickLevel) || 0;
  state.permanentIncomeLevel = Number(state.permanentIncomeLevel) || 0;
  recalculateRate(state);
  if (starterPackGranted) await persist();
  const offline = applyOfflineProgress(state);
  if (offline.earned > 0) toast(translate('Welcome back · +{amount} offline TP', { amount: format(offline.earned) }));


  return firstLaunchConfirmed;
}
