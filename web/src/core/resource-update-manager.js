// Native resource updates, Android app release checks and startup-cover state.
import { detectRuntimeEnvironment } from './runtime-environment.js';
// The manager receives platform and UI dependencies explicitly so main.js only coordinates it.
export function createResourceUpdateManager({
  $, window, document, navigator, location, Capacitor, BundleUpdater, App,
  compareVersions, BUILD_INFO, toast, setLocalizedText,
  isLauncherDebugEnabled, emitLauncherLog, onResourceDialog, onResourceDebugLogs, onApkUpdateModel
}) {
let runtimeEnvironment = detectRuntimeEnvironment({ Capacitor, window, development: Boolean(import.meta.env?.DEV) });
let resourceDialogModel = { visible: false, phase: 'waiting', percent: 0, detail: 'Ready to download', showDownload: true, showLater: true, showClose: false };
function publishResourceDialog(patch) {
  resourceDialogModel = { ...resourceDialogModel, ...patch };
  try { onResourceDialog?.({ ...resourceDialogModel }); } catch {}
}
function showResourceDownloadProgressDialog(manifest) {
  if (onResourceDialog) {
    publishResourceDialog({ visible: true, title: 'Preparing Techy Clicker', detail: 'Your setup is confirmed. Required game resources are downloading.', showDownload: false, showLater: false, showClose: false });
    updateResourceProgress('connecting', -1, 'Connecting to resource server…');
    return;
  }
  const dialog = $('#resource-update-dialog');
  if (!dialog) return;
  $('#resource-update-title').textContent = 'Preparing Techy Clicker';
  $('#resource-update-detail').textContent = 'Your setup is confirmed. Required game resources are downloading.';
  $('#resource-update-download')?.classList.add('hidden');
  $('#resource-update-later')?.classList.add('hidden');
  $('#resource-update-close')?.classList.add('hidden');
  updateResourceProgress('connecting', -1, 'Connecting to resource server…');
  dialog.classList.remove('hidden');
  dialog.setAttribute('aria-hidden', 'false');
}
async function checkWindowsResourceUpdate(showFeedback, progress, autoAccept) {
  if (!navigator.onLine) {
    progress('No internet connection. Reconnect and try again.');
    if (showFeedback) toast('Connect to the internet to check updates');
    return false;
  }
  try {
    progress('Checking GitHub Releases for the latest Windows game resources…');
    const invoke = window.__TAURI__.core.invoke;
    const [manifest, status] = await Promise.all([
      withStartupTimeout(invoke('get_resource_manifest'), 32000, 'Windows resource manifest check timed out.'),
      withStartupTimeout(invoke('get_resource_status'), 8000, 'Windows resource status check timed out.')
    ]);
    if (manifest?.enabled !== true || !/^\d+\.\d+\.\d+$/.test(manifest.version || '')
      || !/^[a-f0-9]{64}$/i.test(manifest.sha256 || '')) {
      throw new Error('The Windows resource update manifest is missing required version or checksum data.');
    }
    const activeVersion = status?.version || '0.0.0';
    if (compareVersions(manifest.version, activeVersion) <= 0) {
      progress('You already have the latest game resources · v' + activeVersion);
      if (showFeedback) toast('You already have the latest game resources');
      return false;
    }
    const accepted = autoAccept ? true : await showResourceUpdateDialog(manifest, progress);
    if (autoAccept) showResourceDownloadProgressDialog(manifest);
    if (!accepted) {
      progress('Game resource update available · v' + manifest.version);
      return false;
    }
    let unlisten;
    try {
      if (window.__TAURI__.event?.listen) {
        unlisten = await window.__TAURI__.event.listen('resource-progress', event => {
          const detail = event.payload || {};
          const statusText = detail.status || 'Installing game resources…';
          const phase = /verif/i.test(statusText) ? 'verifying'
            : /download/i.test(statusText) ? 'downloading'
            : /activat/i.test(statusText) ? 'activating' : 'preparing';
          updateResourceProgress(phase, Number(detail.percent), statusText);
          progress(statusText);
        });
      }
      progress('Downloading and verifying Windows game resources…');
      await withStartupTimeout(invoke('install_resource_bundle', {
        version: manifest.version, url: manifest.url, sha256: manifest.sha256
      }), 600000, 'Windows resource download and verification timed out. Your current game remains available.');
      progress('Launching the updated game resources…');
      updateResourceProgress('loading', -1, 'Loading updated game…');
      await invoke('launch_game');
      return true;
    } finally {
      try { await unlisten?.(); } catch {}
    }
  } catch (error) {
    const message = error?.message || String(error);
    updateResourceProgress('failed', 0, 'Windows resource update failed · ' + message);
    if (onResourceDialog) publishResourceDialog({ showLater: false, showClose: true, showDownload: false, onDownload: null, onLater: null });
    else {
      $('#resource-update-later')?.classList.add('hidden');
      $('#resource-update-close')?.classList.remove('hidden');
    }
    progress('Windows resource update failed · ' + message);
    if (showFeedback) toast('Update failed. Your current game is safe.');
    console.warn('Windows game resource update failed.', error);
    return false;
  }
}

async function checkBundleUpdate(showFeedback = false, onProgress = () => {}, autoAccept = false) {
  const progress = message => { try { onProgress(message); } catch {} };
  if (runtimeEnvironment.id === 'windows-debug' && typeof window.__TAURI__?.core?.invoke === 'function') {
    return checkWindowsResourceUpdate(showFeedback, progress, autoAccept);
  }
  if (!Capacitor.isNativePlatform()) { progress('Native updater is not available in this browser.'); return false; }
  progress('Checking connection…');
  if (!Capacitor.isPluginAvailable('BundleUpdater')) {
    progress('Updater unavailable in this installed APK.');
    console.warn('Custom BundleUpdater native plugin is unavailable.');
    if (showFeedback) toast('Built-in updater is unavailable in this APK');
    return false;
  }
  if (!navigator.onLine) {
    progress('No internet connection. Reconnect and try again.');
    if (showFeedback) toast('Connect to the internet to check updates');
    return false;
  }
  try {
    progress('Checking GitHub Releases for the latest build…');
    let manifestTimeout;
    let manifest;
    const controller = new AbortController();
    try {
      const request = (async () => {
        const sources = [
          { name: 'GitHub Releases', url: 'https://github.com/ne0gl1tch20/techy-clicker/releases/download/debug-latest/manifest.json' },
          { name: 'GitHub Pages', url: 'https://ne0gl1tch20.github.io/techy-clicker/updates/manifest.json' }
        ];
        const errors = [];
        if (typeof BundleUpdater.getManifest === 'function') {
          try {
            const nativeManifest = await BundleUpdater.getManifest();
            if (nativeManifest && nativeManifest.version && nativeManifest.url && /^[a-f0-9]{64}$/i.test(nativeManifest.sha256 || '')) {
              return nativeManifest;
            }
            throw new Error('Native manifest response is incomplete.');
          } catch (error) {
            errors.push('Native Releases-first lookup: ' + (error?.message || String(error)));
            progress('GitHub Releases unavailable through native updater · trying web fallback…');
          }
        }
        for (const source of sources) {
          try {
            progress('Checking ' + source.name + '…');
            const response = await fetch(source.url, { cache: 'no-store', headers: { Accept: 'application/json' }, signal: controller.signal });
            if (!response.ok) throw new Error('HTTP ' + response.status);
            const candidate = await response.json();
            if (candidate.enabled !== true || !candidate.version || !candidate.url || !/^[a-f0-9]{64}$/i.test(candidate.sha256 || '')) {
              throw new Error('Manifest is disabled or invalid.');
            }
            return candidate;
          } catch (error) {
            errors.push(source.name + ': ' + (error?.message || String(error)));
          }
        }
        throw new Error('GitHub Releases and GitHub Pages manifest checks failed. ' + errors.join(' | '));
      })();
      const timeout = new Promise((_, reject) => {
        manifestTimeout = setTimeout(() => {
          controller.abort();
          reject(new Error('GitHub Releases manifest request timed out after 32 seconds. The installed game remains available.'));
        }, 32000);
      });
      manifest = await Promise.race([request, timeout]);
    } finally { clearTimeout(manifestTimeout); }
    if (manifest.enabled !== true) {
      progress('No update is currently published.');
      if (showFeedback) toast('No update is currently published');
      return false;
    }
    if (!manifest.version || !manifest.url || !/^[a-f0-9]{64}$/i.test(manifest.sha256 || '')) {
      throw new Error('Update manifest is missing version, URL or SHA-256 checksum.');
    }
    const bundledResourceVersion = String(BUILD_INFO.resourceVersion || '').trim();
    if (bundledResourceVersion && bundledResourceVersion !== 'local'
      && compareVersions(manifest.version, bundledResourceVersion) < 0) {
      throw new Error('Published resource manifest v' + manifest.version
        + ' is older than this APK\'s bundled resource version v' + bundledResourceVersion + '.');
    }
    const bundleUrl = new URL(manifest.url);
    const isReleaseAsset = bundleUrl.protocol === 'https:' && bundleUrl.hostname === 'github.com' &&
      bundleUrl.pathname === '/ne0gl1tch20/techy-clicker/releases/download/debug-latest/techy-clicker-resources.zip';
    const isLegacyPagesAsset = bundleUrl.protocol === 'https:' && bundleUrl.hostname === 'ne0gl1tch20.github.io' &&
      bundleUrl.pathname === '/techy-clicker/updates/techy-clicker-resources.zip';
    if (!isReleaseAsset && !isLegacyPagesAsset) {
      throw new Error('Update archive is outside the trusted GitHub Releases asset location.');
    }
    progress('Comparing installed version with published version…');
    const status = await withStartupTimeout(BundleUpdater.getStatus(), 4000, 'Native updater status check timed out. The installed game remains available.');
    // Before the first OTA install, the active bundle is the resource version
    // shipped inside this APK, not version 0.0.0. Compare against that baseline
    // so an identical Release manifest is correctly reported as already current.
    const activeVersion = status.version && status.version !== 'builtin'
      ? status.version
      : (bundledResourceVersion && /^\d+\.\d+\.\d+$/.test(bundledResourceVersion) ? bundledResourceVersion : '0.0.0');
    if (compareVersions(manifest.version, activeVersion) <= 0) {
      progress('You already have the latest build · v' + activeVersion);
      if (showFeedback) toast('You already have the latest game build');
      return false;
    }
    const accepted = autoAccept ? true : await showResourceUpdateDialog(manifest, progress);
    if (autoAccept) {
      showResourceDownloadProgressDialog(manifest);
      progress('Initial setup confirmed · starting required resource download…');
    }
    if (!accepted) {
      progress('Update available · v' + manifest.version);
      return false;
    }
    const updatePrefs = readUpdaterPreferences();
    if (updatePrefs.wifiOnly) {
      const network = await BundleUpdater.getNetworkStatus();
      if (!network.wifi) {
        progress('Wi-Fi only is enabled. Connect to Wi-Fi before downloading game resources.');
        if (showFeedback) toast('Connect to Wi-Fi to download resources');
        return false;
      }
    }
    let downloadDisplayStarted = false;
    let lastDownloadSummary = '';
    let lastDownloadPercent = -1;
    const listener = await BundleUpdater.addListener('downloadProgress', detail => {
      const phase = detail.phase || 'preparing';
      const downloaded = Number(detail.downloadedBytes) || 0;
      const total = Number(detail.totalBytes) || 0;
      const speed = Number(detail.bytesPerSecond) || 0;
      const percent = Number(detail.percent);
      const mb = value => (Math.max(0, value) / 1048576).toFixed(2) + ' MB';
      const rate = (Math.max(0, speed) / 1048576).toFixed(2) + ' MB/s';
      const knownPercent = Number.isFinite(percent) && percent >= 0;
      const downloadSummary = rate + ' · ' + (knownPercent ? Math.round(Math.max(0, Math.min(100, percent))) + '%' : '—') +
        ' · ' + mb(downloaded) + ' / ' + (total > 0 ? mb(total) : '—');
      if (phase === 'downloading') {
        downloadDisplayStarted = true;
        lastDownloadSummary = downloadSummary;
        if (knownPercent) lastDownloadPercent = Math.max(0, Math.min(100, percent));
      }
      const diagnosticParts = ['phase=' + phase];
      if (detail.stage) diagnosticParts.push('stage=' + detail.stage);
      if (detail.fileIndex != null && detail.fileCount != null) diagnosticParts.push('file=' + detail.fileIndex + '/' + detail.fileCount);
      if (detail.file) diagnosticParts.push('path=' + detail.file);
      if (downloaded || total) diagnosticParts.push('bytes=' + downloaded + '/' + total);
      emitLauncherLog('DEBUG', 'Resource updater · ' + diagnosticParts.join(' · '));

      const statusByPhase = {
        connecting: 'Connecting to update server…',
        downloading: downloadSummary,
        verifying: 'Verifying downloaded resources…',
        preparing: 'Preparing downloaded resources…',
        activating: 'Activating resources…'
      };
      const visibleStatus = statusByPhase[phase] || 'Installing resources…';
      // Once byte progress appears, keep the MB download display stable through
      // transient reconnect/verification events instead of flashing phase labels.
      if (downloadDisplayStarted && (phase === 'connecting' || phase === 'verifying')) {
        updateResourceProgress('downloading', lastDownloadPercent, lastDownloadSummary || downloadSummary);
        return;
      }
      updateResourceProgress(phase, phase === 'downloading' && knownPercent ? percent : -1, visibleStatus);
    });
    let installTimeout;
    try {
      const useFileUpdates = activeVersion !== '0.0.0'
        && Array.isArray(manifest.files)
        && manifest.files.length > 0
        && typeof BundleUpdater.installFiles === 'function';
      progress(useFileUpdates
        ? 'Preparing file-level update · reading manifest, comparing installed files and calculating changed download size…'
        : 'Preparing full resource bundle download · validating archive URL and checksum…');
      const installRequest = useFileUpdates
        ? BundleUpdater.installFiles({ manifest }).catch(error => {
          emitLauncherLog('WARN', 'File-level resource update failed; retrying with the verified full bundle: ' + (error?.message || String(error)));
          progress('Switching to the verified full resource bundle download…');
          return BundleUpdater.install({ url: manifest.url, version: manifest.version, sha256: manifest.sha256 });
        })
        : BundleUpdater.install({ url: manifest.url, version: manifest.version, sha256: manifest.sha256 });
      const timeoutRequest = new Promise((_, reject) => {
        installTimeout = setTimeout(() => reject(new Error(
          'The update download or verification did not finish within 10 minutes. Your current game remains active.'
        )), 600000);
      });
      await Promise.race([installRequest, timeoutRequest]);
      updateResourceProgress('activating', -1, 'Activating resources…');
      progress('Activating resources…');
      await withStartupTimeout(BundleUpdater.activate({ version: manifest.version }), 10000, 'Game resource activation timed out.');

    } finally {
      clearTimeout(installTimeout);
      await listener.remove();
    }
    updateResourceProgress('loading', -1, 'Loading main.html…');
    progress('Loading main.html…');
    await new Promise(resolve => setTimeout(resolve, 450));
    location.reload();
    return true;
  } catch (error) {
    const wasCancelled = error?.name === 'AbortError';
    const message = wasCancelled
      ? 'The update manifest request timed out or was cancelled. Your installed game is unchanged.'
      : (error.message || String(error));
    updateResourceProgress('failed', 0, wasCancelled ? 'Update check timed out · your installed game is safe.' : 'Download did not finish · ' + message);
    if (onResourceDialog) publishResourceDialog({ showLater: false, showClose: true, showDownload: false, onDownload: null, onLater: null });
    else {
      $('#resource-update-later')?.classList.add('hidden');
      $('#resource-update-close')?.classList.remove('hidden');
    }
    progress('Update check failed · ' + message);
    if (wasCancelled) console.warn('Android bundle update check timed out or was cancelled; the installed game remains available.');
    else console.warn('Android bundle update failed.', error);
    if (showFeedback) toast('Update failed. Your current game is safe.');
    return false;
  }
}
function setupResourceDebugLogs() {
  if (onResourceDebugLogs) {
    if (!isLauncherDebugEnabled()) return;
    const entries = [];
    window.addEventListener('launcher-log', event => {
      const entry = event.detail || {};
      entries.push({ time: entry.time || new Date().toLocaleTimeString(), level: entry.level || 'INFO', message: entry.message || '' });
      if (entries.length > 80) entries.shift();
      try { onResourceDebugLogs(entries.slice()); } catch {}
    });
    return;
  }
  const panel = $('#resource-update-debug');
  if (!panel || !isLauncherDebugEnabled()) return;
  panel.classList.remove('hidden');
  const output = $('#resource-update-debug-logs');
  window.addEventListener('launcher-log', event => {
    if (!output) return;
    const line = document.createElement('div');
    const entry = event.detail || {};
    line.textContent = '[' + (entry.time || new Date().toLocaleTimeString()) + '] ' + (entry.level || 'INFO') + ' ' + (entry.message || '');
    output.append(line); output.scrollTop = output.scrollHeight;
    while (output.children.length > 80) output.firstElementChild.remove();
  });
}
function setStartupStatus(message) {
  const node = $('#startup-status');
  if (node) node.textContent = message;
}
function hideStartupCover() { $('#startup-cover')?.classList.add('is-hidden'); }
function showStartupFailure(error) {
  const message = error?.message || String(error || 'Unknown startup error');
  const diagnostics = window.__TC_STARTUP_DIAGNOSTICS__;
  const stage = diagnostics?.currentStage || 'unknown startup stage';
  const detailRecord = diagnostics?.capture('startup-failure-screen', error) || null;
  window.__TC_STARTUP_GUARD__?.fail('Game initialization failed at ' + stage + ': ' + message);
  const launcherStatus = $('#launcher-resource-status');
  if (launcherStatus) launcherStatus.textContent = 'Game initialization failed. Reload to retry.';
  const cover = $('#startup-cover');
  cover?.classList.remove('is-hidden');
  cover?.classList.add('has-error');
  $('#startup-spinner')?.classList.add('hidden');
  setStartupStatus('Could not load local game engine');
  const detail = $('#startup-error-detail');
  if (detail) {
    detail.textContent = '[Startup stage: ' + stage + ']\\n' + message + (error?.stack ? '\\n\\n' + error.stack : '');
    detail.classList.remove('hidden');
  }
  $('#startup-retry')?.classList.remove('hidden');
  emitLauncherLog('ERROR', 'Local game engine startup failed at ' + stage + ': ' + message);
  if (detailRecord) emitLauncherLog('DEBUG', 'Startup diagnostics saved in local storage as tc-last-startup-error.');
  console.error('Local game engine startup failed at stage "' + stage + '".', error, detailRecord);
  $('#startup-retry')?.addEventListener('click', () => location.reload(), { once: true });
  const updateButton = $('#startup-check-updates');
  if (updateButton) {
    updateButton.classList.remove('hidden');
    updateButton.disabled = false;
    updateButton.textContent = 'CHECK RESOURCE UPDATES';
    updateButton.onclick = async () => {
      updateButton.disabled = true;
      updateButton.textContent = 'CHECKING…';
      setStartupStatus('Checking for game resource updates…');
      try {
        await checkBundleUpdate(true, message => setStartupStatus(message));
      } finally {
        updateButton.disabled = false;
        updateButton.textContent = 'CHECK RESOURCE UPDATES';
      }
    };
  }
}
function withStartupTimeout(promise, milliseconds, message) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), milliseconds); })
  ]).finally(() => clearTimeout(timer));
}
function updateResourceProgress(phase, percent, detail) {
  const labels = {
    waiting: 'UPDATE AVAILABLE', connecting: 'CONNECTING', downloading: 'DOWNLOADING',
    verifying: 'VERIFYING FILE INTEGRITY', preparing: 'INSTALLING RESOURCES',
    activating: 'ACTIVATING RESOURCES', loading: 'LOADING MAIN.HTML', installed: 'COMPLETE', failed: 'UPDATE FAILED'
  };
  const descriptions = {
    connecting: 'Connecting to the update server…',
    downloading: 'Downloading update…',
    verifying: 'Verifying downloaded files…',
    preparing: 'Preparing update…',
    activating: 'Activating update…',
    loading: 'Loading updated game…',
    installed: 'Update complete.',
    failed: 'The update could not be completed.'
  };
  const busy = ['connecting', 'downloading', 'verifying', 'preparing', 'activating', 'loading'].includes(phase);
  const known = Number.isFinite(percent) && percent >= 0;
  if (onResourceDialog) {
    publishResourceDialog({ phase, percent: known ? Math.max(0, Math.min(100, percent)) : null, detail: descriptions[phase] || detail, status: detail, label: labels[phase] || 'CHECKING UPDATE', busy, known, showProgress: phase !== 'waiting' });
    return;
  }
  const dialog = $('#resource-update-dialog');
  if (!dialog) return;
  const label = $('#resource-update-progress-label');
  const status = $('#resource-update-detail-line');
  const fill = $('#resource-update-fill');
  const bar = $('#resource-update-progress');
  const live = $('#resource-update-live');
  const spinner = $('#resource-update-spinner');
  if (label) label.textContent = labels[phase] || 'CHECKING UPDATE';
  live?.classList.toggle('hidden', !busy);
  spinner?.classList.toggle('hidden', !busy);
  if (status) status.textContent = detail;
  if (fill) {
    fill.style.width = (known ? Math.max(0, Math.min(100, percent)) : 0) + '%';
    fill.classList.toggle('is-indeterminate', busy && !known);
  }
  if (bar) {
    if (known) bar.setAttribute('aria-valuenow', String(Math.max(0, Math.min(100, percent))));
    else bar.removeAttribute('aria-valuenow');
    bar.setAttribute('aria-busy', String(busy));
  }
  $('#resource-update-progress-wrap')?.classList.toggle('hidden', phase === 'waiting');
}
function showResourceUpdateDialog(manifest, progress) {
  if (onResourceDialog) {
    return new Promise(resolve => {
      const size = Number(manifest.size || manifest.archiveSize);
      const detail = 'A new game update is available.' + (size > 0 ? ' Download size: ' + (size / 1048576).toFixed(2) + ' MB.' : '');
      const finish = accepted => resolve(accepted);
      const accept = () => {
        publishResourceDialog({ showDownload: false, showLater: false, showClose: false, onDownload: null, onLater: null });
        updateResourceProgress('preparing', -1, 'Preparing update request…');
        progress('Update accepted · preparing download request for v' + manifest.version + '…');
        finish(true);
      };
      const decline = () => { publishResourceDialog({ visible: false, onDownload: null, onLater: null }); finish(false); };
      publishResourceDialog({ visible: true, title: 'Version ' + manifest.version + ' is ready', detail, phase: 'waiting', percent: 0, label: 'UPDATE AVAILABLE', status: 'Ready to download', busy: false, known: true, showProgress: false, showDownload: true, showLater: true, showClose: false, onDownload: accept, onLater: decline });
    });
  }
  return new Promise(resolve => {
    const dialog = $('#resource-update-dialog');
    const title = $('#resource-update-title');
    const detail = $('#resource-update-detail');
    const download = $('#resource-update-download');
    const later = $('#resource-update-later');
    if (!dialog || !download || !later) { resolve(false); return; }
    setLocalizedText(title, 'Version {version} is ready', { version: manifest.version });
    const size = Number(manifest.size || manifest.archiveSize);
    detail.textContent = 'A new game update is available.' + (size > 0 ? ' Download size: ' + (size / 1048576).toFixed(2) + ' MB.' : '');
    updateResourceProgress('waiting', 0, 'Ready to download');
    $('#resource-update-close')?.classList.add('hidden');
    download.disabled = false; later.disabled = false;
    download.textContent = 'DOWNLOAD UPDATE';
    download.classList.remove('hidden');
    later.classList.remove('hidden');
    dialog.classList.remove('hidden');
    dialog.setAttribute('aria-hidden', 'false');
    const finish = accepted => {
      download.removeEventListener('click', accept);
      later.removeEventListener('click', decline);
      if (!accepted) { dialog.classList.add('hidden'); dialog.setAttribute('aria-hidden', 'true'); }
      resolve(accepted);
    };
    const accept = () => {
      download.disabled = true; later.disabled = true;
      download.classList.add('hidden'); later.classList.add('hidden');
      updateResourceProgress('connecting', -1, 'Connecting to update server…');
      progress('Connecting to download server for v' + manifest.version + '…');
      finish(true);
    };
    const decline = () => finish(false);
    download.addEventListener('click', accept, { once: true });
    later.addEventListener('click', decline, { once: true });
  });
}
function showResourceUpdatePreview() {
  const finishPreview = () => publishResourceDialog({
    visible: true,
    phase: 'waiting',
    percent: 0,
    title: 'Update available',
    detail: 'This is a preview of the real resource updater. No update will be downloaded.',
    label: 'UPDATE AVAILABLE',
    status: 'Preview only · no update check or download started',
    busy: false,
    known: true,
    showProgress: false,
    showDownload: true,
    showLater: true,
    showClose: false,
    onDownload: () => publishResourceDialog({
      visible: true,
      showDownload: false,
      showLater: false,
      showClose: true,
      status: 'Preview complete · no update was downloaded',
      detail: 'The real download flow only starts when a verified update manifest is available.',
      onDownload: null,
      onLater: null
    }),
    onLater: () => closeResourceUpdateDialog()
  });
  finishPreview();
}
function closeResourceUpdateDialog() {
  if (onResourceDialog) { publishResourceDialog({ visible: false, showDownload: true, showLater: true, showClose: false, onDownload: null, onLater: null }); return; }
  const dialog = $('#resource-update-dialog');
  if (!dialog) return;
  dialog.classList.add('hidden'); dialog.setAttribute('aria-hidden', 'true');
  const download = $('#resource-update-download'), later = $('#resource-update-later');
  if (download) { download.disabled = false; download.classList.remove('hidden'); }
  if (later) { later.disabled = false; later.classList.remove('hidden'); }
  $('#resource-update-close')?.classList.add('hidden');
  $('#resource-update-progress-wrap')?.classList.add('hidden');
}
async function setupNativeUpdates(initialDownloadConfirmed = false) {
  if (runtimeEnvironment.id === 'windows-debug' && typeof window.__TAURI__?.core?.invoke === 'function') {
    hideStartupCover();
    void checkAutomaticApkUpdate();
    window.addEventListener('focus', () => { void checkAutomaticApkUpdate(); });
    window.addEventListener('online', () => { void checkAutomaticApkUpdate(); });
    setInterval(() => { void checkAutomaticApkUpdate(); }, 10 * 60 * 1000);
    return;
  }
  if (!Capacitor.isNativePlatform()) { hideStartupCover(); return; }
  if (!Capacitor.isPluginAvailable('BundleUpdater')) {
    hideStartupCover();
    console.warn('Custom BundleUpdater plugin is not registered in this Android build.');
    return;
  }
  try { await withStartupTimeout(BundleUpdater.markReady(), 5000, 'Native updater readiness check timed out.'); }
  catch (error) { console.warn('Could not confirm the active web bundle; continuing startup.', error); }

  // Keep the active bundle and one rollback copy, but reclaim obsolete versions
  // automatically after this game has booted successfully. Unchanged files are
  // hard-linked between versions, so cleanup only frees bytes no longer shared.
  if (typeof BundleUpdater.deletePastResources === 'function') {
    try {
      const cleanup = await withStartupTimeout(BundleUpdater.deletePastResources(), 12000, 'Old resource cleanup timed out.');
      if (Number(cleanup?.deletedBytes) > 0) {
        emitLauncherLog('RESOURCE', 'Removed obsolete resource versions · reclaimed ' + (cleanup.deletedBytes / 1048576).toFixed(2) + ' MB.');
      }
    } catch (error) {
      console.warn('Automatic cleanup of obsolete resource versions failed; the active game remains available.', error);
      emitLauncherLog('WARN', 'Old resource cleanup was skipped: ' + (error?.message || String(error)));
    }
  }

  // The bootstrap already downloaded, verified and installed the first bundle.
  // Do not run a second auto-accept update check during profile creation.
  if (initialDownloadConfirmed) {
    try {
      const status = await withStartupTimeout(BundleUpdater.getStatus(), 5000, 'Installed resource status check timed out.');
      const version = status.version && status.version !== 'builtin' ? status.version : 'installed';
      setStartupStatus('Game resources installed · v' + version);
      emitLauncherLog('RESOURCE', 'Downloaded game bundle verified and installed · v' + version);
    } catch (error) {
      setStartupStatus('Game resources installed · finishing setup');
      emitLauncherLog('WARN', 'Could not read installed resource version: ' + (error.message || String(error)));
    }
    hideStartupCover();
    void checkAutomaticApkUpdate();
  } else {
    // Coalesce focus, visibility and Android resume events into one request.
    let activeCheck = null;
    let lastCheckAt = 0;
    const check = ({ force = false } = {}) => {
      void checkAutomaticApkUpdate();
      if (!navigator.onLine) return Promise.resolve(false);
      if (activeCheck) return activeCheck;
      if (!force && Date.now() - lastCheckAt < 15000) return Promise.resolve(false);
      lastCheckAt = Date.now();
      activeCheck = checkBundleUpdate(false).finally(() => { activeCheck = null; });
      return activeCheck;
    };

    try {
      const startupCheck = checkBundleUpdate(false, message => { setStartupStatus(message); emitLauncherLog('UPDATE', message); });
      await withStartupTimeout(startupCheck, 12000, 'Update check timed out. Opening your installed game.');
    } catch (error) {
      console.warn('Startup update check did not complete; continuing with the installed game.', error);
      emitLauncherLog('WARN', 'Startup update check timed out or failed; continuing with installed resources.');
    } finally {
      hideStartupCover();
    }
    void checkAutomaticApkUpdate();

    window.addEventListener('focus', () => check());
    window.addEventListener('online', () => check());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    try {
      await App.addListener('appStateChange', ({ isActive }) => { if (isActive) check(); });
    } catch (error) {
      console.warn('Native app-resume update listener unavailable; using WebView focus events.', error);
    }
    setInterval(() => check(), 10 * 60 * 1000);
    return;
  }

  // Future updates remain available after first-time setup has completed.
  let activeCheck = null;
  let lastCheckAt = 0;
  const check = ({ force = false } = {}) => {
    void checkAutomaticApkUpdate();
    if (!navigator.onLine) return Promise.resolve(false);
    if (activeCheck) return activeCheck;
    if (!force && Date.now() - lastCheckAt < 15000) return Promise.resolve(false);
    lastCheckAt = Date.now();
    activeCheck = checkBundleUpdate(false).finally(() => { activeCheck = null; });
    return activeCheck;
  };
  window.addEventListener('focus', () => check());
  window.addEventListener('online', () => check());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  try {
    await App.addListener('appStateChange', ({ isActive }) => { if (isActive) check(); });
  } catch (error) {
    console.warn('Native app-resume update listener unavailable; using WebView focus events.', error);
  }
  setInterval(() => check(), 10 * 60 * 1000);
}

