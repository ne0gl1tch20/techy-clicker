// Owns preference form initialization, vertical settings tabs and contextual Markdown help.
import { parseMarkdown } from '../core/markdown.js';

function setupSettingsTabs(document) {
  const screen = document.querySelector('.settings-screen');
  if (!screen || screen.querySelector('.settings-tabs')) return;
  const groups = [...screen.querySelectorAll(':scope > .settings-group')];
  if (!groups.length) return;
  const wrapper = document.createElement('div');
  wrapper.className = 'settings-tabs';
  const nav = document.createElement('div');
  nav.className = 'settings-tab-nav';
  nav.setAttribute('role', 'tablist');
  nav.setAttribute('aria-label', 'Settings categories');
  const content = document.createElement('div');
  content.className = 'settings-tab-content';
  const definitions = [
    { id: 'general', label: 'General', test: /LANGUAGE|GAMEPLAY|AMBIENT WORLD|SOUND TEST/i },
    { id: 'notifications', label: 'Notifications', test: /NOTIFICATIONS/i },
    { id: 'system', label: 'Data & System', test: /DATA & SYSTEM/i }
  ];
  definitions.forEach((definition, index) => {
    const panel = document.createElement('section');
    panel.className = 'settings-tab-panel';
    panel.id = 'settings-panel-' + definition.id;
    panel.setAttribute('role', 'tabpanel');
    panel.hidden = index !== 0;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'settings-tab' + (index === 0 ? ' is-active' : '');
    button.id = 'settings-tab-' + definition.id;
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-controls', panel.id);
    button.setAttribute('aria-selected', String(index === 0));
    button.textContent = definition.label;
    button.addEventListener('click', () => {
      [...nav.querySelectorAll('[role="tab"]')].forEach(tab => {
        const active = tab === button;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', String(active));
      });
      [...content.querySelectorAll('[role="tabpanel"]')].forEach(item => { item.hidden = item !== panel; });
      content.scrollTop = 0;
    });
    nav.append(button);
    content.append(panel);
  });
  groups.forEach(group => {
    const heading = group.querySelector('h3')?.textContent || '';
    const definition = definitions.find(item => item.test.test(heading)) || definitions[0];
    content.querySelector('#settings-panel-' + definition.id)?.append(group);
  });
  wrapper.append(nav, content);
  screen.append(wrapper);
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
        const title = root.querySelector('h1,h2,h3,strong,b')?.textContent?.trim() || 'About this section';
        const summary = [...root.querySelectorAll(':scope > p,:scope > small,:scope > .setting-row small,:scope > .about-description')]
          .map(node => node.textContent.trim()).filter(Boolean).slice(0, 3).join('\n\n');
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

export function setupSettingsInteractions({
  $, document, settings, getLanguages, t, setLanguage, saveSettings,
  setupProfileEditor, setupResourceStorage, ambientWorld, setTapPulse,
  getCoreVisual, getPixi, renderLive, drawStage, playSoundTest
}) {
  setupSettingsTabs(document);
  setupContextualHelp(document, t);
  setupProfileEditor();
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
    setupResourceStorage?.();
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

    document.documentElement.classList.toggle('amoled-mode', !!settings.amoled);
    for(const [key,id] of [['reducedMotion','reduced-motion'],['particles','particles'],['haptics','haptics'],['compact','compact'],['amoled','amoled']]){
      const input=$('#'+id);input.checked=!!settings[key];
      if(key==='reducedMotion')document.documentElement.classList.toggle('reduced-motion',!!settings.reducedMotion);
      input.addEventListener('change',async()=>{
        settings[key]=input.checked;
        await saveSettings(settings);
        ambientWorld?.refresh();
        if(key==='amoled') document.documentElement.classList.toggle('amoled-mode', !!settings.amoled);
        if(key==='reducedMotion'){
          document.documentElement.classList.toggle('reduced-motion',!!settings.reducedMotion);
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
