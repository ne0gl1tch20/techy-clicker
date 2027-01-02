// Owns preference form initialization, vertical settings tabs and contextual Markdown help.
import { parseMarkdown } from '../core/markdown.js';
import { mountIcons } from '../ui/icons.js';
import { Capacitor } from '@capacitor/core';
import { detectRuntimeEnvironment } from '../core/runtime-environment.js';
import { applyStageWeather } from '../ui/weather-renderer.js';

export function normalizeSettingsSearchText(value) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().trim();
}

export function matchesSettingsSearch(text, query) {
  const normalizedQuery = normalizeSettingsSearchText(query);
  return !normalizedQuery || normalizeSettingsSearchText(text).includes(normalizedQuery);
}

function setupSettingsCategories(document, t, onSystemOpen, renderCategoryMenu) {
  const isChromeRuntime = detectRuntimeEnvironment({
    Capacitor, window: document.defaultView, development: Boolean(import.meta.env?.DEV)
  }).platform === 'chrome';
  if (isChromeRuntime) {
    // Browser storage belongs to Chrome, not the native bootstrap/resource manager.
    ['about-bootstrap-settings', 'about-resource-updates', 'downloaded-game-resources-card', 'delete-all-resources-row']
      .forEach(id => document.getElementById(id)?.classList.add('hidden'));
    const resetDescription = document.getElementById('full-reset-description');
    if (resetDescription) resetDescription.hidden = true;
    const resetButton = document.getElementById('full-app-reset');
    if (resetButton) resetButton.textContent = t('RESET');
  }
  const screen = document.querySelector('.settings-screen');
  if (!screen || screen.querySelector('.settings-category-menu')) return;
  const groups = [...screen.querySelectorAll(':scope > .settings-group')];
  if (!groups.length) return;

  const general = document.createElement('div');
  general.className = 'settings-general-content';
  const menu = document.createElement('div');
  menu.className = 'settings-category-menu settings-group';
  menu.innerHTML = '<h3>' + t('MORE SETTINGS') + '</h3>';

  const definitions = [
    { id: 'notifications', label: t('Notifications'), description: t('Manage in-game alerts, reminders and quiet hours.'), test: /NOTIFICATIONS/i, icon: 'bell' },
    { id: 'weather', label: t('Weather'), description: t('Weather'), test: /WEATHER/i, icon: 'cloud-sun' },
    { id: 'system', label: t('DATA & SYSTEM'), description: t('Review local storage, downloaded resources and system information.'), test: /DATA & SYSTEM/i, icon: 'database' }
  ];
  const panels = new Map();
  const categoryButtons = new Map();
  const detail = document.createElement('section');
  detail.className = 'settings-category-detail hidden';
  detail.setAttribute('aria-live', 'polite');

  definitions.forEach(definition => {
    const panel = document.createElement('div');
    panel.className = 'settings-category-panel hidden';
    panel.id = 'settings-category-' + definition.id;
    panels.set(definition.id, panel);

    const selectCategory = () => {
      general.classList.add('hidden');
      menu.classList.add('hidden');
      detail.classList.remove('hidden');
      detail.replaceChildren();
      const heading = document.createElement('div');
      heading.className = 'page-heading settings-category-heading';
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'text-button';
      back.textContent = t('‹ BACK TO SETTINGS');
      back.addEventListener('click', showGeneral);
      const title = document.createElement('h2');
      title.textContent = definition.label;
      heading.append(back, title);
      detail.append(heading, panel);
      panel.classList.remove('hidden');
      if (definition.id === 'system') onSystemOpen?.();
      detail.scrollTop = 0;
      back.focus();
    };
    categoryButtons.set(definition.id, selectCategory);
    if (!renderCategoryMenu) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'more-action settings-category-action';
      button.setAttribute('aria-controls', panel.id);
      button.innerHTML = '<span class="more-action-icon" data-icon="' + definition.icon + '"></span><span><b></b><small></small></span><span class="more-chevron">›</span>';
      mountIcons(button);
      button.querySelector('b').textContent = definition.label;
      button.querySelector('small').textContent = definition.description;
      button.addEventListener('click', selectCategory);
      menu.append(button);
    }
  });

  function showGeneral() {
    detail.classList.add('hidden');
    detail.replaceChildren();
    general.classList.remove('hidden');
    menu.classList.remove('hidden');
  }

  groups.forEach(group => {
    const heading = group.querySelector('h3')?.textContent || '';
    const definition = definitions.find(item => item.id === 'weather' ? group.classList.contains('weather-settings-group') : item.test.test(heading));
    if (definition) panels.get(definition.id).append(group);
    else general.append(group);
  });

  const searchContainer = document.createElement('div');
  searchContainer.className = 'settings-search';
  const search = document.createElement('input');
  search.type = 'search';
  search.id = 'settings-search-input';
  search.placeholder = t('Search');
  search.setAttribute('aria-label', t('Search'));
  search.autocomplete = 'off';
  search.spellcheck = false;
  searchContainer.append(search);

  const emptyState = document.createElement('p');
  emptyState.className = 'settings-search-empty hidden';
  emptyState.setAttribute('role', 'status');
  emptyState.textContent = t('No results');

  const applySearch = () => {
    const query = search.value;
    if (query && !detail.classList.contains('hidden')) showGeneral();

    let visibleCount = 0;
    groups.forEach(group => {
      const matches = matchesSettingsSearch(group.textContent, query);
      group.classList.toggle('hidden', !matches);
      if (matches) visibleCount++;
    });

    let visibleCategories = 0;
    definitions.forEach(definition => {
      const panel = panels.get(definition.id);
      const matches = matchesSettingsSearch(
        [definition.label, definition.description, panel.textContent].join(' '),
        query
      );
      categoryButtons.get(definition.id)?.classList.toggle('hidden', !matches);
      if (matches) visibleCategories++;
    });

    emptyState.classList.toggle('hidden', !query || visibleCount + visibleCategories > 0);
  };
  search.addEventListener('input', applySearch);

  screen.append(searchContainer, general, menu, emptyState, detail);
  if (renderCategoryMenu) renderCategoryMenu({ definitions: definitions.map(({ id, label, description, icon }) => ({ id, label, description, icon })), onSelect: id => categoryButtons.get(id)?.() });
}
function setupContextualHelp(document, t) {
  if (document.querySelector('.context-help-dialog')) return;
  const dialog = document.createElement('div');
  dialog.className = 'context-help-dialog hidden';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-hidden', 'true');
  dialog.setAttribute('aria-labelledby', 'context-help-title');
  dialog.innerHTML = '<div class="context-help-sheet" role="document"><div class="context-help-heading"><h2 id="context-help-title">' + t('How this works') + '</h2><button type="button" class="context-help-close" aria-label="Close help">×</button></div><div class="context-help-content" tabindex="0"></div></div>';
  document.body.append(dialog);
  const closeButton = dialog.querySelector('.context-help-close');
  const content = dialog.querySelector('.context-help-content');
  let previousFocus = null;
  let closePending = false;
  const finishClose = () => {
    if (!closePending) return;
    closePending = false;
    dialog.classList.add('hidden');
    dialog.setAttribute('aria-hidden', 'true');
    previousFocus?.focus?.();
    previousFocus = null;
  };
  const close = () => {
    if (dialog.classList.contains('hidden') || closePending) return;
    closePending = true;
    dialog.classList.remove('is-open');
    dialog.classList.add('is-closing');
    dialog.addEventListener('transitionend', finishClose, { once: true });
    if (document.documentElement.classList.contains('reduced-motion') || document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches) finishClose();
  };
  closeButton.setAttribute('aria-label', t('Close'));
  closeButton.addEventListener('click', close);
  dialog.addEventListener('click', event => { if (event.target === dialog) close(); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !dialog.classList.contains('hidden')) close();
  });
  // Guides are deliberately opt-in: only major, handpicked cards receive a help control.
  const guideTargets = [['#tap-upgrade','Guide: Tap Upgrade'],['#prestige-card','Guide: Prestige'],['#production-breakdown','Guide: Production Breakdown'],['.wish-banner','Guide: Character Wishes'],['.save-rank-card','Guide: Save Rank'],['.seasonal-event-card','Guide: Seasonal Event'],['.beta-event-card','Guide: Beta Testing Event'],['.ambient-world-settings','Guide: Ambient World'],['.language-settings-group','Guide: Interface Language']];
  const selectors = guideTargets.map(([selector]) => selector).join(',');
  const attach = root => {
    const guide = guideTargets.find(([selector]) => root.matches?.(selector));
    if (guide && !root.querySelector(':scope > .card-help-button')) {
      root.classList.add('card-help-host');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'card-help-button';
      button.textContent = '?';
      button.title = t('About');
      button.setAttribute('aria-label', t('About'));
      button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        const heading = root.querySelector('h1,h2,h3,strong,b')?.textContent?.trim();
        const title = heading ? t(heading) : t('How this works');
        content.innerHTML = parseMarkdown(t(guide[1]));
        content.scrollTop = 0;
        dialog.querySelector('#context-help-title').textContent = title;
        previousFocus = button;
        dialog.classList.remove('hidden', 'is-closing');
        dialog.setAttribute('aria-hidden', 'false');
        requestAnimationFrame(() => {
          dialog.classList.add('is-open');
          closeButton.focus();
        });
      });
      root.append(button);
    }
    root.querySelectorAll?.(selectors).forEach(attach);
  };
  attach(document.body);
  const Observer = document.defaultView?.MutationObserver;
  if (Observer) new Observer(records => records.forEach(record => record.addedNodes.forEach(node => {
    if (node.nodeType === 1) attach(node);
  }))).observe(document.body, { childList: true, subtree: true });
}