async function resolveNativeAboutValue(request, timeoutMs = 1800) {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(request),
      new Promise(resolve => { timer = setTimeout(() => resolve(null), timeoutMs); })
    ]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function refreshAboutVersions(){
  let appVersion = 'v' + BUILD_INFO.app;
  let nativeAppInfo = null;
  const buildNumber = BUILD_INFO.number === 'local' ? 'Local build' : '#' + BUILD_INFO.number;
  const commit = String(BUILD_INFO.commit || 'local');
  const commitLabel = commit === 'local' ? 'Local source' : commit.slice(0, 7);
  const commitUrl = /^[a-f0-9]{40}$/i.test(commit)
    ? 'https://github.com/ne0gl1tch20/techy-clicker/commit/' + commit
    : 'https://github.com/ne0gl1tch20/techy-clicker/commits/main';
  let resourceVersion = BUILD_INFO.resourceVersion && BUILD_INFO.resourceVersion !== 'local'
    ? 'v' + BUILD_INFO.resourceVersion : 'Managed by browser cache';

  if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('BundleUpdater')) {
    // Native bridge calls occasionally stall on WebView startup. Fetch both
    // values concurrently and cap the wait so About always gets a renderable model.
    const [info, status] = await Promise.all([
      resolveNativeAboutValue(() => BundleUpdater.getAppInfo()),
      resolveNativeAboutValue(() => BundleUpdater.getStatus())
    ]);
    nativeAppInfo = info;
    if (info?.versionName) appVersion = 'v' + info.versionName;
    resourceVersion = status
      ? (status.version && status.version !== 'builtin' ? 'v' + status.version : 'Bundled with app')
      : 'Unavailable';
  }
  runtimeEnvironment = detectRuntimeEnvironment({ Capacitor, window, development: Boolean(import.meta.env?.DEV), nativeAppInfo });
  publishApkUpdate({ available: ['android-debug', 'windows-debug'].includes(runtimeEnvironment.id) });
  return { appVersion, channel: runtimeEnvironment.label + ' · ' + runtimeEnvironment.route, buildNumber, commitLabel, commitUrl, resourceVersion, runtimeEnvironment };
}

