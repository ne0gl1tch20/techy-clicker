// Owns top-level page, event, update and developer-menu DOM interactions.
export function bindShellInteractions({
  $, document, window, setPage, refreshAboutVersions, renderProfileEditor,
  saveEventConfig, applySeasonalExperience, renderEventsPage, checkApkUpdate, downloadApkUpdate, installApkUpdate,
  closeResourceUpdateDialog, checkBundleUpdate, renderSaveEditor, applySaveEditor,
  runDevCommand, devLogs, renderDeveloperLogs, claimDailyReward,
  openDevFileExplorer = () => {}, renderEventCalendar = () => {}
}) {
    $('#daily-reward-claim')?.addEventListener('click', event => claimDailyReward(event.currentTarget));
    $('#daily-reward-later')?.addEventListener('click', () => {
      const modal = $('#daily-reward-modal');
      modal?.classList.add('hidden');
      modal?.setAttribute('aria-hidden', 'true');
    });
    document.querySelectorAll('[data-page]').forEach(button => button.addEventListener('click', () => setPage(button.dataset.page)));
    document.querySelectorAll('[data-nav]').forEach(button => button.addEventListener('click', () => setPage(button.dataset.nav)));
    const calendarLauncher = $('#event-calendar-launcher');
    const calendarPopover = $('#event-calendar-popover');
    const closeEventCalendar = () => {
      calendarPopover?.classList.add('hidden');
      calendarLauncher?.setAttribute('aria-expanded', 'false');
    };
    calendarLauncher?.addEventListener('click', () => {
      const opening = calendarPopover?.classList.contains('hidden');
      if (opening) {
        renderEventCalendar();
        calendarPopover?.classList.remove('hidden');
        calendarLauncher.setAttribute('aria-expanded', 'true');
      } else closeEventCalendar();
    });
    document.addEventListener('click', event => {
      if (!calendarPopover?.contains(event.target) && !calendarLauncher?.contains(event.target)) closeEventCalendar();
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !calendarPopover?.classList.contains('hidden')) closeEventCalendar();
    });
    const moreScreen = $('.more-screen');
    const applyMoreLayout = mode => {
      const layout = mode === 'grid' ? 'grid' : 'list';
      moreScreen?.classList.toggle('more-grid-mode', layout === 'grid');
      document.querySelectorAll('[data-more-layout]').forEach(button => {
        const active = button.dataset.moreLayout === layout;
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      try { window.localStorage.setItem('techy-clicker-more-layout', layout); } catch {}
    };
    let savedMoreLayout = 'list';
    try { savedMoreLayout = window.localStorage.getItem('techy-clicker-more-layout') || 'list'; } catch {}
    applyMoreLayout(savedMoreLayout);
    document.querySelectorAll('[data-more-layout]').forEach(button => button.addEventListener('click', () => applyMoreLayout(button.dataset.moreLayout)));
    $('#open-settings')?.addEventListener('click', () => setPage('settings'));
    $('#open-about')?.addEventListener('click', async () => { syncUpdatePrefsControls(); setPage('about'); await refreshAboutVersions(); });
    $('#open-licenses')?.addEventListener('click', () => setPage('licenses'));
    $('#open-profile')?.addEventListener('click', () => { renderProfileEditor(); setPage('profile'); });
    $('#events-enabled')?.addEventListener('change', event => { saveEventConfig({ enabled: event.target.checked }); applySeasonalExperience(); renderEventsPage(); });
    $('#seasonal-event-select')?.addEventListener('change', event => { saveEventConfig({ seasonalEvent: event.target.value }); applySeasonalExperience(); renderEventsPage(); });
    $('#seasonal-effects-enabled')?.addEventListener('change', event => { saveEventConfig({ effectsEnabled: event.target.checked }); applySeasonalExperience(); });
    const updatePrefsKey = 'techy-clicker-update-preferences';
    const readUpdatePrefs = () => { try { return { wifiOnly: false, autoAppCheck: false, ...JSON.parse(window.localStorage.getItem(updatePrefsKey) || '{}') }; } catch { return { wifiOnly: false, autoAppCheck: false }; } };
    const saveUpdatePrefs = changes => {
      try { window.localStorage.setItem(updatePrefsKey, JSON.stringify({ ...readUpdatePrefs(), ...changes })); } catch {}
      syncUpdatePrefsControls();
    };
    const updatePrefControls = {
      wifiOnly: [$('#main-wifi-only'), $('#about-bootstrap-wifi-only')],
      autoAppCheck: [$('#main-auto-app-check'), $('#about-bootstrap-auto-app-check')]
    };
    const syncUpdatePrefsControls = () => {
      const prefs = readUpdatePrefs();
      for (const [key, controls] of Object.entries(updatePrefControls)) {
        controls.forEach(control => { if (control) control.checked = !!prefs[key]; });
      }
    };
    for (const [key, controls] of Object.entries(updatePrefControls)) {
      controls.forEach(control => control?.addEventListener('change', event => saveUpdatePrefs({ [key]: event.target.checked })));
    }
    syncUpdatePrefsControls();
    $('#resource-update-close')?.addEventListener('click', closeResourceUpdateDialog);
    $('#check-resource-update')?.addEventListener('click', async () => {
      const output = $('#resource-update-status'), button = $('#check-resource-update');
      if (!button || button.disabled) return;
      button.disabled = true; button.classList.add('is-checking'); button.textContent = 'CHECKING…';
      try { await checkBundleUpdate(true, message => { output.textContent = message; }); await refreshAboutVersions(); }
      finally { button.disabled = false; button.classList.remove('is-checking'); button.textContent = 'CHECK FOR RESOURCE UPDATES'; }
    });
    $('#open-developer')?.addEventListener('click', () => setPage('developer'));
    $('#dev-save-refresh')?.addEventListener('click', () => renderSaveEditor());
    $('#dev-save-apply')?.addEventListener('click', applySaveEditor);
    $('#dev-command-run')?.addEventListener('click', () => { runDevCommand($('#dev-command-input')?.value || ''); });
    $('#dev-test-newyear-countdown')?.addEventListener('click', () => runDevCommand('testui newyear_countdown'));
    $('#dev-files-open')?.addEventListener('click', openDevFileExplorer);
    document.querySelectorAll('[data-dev-cheat]').forEach(button => button.addEventListener('click', () => runDevCommand('cheat ' + button.dataset.devCheat)));
    $('#dev-command-input')?.addEventListener('keydown', event => {
      if (event.key === 'Enter') { event.preventDefault(); runDevCommand(event.currentTarget.value); }
    });
    $('#clear-dev-logs')?.addEventListener('click', () => { devLogs.length = 0; renderDeveloperLogs(); });
}