export function applyInterfacePreferences(settings, documentRef = document) {
  const scale = Math.min(1.15, Math.max(0.9, Number(settings?.uiScale) || 1));
  documentRef.documentElement.style.setProperty('--tc-ui-scale', scale.toFixed(2));
  documentRef.documentElement.classList.toggle('tc-compact-interface', settings?.compactInterface === true);
  return { scale, compact: settings?.compactInterface === true };
}

export function setupSettingsInteractions({
  $, document, settings, getLanguages, t, setLanguage, saveSettings,
  setupProfileEditor, setupResourceStorage, renderCategoryMenu, ambientWorld, weatherSystem, worlds = [], getUnlockedWorlds = () => ['home'], setTapPulse,
  getCoreVisual, getPixi, renderLive, drawStage, playSoundTest, applySeasonalExperience, performanceManager, getWorldId=()=> 'home', getPage=()=> 'home'
}) {
  setupSettingsCategories(document, t, setupResourceStorage, renderCategoryMenu);
  setupContextualHelp(document, t);
  setupProfileEditor();

    const weatherWorld = $('#weather-settings-world');
    const weatherMode = $('#weather-settings-mode');
    const weatherCondition = $('#weather-settings-condition');
    const weatherEffects = $('#weather-settings-effects');
    const weatherIntensity = $('#weather-settings-intensity');
    const weatherIntensityValue = $('#weather-settings-intensity-value');
    const refreshWeatherStage = () => {
      if (weatherSystem) applyStageWeather(document, weatherSystem.getWeather(getWorldId()), weatherSystem.getConfig());
      ambientWorld?.refresh();
    };
    const refreshWeatherSettings = () => {
      if (!weatherSystem || !weatherWorld) return;
      const unlocked = new Set(getUnlockedWorlds());
      const available = worlds.filter(world => unlocked.has(world.id));
      const selected = available.some(world => world.id === weatherWorld.value) ? weatherWorld.value : (available[0]?.id || 'home');
      weatherWorld.innerHTML = available.map(world => '<option value="' + world.id + '">' + t(world.name) + '</option>').join('');
      weatherWorld.value = selected;
      const config = weatherSystem.getConfig();
      const weather = weatherSystem.getWeather(selected);
      weatherMode.value = weather.mode;
      weatherCondition.innerHTML = weatherSystem.getOptions(selected).map(item => '<option value="' + item.id + '">' + item.icon + ' ' + t(item.name) + '</option>').join('');
      weatherCondition.value = weather.id;
      weatherCondition.disabled = weatherMode.value !== 'manual';
      weatherEffects.checked = config.effectsEnabled;
      weatherIntensity.value = String(Math.round(config.intensity * 100));
      weatherIntensityValue.textContent = weatherIntensity.value + '%';
    };
    refreshWeatherSettings();
    weatherWorld?.addEventListener('change', refreshWeatherSettings);
    weatherMode?.addEventListener('change', () => {
      if (!weatherSystem) return;
      const worldId = weatherWorld.value;
      const current = weatherSystem.getWeather(worldId);
      weatherSystem.setOverride(worldId, weatherMode.value === 'auto' ? 'auto' : current.id);
      weatherCondition.disabled = weatherMode.value !== 'manual';
      refreshWeatherSettings();
      refreshWeatherStage();
    });
    weatherCondition?.addEventListener('change', () => {
      weatherSystem?.setOverride(weatherWorld.value, weatherCondition.value);
      refreshWeatherStage();
    });
    weatherEffects?.addEventListener('change', () => {
      weatherSystem?.setPreferences({ effectsEnabled: weatherEffects.checked });
      refreshWeatherStage();
    });
    weatherIntensity?.addEventListener('input', () => {
      weatherSystem?.setPreferences({ intensity: Number(weatherIntensity.value) / 100 });
      if (weatherIntensityValue) weatherIntensityValue.textContent = weatherIntensity.value + '%';
      refreshWeatherStage();
    });

    const languageSelect = $('#language-select');
    if (languageSelect) {
      languageSelect.innerHTML = '<option value="auto">' + t('Default') + '</option>' +
        getLanguages().map(({ code, nativeName }) => '<option value="' + code + '">' + nativeName + '</option>').join('');
      languageSelect.value = settings.language || 'auto';
      languageSelect.addEventListener('change', async () => {
        settings.language = languageSelect.value;
        setLanguage(settings.language);
        await saveSettings(settings);
      });
    }
    applyInterfacePreferences(settings, document);
    const interfaceScale = $('#interface-scale');
    const interfaceScaleValue = $('#interface-scale-value');
    if (interfaceScale) {
      interfaceScale.value = String(Math.min(1.15, Math.max(0.9, Number(settings.uiScale) || 1)));
      const updateScaleLabel = () => { if (interfaceScaleValue) interfaceScaleValue.textContent = Math.round(Number(interfaceScale.value) * 100) + '%'; };
      updateScaleLabel();
      interfaceScale.addEventListener('input', () => {
        settings.uiScale = Number(interfaceScale.value);
        applyInterfacePreferences(settings, document);
        updateScaleLabel();
      });
      interfaceScale.addEventListener('change', () => { void saveSettings(settings); });
    }
    const compactInterface = $('#compact-interface');
    if (compactInterface) {
      compactInterface.checked = settings.compactInterface === true;
      compactInterface.addEventListener('change', () => {
        settings.compactInterface = compactInterface.checked;
        applyInterfacePreferences(settings, document);
        void saveSettings(settings);
      });
    }
    const soundTestValue = $('#sound-test-value');
    const updateSoundTestValue = value => {
      const normalized = ((Number(value) % 17) + 17) % 17;
      if (soundTestValue) soundTestValue.textContent = normalized.toString(16).toUpperCase().padStart(2, '0');
      return normalized;
    };
    let soundTestCode = 0;
    $('#sound-test-prev')?.addEventListener('click', () => { soundTestCode = updateSoundTestValue(soundTestCode - 1); });
    $('#sound-test-next')?.addEventListener('click', () => { soundTestCode = updateSoundTestValue(soundTestCode + 1); });
    $('#sound-test-play')?.addEventListener('click', () => playSoundTest?.(soundTestCode));
    const ambientSettings = document.querySelector('.ambient-world-settings');
    if (ambientSettings && !$('#ambient-preview-open')) {
      const previewButton = document.createElement('button');
      previewButton.type = 'button';
      previewButton.id = 'ambient-preview-open';
      previewButton.className = 'buy-button ambient-preview-open';
      previewButton.textContent = t('PREVIEW');
      ambientSettings.append(previewButton);
    }
    if (!$('#ambient-preview-backdrop')) {
      const backdrop = document.createElement('section');
      backdrop.id = 'ambient-preview-backdrop';
      backdrop.className = 'ambient-preview-backdrop hidden';
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');
      backdrop.setAttribute('aria-labelledby', 'ambient-preview-title');
      backdrop.innerHTML = `<div class="ambient-preview-toolbar"><div><span class="kicker">${t('3D ENVIRONMENT')}</span><h2 id="ambient-preview-title">${t('Background Preview')}</h2><p>${t('Preview scenes without teleporting or changing your save.')}</p></div><div class="ambient-preview-selects"><label>${t('WORLD')}<select id="ambient-preview-world"><option value="home">${t('Techy World')}</option><option value="candy">${t('Candy World')}</option><option value="cosmic">${t('Cosmic World')}</option></select></label><label>${t('SCENE')}<select id="ambient-preview-page"><option value="home">${t('Home · Sky')}</option><option value="shop">${t('Shop')}</option><option value="team">${t('Team')}</option><option value="worlds">${t('Worlds · Portal')}</option><option value="achievements">${t('Achievements')}</option><option value="save-rank">${t('Save Rank')}</option><option value="wishes">${t('Wishes')}</option><option value="events">${t('Events')}</option><option value="notifications">${t('Mailbox')}</option><option value="stats">${t('Statistics')}</option><option value="more">${t('More')}</option><option value="settings">${t('Settings')}</option><option value="minigames">${t('Minigames')}</option><option value="music">${t('Music Studio')}</option><option value="profile">${t('Profile')}</option><option value="slots">${t('Save Slots')}</option><option value="changelog">${t('Changelog')}</option><option value="about">${t('About')}</option><option value="licenses">${t('Licenses')}</option><option value="developer">${t('Developer')}</option></select></label></div><div class="ambient-preview-actions"><button type="button" class="buy-button" id="ambient-preview-clean">${t('CLEAN VIEW')}</button><button type="button" class="text-button" id="ambient-preview-close">${t('CLOSE PREVIEW')}</button></div></div><button type="button" id="ambient-preview-exit-clean" class="ambient-preview-exit-clean hidden">${t('EXIT CLEAN VIEW')}</button>`;
      document.body.append(backdrop);
      const worldSelect = $('#ambient-preview-world'), pageSelect = $('#ambient-preview-page');
      const applyPreview = () => ambientWorld?.setPreview({ worldId: worldSelect.value, page: pageSelect.value });
      const openPreview = () => {
        worldSelect.value = getWorldId() || 'home';
        pageSelect.value = ['home','shop','team','worlds','achievements','save-rank','wishes','events','notifications','stats','more','settings','minigames','music','profile','slots','changelog','about','licenses','developer'].includes(getPage()) ? getPage() : 'home';
        backdrop.classList.remove('hidden');
        document.body.classList.add('ambient-preview-open');
        backdrop.classList.remove('is-clean');
        $('#ambient-preview-exit-clean')?.classList.add('hidden');
        applyPreview();
        $('#ambient-preview-close')?.focus();
      };
      const closePreview = () => {
        backdrop.classList.add('hidden');
        backdrop.classList.remove('is-clean');
        document.body.classList.remove('ambient-preview-open','ambient-preview-clean');
        ambientWorld?.clearPreview();
      };
      $('#ambient-preview-open')?.addEventListener('click', openPreview);
      worldSelect.addEventListener('change', applyPreview);
      pageSelect.addEventListener('change', applyPreview);
      $('#ambient-preview-clean')?.addEventListener('click', () => {
        backdrop.classList.add('is-clean');
        document.body.classList.add('ambient-preview-clean');
        $('#ambient-preview-exit-clean')?.classList.remove('hidden');
      });
      $('#ambient-preview-exit-clean')?.addEventListener('click', () => {
        backdrop.classList.remove('is-clean');
        document.body.classList.remove('ambient-preview-clean');
      });
      $('#ambient-preview-close')?.addEventListener('click', closePreview);
      backdrop.addEventListener('click', event => { if (event.target === backdrop) closePreview(); });
      document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !backdrop.classList.contains('hidden')) closePreview();
      });
    }
    const ambientEnabled = $('#ambient-world-enabled');
    const ambientTimeMode = $('#ambient-time-mode');
    const ambientManualTime = $('#ambient-manual-time');
    if (ambientEnabled) {
      ambientEnabled.checked = settings.ambientEnabled !== false;
      ambientEnabled.addEventListener('change', async () => {
        settings.ambientEnabled = ambientEnabled.checked;
        await saveSettings(settings);
        ambientWorld?.refresh();
      });
    }
    if (ambientTimeMode) {
      ambientTimeMode.value = settings.ambientTimeMode === 'manual' ? 'manual' : 'device';
      ambientTimeMode.addEventListener('change', async () => {
        settings.ambientTimeMode = ambientTimeMode.value === 'manual' ? 'manual' : 'device';
        if (ambientManualTime) ambientManualTime.disabled = settings.ambientTimeMode !== 'manual';
        await saveSettings(settings);
        ambientWorld?.refresh();
      });
    }
    if (ambientManualTime) {
      ambientManualTime.value = /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(settings.ambientManualTime || '') ? settings.ambientManualTime : '12:00';
      ambientManualTime.disabled = settings.ambientTimeMode !== 'manual';
      ambientManualTime.addEventListener('change', async () => {
        if (/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(ambientManualTime.value)) {
          settings.ambientManualTime = ambientManualTime.value;
          await saveSettings(settings);
          ambientWorld?.refresh();
        }
      });
    }

    const adaptivePerformance = $('#adaptive-performance');
    const performanceSummary = $('#performance-monitor-summary');
    if (adaptivePerformance) {
      adaptivePerformance.checked = settings.adaptivePerformance !== false;
      adaptivePerformance.addEventListener('change', async () => {
        settings.adaptivePerformance = adaptivePerformance.checked;
        await saveSettings(settings);
        performanceManager?.setAdaptiveEnabled(adaptivePerformance.checked);
        if (performanceSummary) updatePerformanceSummary();
      });
    }
    const updatePerformanceSummary = () => {
      if (!performanceSummary || !performanceManager) return;
      const metrics = performanceManager.getSnapshot();
      const tier = metrics.tier === 'economy' ? 'economy' : metrics.tier === 'high' ? 'high' : 'balanced';
      const tierLabel = t(tier === 'economy' ? 'POWER SAVER' : tier === 'high' ? 'HIGH PERFORMANCE' : 'BALANCED');
      let panel = document.getElementById('performance-monitor-summary') || performanceSummary;
      if (panel.tagName !== 'DIV' || !panel.classList.contains('performance-status-panel')) {
        panel = document.createElement('div');
        panel.id = 'performance-monitor-summary';
        panel.className = 'performance-status-panel';
        panel.setAttribute('role', 'status');
        panel.setAttribute('aria-live', 'polite');
        performanceSummary.replaceWith(panel);
      }
      if (!document.getElementById('performance-status-styles')) {
        const style = document.createElement('style');
        style.id = 'performance-status-styles';
        style.textContent = `
          .performance-status-panel{display:grid;gap:9px;margin:12px 0 2px;padding:11px;border:1px solid var(--border-color,rgba(150,170,210,.16));border-radius:14px;background:linear-gradient(145deg,rgba(95,115,155,.09),rgba(35,45,70,.13));}
          .performance-status-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}
          .performance-status-caption{font-size:9px;font-weight:800;letter-spacing:.13em;color:var(--text-muted,#8994aa)}
          .performance-tier-pill{display:inline-flex;align-items:center;gap:6px;padding:5px 8px;border:1px solid rgba(130,160,210,.2);border-radius:999px;background:rgba(110,140,195,.12);font-size:9px;font-weight:900;letter-spacing:.06em;white-space:nowrap}
          .performance-tier-pill:before{content:"";width:6px;height:6px;border-radius:50%;background:var(--performance-dot,#8ba9dc);box-shadow:0 0 8px var(--performance-dot,#8ba9dc)}
          .performance-tier-pill[data-tier="economy"]{--performance-dot:#e6ae58;background:rgba(230,174,88,.1);border-color:rgba(230,174,88,.24)}
          .performance-tier-pill[data-tier="high"]{--performance-dot:#65d6a1;background:rgba(101,214,161,.1);border-color:rgba(101,214,161,.24)}
          .performance-metric-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
          .performance-metric{display:flex;align-items:center;gap:8px;min-width:0;padding:8px 9px;border:1px solid rgba(140,160,195,.12);border-radius:10px;background:rgba(120,140,180,.055)}
          .performance-metric-icon{display:grid;place-items:center;flex:0 0 25px;width:25px;height:25px;border-radius:8px;background:rgba(130,155,205,.11);color:var(--text-secondary,#b5c1d5);font-size:10px;font-weight:900}
          .performance-metric-copy{display:grid;gap:2px;min-width:0}
          .performance-metric-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--text-muted,#8994aa);font-size:9px;font-weight:700}
          .performance-metric-value{color:var(--text-primary,#eef2fb);font-size:12px;font-weight:850;font-variant-numeric:tabular-nums;line-height:1.1}
          .performance-metric[data-tone="warning"] .performance-metric-icon{color:#e6ae58;background:rgba(230,174,88,.12)}
          .performance-metric[data-tone="critical"] .performance-metric-icon{color:#f17e83;background:rgba(241,126,131,.12)}
          .performance-status-empty{color:var(--text-muted,#8994aa);font-size:11px}
          @media(min-width:520px){.performance-metric-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
          @media(max-width:350px){.performance-metric-grid{grid-template-columns:1fr}}
        `;
        document.head.append(style);
      }
      const heading = document.createElement('div');
      heading.className = 'performance-status-heading';
      const caption = document.createElement('span');
      caption.className = 'performance-status-caption';
      caption.textContent = 'LIVE';
      const pill = document.createElement('span');
      pill.className = 'performance-tier-pill';
      pill.dataset.tier = tier;
      pill.textContent = tierLabel;
      heading.append(caption, pill);
      const grid = document.createElement('div');
      grid.className = 'performance-metric-grid';
      const definitions = [
        { key:'appCpuPercent', label:'APP CPU', icon:'CPU', format:v=>Math.round(v)+'%', tone:v=>v>=65?'critical':v>=40?'warning':'' },
        { key:'batteryTemperatureC', label:'BATTERY TEMP', icon:'TEMP', format:v=>v.toFixed(1)+'°C', tone:v=>v>=42?'critical':v>=39?'warning':'' },
        { key:'thermalStatus', label:'THERMAL', icon:'HEAT', format:v=>Math.round(v)+'/6', tone:v=>v>=4?'critical':v>=3?'warning':'' , valid:v=>v>=0},
        { key:'batteryLevel', label:'BATTERY', icon:'BAT', format:v=>Math.round(v*100)+'%', tone:v=>v<=.15?'critical':v<=.25?'warning':'' },
        { key:'estimatedFps', label:'DISPLAY FPS', icon:'FPS', format:v=>Math.round(v)+' FPS', tone:v=>v<20?'critical':v<26?'warning':'' },
        { key:'memoryAvailablePercent', label:'FREE RAM', icon:'RAM', format:v=>Math.round(v)+'%', tone:v=>v<=8?'critical':v<=15?'warning':'' },
        { key:'longTaskAverageMs', label:'MAIN THREAD', icon:'TASK', format:v=>Math.round(v)+' ms', tone:v=>v>=120?'critical':v>=65?'warning':'' , valid:v=>v>0}
      ];
      let count = 0;
      for (const item of definitions) {
        const value = metrics[item.key];
        if (!Number.isFinite(value) || (item.valid && !item.valid(value))) continue;
        count++;
        const chip = document.createElement('div');
        chip.className = 'performance-metric';
        chip.dataset.tone = item.tone(value);
        const icon = document.createElement('span');
        icon.className = 'performance-metric-icon';
        icon.textContent = item.icon;
        const copy = document.createElement('span');
        copy.className = 'performance-metric-copy';
        const label = document.createElement('span');
        label.className = 'performance-metric-label';
        label.textContent = item.label;
        const result = document.createElement('strong');
        result.className = 'performance-metric-value';
        result.textContent = item.format(value);
        copy.append(label, result);
        chip.append(icon, copy);
        grid.append(chip);
      }
      panel.replaceChildren(heading);
      if (count) panel.append(grid);
      else {
        const empty = document.createElement('span');
        empty.className = 'performance-status-empty';
        empty.textContent = 'Waiting for metrics…';
        panel.append(empty);
      }
    };
    updatePerformanceSummary();
    window.addEventListener('techy-performance-metrics', updatePerformanceSummary);

    document.documentElement.classList.toggle('amoled-mode', !!settings.amoled);
    for(const [key,id] of [['reducedMotion','reduced-motion'],['particles','particles'],['haptics','haptics'],['compact','compact'],['amoled','amoled']]){
      const input=$('#'+id);input.checked=!!settings[key];
      if(key==='reducedMotion')document.documentElement.classList.toggle('reduced-motion',!!settings.reducedMotion);
      input.addEventListener('change',async()=>{
        settings[key]=input.checked;
        // The 3D sky reads the AMOLED class during refresh, so update it first.
        if(key==='amoled') document.documentElement.classList.toggle('amoled-mode', !!settings.amoled);
        await saveSettings(settings);
        ambientWorld?.refresh();
        if(key==='reducedMotion'){
          document.documentElement.classList.toggle('reduced-motion',!!settings.reducedMotion);
          applySeasonalExperience?.();
          setTapPulse(0);
          getCoreVisual()?.scale.set(1);
          $('#tap-feedback-layer')?.replaceChildren();
          if(settings.reducedMotion) getPixi()?.ticker.stop();
          else getPixi()?.ticker.start();
        }
        renderLive();
        // Never rebuild Pixi while its parent screen is display:none.
        if((key==='reducedMotion'||key==='particles')&&!$('.home-screen')?.classList.contains('hidden')) drawStage();
      });
    }
}