let apkUpdateCandidate = null;
let apkUpdateReady = false;
let automaticApkCheckInFlight = null;
let lastAutomaticApkCheckAt = 0;
let apkUpdateModel = { available: false, status: 'Not checked yet', progressVisible: false, progressPercent: null, progressMeta: 'Not checked yet', checkDisabled: false, checkLabel: 'CHECK FOR APP UPDATES', showDownload: false, downloadDisabled: true, downloadLabel: 'DOWNLOAD UPDATE', showInstall: false, installDisabled: true, installLabel: 'CHECK & INSTALL' };
function publishApkUpdate(patch) {
  apkUpdateModel = { ...apkUpdateModel, ...patch };
  try { onApkUpdateModel?.({ ...apkUpdateModel }); } catch {}
}
async function checkApkUpdate({ quiet = false } = {}){
  const isWindowsDebug = runtimeEnvironment.id === 'windows-debug' && typeof window.__TAURI__?.core?.invoke === 'function';
  if ((!isWindowsDebug && runtimeEnvironment.id !== 'android-debug') || apkUpdateModel.checkDisabled) return false;
  publishApkUpdate({ showDownload: false, showInstall: false, checkDisabled: true, checkLabel: 'CHECKING…', status: isWindowsDebug ? 'Checking GitHub Releases for the latest Windows installer…' : 'Checking GitHub Releases for the latest Debug APK…' });
  try {
    if (isWindowsDebug) {
      apkUpdateCandidate = await window.__TAURI__.core.invoke('check_windows_app_update');
      if (!apkUpdateCandidate.updateAvailable) {
        publishApkUpdate({ status: 'You have the latest Windows Debug installer.' });
        return false;
      }
      publishApkUpdate({ status: 'Windows installer update available · ' + (Number(apkUpdateCandidate.sizeBytes) ? (apkUpdateCandidate.sizeBytes / 1048576).toFixed(2) + ' MB' : 'size unavailable') + '.', showDownload: true, downloadDisabled: false, downloadLabel: 'DOWNLOAD & INSTALL UPDATE' });
      if (quiet) toast('Windows installer update available. Open More → About to get it.');
      return true;
    }
    if(!Capacitor.isNativePlatform()||!Capacitor.isPluginAvailable('BundleUpdater')) throw new Error('Debug APK updates require the installed Android app.');
    apkUpdateCandidate=await BundleUpdater.checkAppUpdate();
    if(!apkUpdateCandidate.updateAvailable){
      publishApkUpdate({ status: 'You have the latest Debug app · v'+apkUpdateCandidate.installedVersion+' · build #'+apkUpdateCandidate.installedBuildNumber+'.' });
      return false;
    }
    publishApkUpdate({ status: 'Debug update available · v'+apkUpdateCandidate.version+' · build #'+apkUpdateCandidate.buildNumber+'.', showDownload: true, downloadDisabled: false, downloadLabel: 'DOWNLOAD UPDATE' });
    if (quiet) toast('Debug app update available · build #' + apkUpdateCandidate.buildNumber + '. Open More → About to download.');
    return true;
  }catch(error){
    if (!quiet) publishApkUpdate({ status: 'Could not check app updates · '+(error.message||String(error)) });
    console.warn('Debug APK update check failed.',error);
    return false;
  }finally{
    publishApkUpdate({ checkDisabled: false, checkLabel: 'CHECK FOR APP UPDATES' });
  }
}
async function downloadApkUpdate(){
  if(!apkUpdateCandidate||apkUpdateModel.downloadDisabled)return;
  if (runtimeEnvironment.id === 'windows-debug' && typeof window.__TAURI__?.core?.invoke === 'function') {
    try {
      if (!apkUpdateCandidate.sha256 || !/^[a-f0-9]{64}$/i.test(apkUpdateCandidate.sha256)) throw new Error('The latest Windows update has no valid SHA-256 digest. Please try again later.');
      publishApkUpdate({ downloadDisabled: true, downloadLabel: 'DOWNLOADING…', status: 'Downloading and verifying the Windows update…' });
      await window.__TAURI__.core.invoke('download_and_install_windows_app_update', { url: apkUpdateCandidate.url, sha256: apkUpdateCandidate.sha256 });
      publishApkUpdate({ showDownload: false, downloadDisabled: true, status: 'The verified update is being installed. Techy Clicker will restart automatically.' });
    } catch (error) {
      publishApkUpdate({ status: error.message || String(error), downloadDisabled: false, downloadLabel: 'DOWNLOAD & INSTALL UPDATE' });
    }
    return;
  }
  try{
    const prefs=readUpdaterPreferences();
    if(prefs.wifiOnly){
      const network=await BundleUpdater.getNetworkStatus();
      if(!network.wifi){publishApkUpdate({status:'Wi-Fi only is enabled. Connect to Wi-Fi before downloading.'});return;}
    }
    publishApkUpdate({ downloadDisabled:true, downloadLabel:'DOWNLOADING…', checkDisabled:true, status:'Preparing Debug APK download…', progressVisible:true, progressPercent:null, progressMeta:'Connecting to GitHub…' });
    const listener=await BundleUpdater.addListener('apkDownloadProgress',event=>{
      const bytes=Number(event.downloadedBytes)||0,total=Number(event.totalBytes)||0,speed=Number(event.bytesPerSecond)||0;
      const format=value=>value<1048576?Math.round(value/1024)+' KB':(value/1048576).toFixed(2)+' MB';
      const percent=Number(event.percent),known=Number.isFinite(percent)&&percent>=0&&total>0;
      publishApkUpdate({ progressPercent:known?Math.min(100,percent):null, progressMeta:(known?Math.round(percent)+'%':'—')+' • '+format(bytes)+' / '+(total?format(total):'—')+' • '+format(speed)+'/s', status:event.phase==='connecting'?'Connecting to GitHub…':'Downloading Debug APK…' });
    });
    try{
      await BundleUpdater.downloadApk({url:apkUpdateCandidate.url,name:apkUpdateCandidate.name,digest:apkUpdateCandidate.digest||'',sizeBytes:apkUpdateCandidate.sizeBytes});
      apkUpdateReady=true;
      publishApkUpdate({status:'APK downloaded. Android will ask you to confirm installation.',showDownload:false,showInstall:true,installDisabled:false,progressVisible:false});
    }finally{await listener.remove();publishApkUpdate({checkDisabled:false});}
  }catch(error){publishApkUpdate({status:error.message||String(error),downloadDisabled:false,downloadLabel:'RETRY DOWNLOAD',checkDisabled:false});}
}
async function installApkUpdate(){
  if(!apkUpdateReady||apkUpdateModel.installDisabled)return;
  publishApkUpdate({installDisabled:true,installLabel:'OPENING…'});
  try{
    const result=await BundleUpdater.installApk();
    if(result.needsPermission){
      publishApkUpdate({status:'Allow Techy Clicker to install unknown apps in Android Settings, return to the game, then tap CHECK & INSTALL again.',installDisabled:false,installLabel:'CHECK & INSTALL'});
    }else{
      publishApkUpdate({status:'Android package installer opened. Review and confirm the update there.',installLabel:'INSTALLER OPENED'});
    }
  }catch(error){publishApkUpdate({status:error.message||String(error),installDisabled:false,installLabel:'CHECK & INSTALL'});}
}
function readUpdaterPreferences(){
  try{return {wifiOnly:false,autoAppCheck:false,...JSON.parse(localStorage.getItem('techy-clicker-update-preferences')||'{}')};}
  catch{return {wifiOnly:false,autoAppCheck:false};}
}
function checkAutomaticApkUpdate() {
  const isWindowsDebug = runtimeEnvironment.id === 'windows-debug' && typeof window.__TAURI__?.core?.invoke === 'function';
  if (!readUpdaterPreferences().autoAppCheck || !navigator.onLine
      || (!isWindowsDebug && (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('BundleUpdater')))) {
    return Promise.resolve(false);
  }
  if (automaticApkCheckInFlight) return automaticApkCheckInFlight;
  if (Date.now() - lastAutomaticApkCheckAt < 10 * 60 * 1000) return Promise.resolve(false);
  lastAutomaticApkCheckAt = Date.now();
  automaticApkCheckInFlight = (async () => {
    if (isWindowsDebug) return checkApkUpdate({ quiet: true });
    if (runtimeEnvironment.id === 'android-unknown') await refreshAboutVersions();
    if (runtimeEnvironment.id !== 'android-debug') return false;
    return checkApkUpdate({ quiet: true });
  })()
    .finally(() => { automaticApkCheckInFlight = null; });
  return automaticApkCheckInFlight;
}

