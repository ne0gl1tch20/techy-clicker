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
    $, settings, normalizeNotificationPreferences, supportsAndroidNotifications,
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
    const assetUrl = new URL(`${baseUrl}resources/processor-core.svg`, document.baseURI).href;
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
  const offline = applyOfflineProgress(state);
  if (offline.earned > 0) {
    // Do not cover startup diagnostics or a failed local-engine screen with the
    // offline summary. main.js presents this only after the first game render succeeds.
    window.__TC_PENDING_OFFLINE_SUMMARY__ = () => {
      const overlay = document.createElement('div');
      overlay.className = 'offline-earnings-overlay';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:1000;background:#080d10dd;display:grid;place-items:center;padding:20px';
      const panel = document.createElement('section');
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      panel.setAttribute('aria-labelledby', 'offline-earnings-title');
      panel.style.cssText = 'width:min(100%,440px);max-height:85vh;overflow:auto;background:#171e23;border:1px solid #35434a;border-radius:20px;padding:22px;color:#edf4f2;box-shadow:0 20px 70px #0009';
      const heading = document.createElement('div');
      heading.innerHTML = '<span style="font:10px monospace;letter-spacing:1.4px;color:#91b9b0">SESSION SUMMARY</span><h2 id="offline-earnings-title" style="margin:7px 0 4px;font-size:23px">Welcome back</h2>';
      const minutes = Math.floor(offline.elapsed / 60);
      const duration = minutes >= 60 ? Math.floor(minutes / 60) + 'h ' + (minutes % 60) + 'm' : minutes + 'm';
      const total = document.createElement('p');
      total.style.cssText = 'margin:0 0 18px;color:#74d8c6;font:13px monospace';
      total.textContent = 'Away for ' + duration + ' · +' + format(offline.earned) + ' TP';
      const section = (label) => {
        const title = document.createElement('h3');
        title.textContent = label;
        title.style.cssText = 'font:10px monospace;letter-spacing:1.2px;color:#84959a;margin:18px 0 9px';
        panel.append(title);
      };
      panel.append(heading, total);
      section('PRODUCTION SOURCES');
      if (offline.sources?.length) {
        for (const source of offline.sources) {
          const row = document.createElement('div');
          row.style.cssText = 'display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid #2a363d;font-size:12px';
          const name = document.createElement('span'); name.textContent = source.name;
          const amount = document.createElement('strong'); amount.textContent = '+' + format(source.earned) + ' TP';
          row.append(name, amount); panel.append(row);
        }
      } else {
        const empty = document.createElement('p'); empty.textContent = 'No automated production was active.'; empty.style.color = '#84959a'; panel.append(empty);
      }
      section('ACTIVE BONUSES');
      for (const [name, multiplier] of offline.bonuses || []) {
        const row = document.createElement('div');
        row.style.cssText = 'display:flex;justify-content:space-between;padding:5px 0;font-size:12px;color:#c6d3d0';
        const label = document.createElement('span'); label.textContent = name;
        const value = document.createElement('strong'); value.textContent = '×' + Number(multiplier).toFixed(2);
        row.append(label, value); panel.append(row);
      }
      const close = document.createElement('button');
      close.type = 'button'; close.textContent = 'CONTINUE';
      close.style.cssText = 'width:100%;margin-top:20px;padding:13px;border:1px solid #467e75;border-radius:12px;background:#203c38;color:#74d8c6;font:11px monospace;letter-spacing:1px';
      close.addEventListener('click', () => overlay.remove());
      overlay.addEventListener('click', event => { if (event.target === overlay) overlay.remove(); });
      panel.append(close); overlay.append(panel); document.body.append(overlay); close.focus();
    };
  }


  markStage('session initialized');
  return firstLaunchConfirmed;
}
