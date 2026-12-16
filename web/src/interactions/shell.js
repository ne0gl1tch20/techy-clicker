// Owns top-level page, event, update and developer-menu DOM interactions.
export function bindShellInteractions({
  $, document, window, setPage, refreshAboutVersions, renderProfileEditor,
  saveEventConfig, applySeasonalExperience, renderEventsPage, checkApkUpdate,
  closeResourceUpdateDialog, checkBundleUpdate, renderSaveEditor, applySaveEditor,
  runDevCommand, devLogs, renderDeveloperLogs, claimDailyReward,
  openDevFileExplorer = () => {}
}) {
    $('#daily-reward-claim')?.addEventListener('click', event => claimDailyReward(event.currentTarget));
    $('#daily-reward-later')?.addEventListener('click', () => {
      const modal = $('#daily-reward-modal');
      modal?.classList.add('hidden');
      modal?.setAttribute('aria-hidden', 'true');
    });
    document.querySelectorAll('[data-page]').forEach(button => button.addEventListener('click', () => setPage(button.dataset.page)));
    document.querySelectorAll('[data-nav]').forEach(button => button.addEventListener('click', () => setPage(button.dataset.nav)));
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
    $('#open-about')?.addEventListener('click', async () => { setPage('about'); await refreshAboutVersions(); });
    $('#open-licenses')?.addEventListener('click', () => setPage('licenses'));
    $('#open-profile')?.addEventListener('click', () => { renderProfileEditor(); setPage('profile'); });
    $('#events-enabled')?.addEventListener('change', event => { saveEventConfig({ enabled: event.target.checked }); applySeasonalExperience(); renderEventsPage(); });
    $('#seasonal-event-select')?.addEventListener('change', event => { saveEventConfig({ seasonalEvent: event.target.value }); applySeasonalExperience(); renderEventsPage(); });
    $('#seasonal-effects-enabled')?.addEventListener('change', event => { saveEventConfig({ effectsEnabled: event.target.checked }); applySeasonalExperience(); });
    $('#check-apk-update')?.addEventListener('click', checkApkUpdate);
    $('#resource-update-close')?.addEventListener('click', closeResourceUpdateDialog);
    $('#apk-download')?.addEventListener('click', event => { event.preventDefault(); window.open(event.currentTarget.href, '_system'); });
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
    $('#dev-files-open')?.addEventListener('click', openDevFileExplorer);
    document.querySelectorAll('[data-dev-cheat]').forEach(button => button.addEventListener('click', () => runDevCommand('cheat ' + button.dataset.devCheat)));
    $('#dev-command-input')?.addEventListener('keydown', event => {
      if (event.key === 'Enter') { event.preventDefault(); runDevCommand(event.currentTarget.value); }
    });
    $('#clear-dev-logs')?.addEventListener('click', () => { devLogs.length = 0; renderDeveloperLogs(); });
}