async function refreshWebCacheStatus() {
  const node = $('#dev-cache-status');
  if (!node) return;
  if (Capacitor.isNativePlatform()) {
    if (!Capacitor.isPluginAvailable('BundleUpdater')) {
      setLocalizedText(node, 'Android · custom updater not registered');
      return;
    }
    try {
      const status = await BundleUpdater.getStatus();
      setLocalizedText(node, 'Android · {status}', { status: (status.version || 'bundled') + (status.rollbackAvailable ? ' · rollback available' : '') });
    } catch { setLocalizedText(node, 'Android · bundle status unavailable'); }
    return;
  }
  if (!('serviceWorker' in navigator)) { node.textContent = 'Service worker unsupported'; return; }
  try {
    const names = await caches.keys();
    const active = names.filter(name => name.startsWith('techy-clicker-')).sort().at(-1);
    node.textContent = active || 'Not cached yet';
  } catch { node.textContent = 'Cache unavailable'; }
}

  return {
    showResourceDownloadProgressDialog,
    checkBundleUpdate,
    setupResourceDebugLogs,
    setStartupStatus,
    hideStartupCover,
    showStartupFailure,
    withStartupTimeout,
    updateResourceProgress,
    showResourceUpdateDialog,
    closeResourceUpdateDialog,
    setupNativeUpdates,
    refreshAboutVersions,
    checkApkUpdate,
    downloadApkUpdate,
    installApkUpdate,
    refreshWebCacheStatus
  };
}
