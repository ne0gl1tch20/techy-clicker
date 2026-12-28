import { Capacitor, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
import { initI18n, setLocalizedText } from '../src/core/i18n.js';
import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/jetbrains-mono';

initI18n('auto');

const BundleUpdater = registerPlugin('BundleUpdater');
const isWindowsBootloader = Boolean(window.__TAURI__?.core?.invoke);
const windowsInvoke = (command, args = {}) => window.__TAURI__.core.invoke(command, args);
const $ = selector => document.querySelector(selector);
const DEBUG_KEY = 'techy-clicker-debug';
const logs = [];
let debug = isWindowsBootloader || new URLSearchParams(location.search).get('debug') === '1';
try { debug = debug || localStorage.getItem(DEBUG_KEY) === 'true'; } catch {}
let manifest = null;
let downloadInProgress = false;
let failureRetryAction = 'download';

const formatBytes = bytes => {
  const value = Math.max(0, Number(bytes) || 0);
  if (value < 1048576) return Math.round(value / 1024) + ' KB';
  return (value / 1048576).toFixed(2) + ' MB';
};
const formatRate = bytes => {
  const value = Math.max(0, Number(bytes) || 0);
  if (value >= 1048576) return (value / 1048576).toFixed(2) + ' MB/s';
  if (value >= 1024) return (value / 1024).toFixed(1) + ' KB/s';
  return Math.round(value) + ' B/s';
};
const log = (level, message) => {
  const row = { time: new Date().toLocaleTimeString(), level, message: String(message) };
  logs.push(row);
  if (logs.length > 300) logs.shift();
  if (debug) {
    $('#debug-panel').classList.remove('hidden');
    $('#logs').textContent = logs.map(x => '[' + x.time + '] ' + x.level + ' ' + x.message).join('\n');
    $('#logs').scrollTop = $('#logs').scrollHeight;
  }
};
function setStatus(title, detail = '') {
  $('#download-status').textContent = title;
  $('#download-detail').textContent = detail;
}
function setProgress(percent, downloaded = 0, total = 0, speed = 0) {
  const known = Number.isFinite(percent) && percent >= 0;
  const safePercent = known ? Math.max(0, Math.min(100, percent)) : 0;
  $('#progress-fill').style.width = safePercent + '%';
  $('#progress-fill').classList.toggle('indeterminate', !known);
  $('#progress-meta').textContent =
    (known ? Math.round(safePercent) + '%' : '—') + ' • ' +
    formatBytes(downloaded) + ' / ' + (total > 0 ? formatBytes(total) : '—') + ' • ' +
    formatRate(speed);
  const bar = $('#download-progress');
  if (known) bar.setAttribute('aria-valuenow', String(Math.round(safePercent)));
  else bar.removeAttribute('aria-valuenow');
  bar.setAttribute('aria-busy', String(!known || safePercent < 100));
}
function showConfirmation() {
  $('#confirm-dialog').classList.remove('hidden');
  $('#confirm-dialog').setAttribute('aria-hidden', 'false');
}
function closeConfirmation() {
  $('#confirm-dialog').classList.add('hidden');
  $('#confirm-dialog').setAttribute('aria-hidden', 'true');
}
function showFailure(error, retryAction = 'download') {
  downloadInProgress = false;
  failureRetryAction = retryAction;
  $('#download-spinner').classList.add('hidden');
  $('#failure-title').textContent = retryAction === 'check' ? 'Could not check game resources' : 'Download interrupted';
  $('#failure-message').textContent = error?.message || String(error);
  $('#error-retry').textContent = retryAction === 'check' ? 'RETRY CONNECTION' : 'RETRY DOWNLOAD';
  $('#failure-dialog').classList.remove('hidden');
  $('#failure-dialog').setAttribute('aria-hidden', 'false');
  setStatus(retryAction === 'check' ? 'Could not check game resources' : 'Download interrupted',
    'Your game has not started. Review the error and try again.');
  log('ERROR', error?.message || String(error));
}
function closeFailure() {
  $('#failure-dialog').classList.add('hidden');
  $('#failure-dialog').setAttribute('aria-hidden', 'true');
}
function clearError() {
  closeFailure();
  $('#download-spinner').classList.remove('hidden');
}
async function withTimeout(promise, milliseconds, stage) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(stage + ' timed out after ' + Math.round(milliseconds / 1000) + ' seconds. Check your connection and retry.')), milliseconds);
      })
    ]);
  } finally { clearTimeout(timer); }
}
async function loadManifest() {
  if (isWindowsBootloader) {
    if (!navigator.onLine) throw new Error('No internet connection.');
    const data = await withTimeout(windowsInvoke('get_resource_manifest'), 32000, 'Windows resource manifest check');
    if (data.enabled !== true || !data.version || !data.url || !/^[a-f0-9]{64}$/i.test(data.sha256 || '')) throw new Error('The published game bundle is not ready or its manifest is invalid.');
    log('MANIFEST', 'Windows bootloader selected verified manifest v' + data.version);
    return data;
  }
  if (!navigator.onLine) throw new Error('No internet connection. Connect to Wi-Fi or mobile data and retry.');
  if (!Capacitor.isNativePlatform() || typeof BundleUpdater.getManifest !== 'function') {
    throw new Error('The native Releases-first resource manifest service is unavailable in this build.');
  }
  const data = await withTimeout(
    BundleUpdater.getManifest(),
    32000,
    'Manifest request or JSON parsing timed out after 32 seconds. Check your connection and retry.'
  );
  if (data.enabled !== true || !data.version || !data.url || !/^[a-f0-9]{64}$/i.test(data.sha256 || '')) {
    throw new Error('The published game bundle is not ready or its manifest is invalid.');
  }
  const url = new URL(data.url);
  const releaseAsset = url.protocol === 'https:' && url.hostname === 'github.com' &&
    url.pathname === '/ne0gl1tch20/techy-clicker/releases/download/debug-latest/techy-clicker-resources.zip';
  const pagesAsset = url.protocol === 'https:' && url.hostname === 'ne0gl1tch20.github.io' &&
    url.pathname === '/techy-clicker/updates/techy-clicker-resources.zip';
  if (!releaseAsset && !pagesAsset) throw new Error('The game resource URL is not trusted.');
  log('MANIFEST', 'Native updater selected verified manifest v' + data.version + ' · ' +
    (releaseAsset ? 'GitHub Releases' : 'GitHub Pages fallback'));
  return data;
}
async function prepareDownload() {
  if (downloadInProgress) return;
  const button = $('#confirm-download');
  button.disabled = true;
  clearError();
  setStatus('Checking game resources…', 'Connecting to the resource server.');
  setProgress(-1);
  try {
    if (isWindowsBootloader) {
      const status = await withTimeout(windowsInvoke('get_resource_status'), 5000, 'Windows resource status check');
      try {
        manifest = await loadManifest();
        if (status.version && status.version === manifest.version) {
          setStatus('Game resources are up to date', 'Opening Techy Clicker…');
          setProgress(100);
          await windowsInvoke('launch_game');
          return;
        }
      } catch (error) {
        if (status.version) {
          log('WARN', 'Could not check for updates; opening verified cached resources: ' + (error?.message || String(error)));
          setStatus('Opening installed game', 'Offline · using verified cached resources v' + status.version);
          setProgress(100);
          await windowsInvoke('launch_game');
          return;
        }
        throw error;
      }
      const bytes = Number(manifest.sizeBytes || manifest.size || manifest.archiveSize) || 0;
      $('#estimated-size').textContent = bytes ? formatBytes(bytes) : 'Size unavailable';
      setLocalizedText($('#estimate-detail'), 'Game bundle v{version}. The final download size may vary slightly.', { version: manifest.version });
      $('#confirm-download').disabled = false;
      setStatus(status.version ? 'Game update ready' : 'Download ready', 'Review the download details to continue.');
      setProgress(0, 0, bytes, 0);
      $('#download-spinner').classList.add('hidden');
      showConfirmation();
      return;
    }
    if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('BundleUpdater')) {
      throw new Error('The native game installer is unavailable in this build.');
    }
    const status = await withTimeout(BundleUpdater.getStatus(), 5000, 'Native updater status check');
    if (status.version && status.version !== 'builtin' && status.serverPath && status.serverPath !== 'public') {
      log('BOOT', 'A game bundle is already installed; opening it.');
      setStatus('Game resources already installed', 'Opening Techy Clicker…');
      setProgress(100);
      location.reload();
      return;
    }
    manifest = await loadManifest();
    const bytes = Number(manifest.sizeBytes || manifest.size || manifest.archiveSize) || 0;
    $('#estimated-size').textContent = bytes ? formatBytes(bytes) : 'Size unavailable';
    setLocalizedText($('#estimate-detail'), 'Game bundle v{version}. The final download size may vary slightly.', { version: manifest.version });
    button.disabled = false;
    setStatus('Download ready', 'Review the download details to continue.');
    setProgress(0, 0, bytes, 0);
    $('#download-spinner').classList.add('hidden');
    showConfirmation();
    log('MANIFEST', 'Bundle v' + manifest.version + ' · estimated ' + (bytes ? formatBytes(bytes) : 'unknown size'));
  } catch (error) {
    manifest = null;
    setStatus('Could not check game resources', 'Check your internet connection and try again.');
    showFailure(error, 'check');
  } finally {
    button.disabled = false;
  }
}
async function downloadResources() {
  if (downloadInProgress) return;
  if (!manifest) { await prepareDownload(); return; }
  if (!(await ensureWifiForDownload())) {
    $('#confirm-download').disabled = false;
    return;
  }
  if (isWindowsBootloader) {
    downloadInProgress = true;
    closeConfirmation();
    clearError();
    $('#confirm-download').disabled = true;
    setStatus('Downloading game resources…', 'Verifying and installing the game bundle.');
    setProgress(-1, 0, Number(manifest.sizeBytes || 0), 0);
    let unlisten;
    try {
      if (window.__TAURI__?.event?.listen) {
        try {
          unlisten = await window.__TAURI__.event.listen('resource-progress', event => {
            const value = event.payload || {};
            const percent = Number(value.percent);
            setStatus(value.status || 'Preparing game resources…', 'The existing installation remains safe until verification completes.');
            setProgress(Number.isFinite(percent) ? percent : -1, Number(value.downloadedBytes) || 0, Number(value.totalBytes) || 0, Number(value.bytesPerSecond) || 0);
          });
        } catch (listenerError) {
          log('WARN', 'Progress event listener unavailable; download will continue without live progress: ' + (listenerError?.message || String(listenerError)));
        }
      }
      await windowsInvoke('install_resource_bundle', { version: manifest.version, url: manifest.url, sha256: manifest.sha256 });
      setStatus('Game resources verified', 'Launching Techy Clicker…');
      setProgress(100);
      log('SUCCESS', 'Resource bundle verified and installed · v' + manifest.version);
      await windowsInvoke('launch_game');
    } catch (error) {
      showFailure(error, 'download');
    } finally {
      try { await unlisten?.(); } catch {}
      downloadInProgress = false;
      $('#confirm-download').disabled = false;
    }
    return;
  }
  downloadInProgress = true;
  closeConfirmation();
  clearError();
  setStatus('Downloading resources…', 'Keep Techy Clicker open while the game files are installed.');
  setProgress(0, 0, Number(manifest.sizeBytes || manifest.size || manifest.archiveSize) || 0, 0);
  $('#confirm-download').disabled = true;
  let listener;
  try {
    listener = await withTimeout(BundleUpdater.addListener('downloadProgress', event => {
      const phase = event.phase || 'downloading';
      const percent = Number(event.percent);
      const downloaded = Number(event.downloadedBytes) || 0;
      const total = Number(event.totalBytes) || Number(manifest.sizeBytes || manifest.size || manifest.archiveSize) || 0;
      const speed = Number(event.bytesPerSecond) || 0;
      if (phase === 'connecting') {
        setStatus('Connecting to resource server…', 'Preparing the download.');
        setProgress(-1, downloaded, total, speed);
      } else if (phase === 'downloading') {
        setStatus('Downloading resources…', 'Downloading the game bundle.');
        setProgress(percent, downloaded, total, speed);
      } else if (phase === 'verifying') {
        setStatus('Verifying file integrity…', 'Checking the downloaded archive checksum.');
        setProgress(-1, downloaded || total, total, speed);
      } else if (phase === 'preparing') {
        setStatus('Installing resources…', 'Finishing resource installation.');
        setProgress(-1, downloaded || total, total, speed);
      } else {
        setProgress(percent, downloaded, total, speed);
      }
      log(phase.toUpperCase(), $('#progress-meta').textContent);
    }), 5000, 'Download progress listener registration');
    const staged = await withTimeout(BundleUpdater.install({
      url: manifest.url,
      version: manifest.version,
      sha256: manifest.sha256
    }), 300000, 'Game resource download and verification');
    setStatus('Activating resources…', 'Switching to the verified game bundle.');
    setProgress(-1);
    await withTimeout(BundleUpdater.activate({ version: manifest.version }), 10000, 'Game resource activation');
    setStatus('Loading main.html…', 'Opening the installed game interface.');
    setProgress(-1);
    log('SUCCESS', 'Verified game bundle activated; loading main HTML');
    setTimeout(() => location.reload(), 650);
  } catch (error) {
    showFailure(error, 'download');
  } finally {
    try { await withTimeout(Promise.resolve(listener?.remove()), 2000, 'Progress listener cleanup'); } catch {}
    downloadInProgress = false;
    $('#confirm-download').disabled = false;
  }
}

const UPDATE_PREFS_KEY = 'techy-clicker-update-preferences';
let apkUpdate = null;
let apkDownloading = false;
let apkDownloaded = false;
function readUpdatePrefs() {
  try { return { wifiOnly: false, autoAppCheck: false, ...JSON.parse(localStorage.getItem(UPDATE_PREFS_KEY) || '{}') }; }
  catch { return { wifiOnly: false, autoAppCheck: false }; }
}
function writeUpdatePrefs(prefs) {
  try { localStorage.setItem(UPDATE_PREFS_KEY, JSON.stringify(prefs)); } catch (error) { log('WARN', 'Could not save updater preferences: ' + error.message); }
}
function openBootstrapSettings() {
  const prefs = readUpdatePrefs();
  $('#bootstrap-wifi-only').checked = !!prefs.wifiOnly;
  $('#bootstrap-auto-app-check').checked = !!prefs.autoAppCheck;
  $('#bootstrap-settings-dialog').classList.remove('hidden');
}
async function ensureWifiForDownload() {
  if (isWindowsBootloader || !readUpdatePrefs().wifiOnly) return true;
  if (!Capacitor.isNativePlatform() || typeof BundleUpdater.getNetworkStatus !== 'function') {
    setStatus('Wi-Fi required', 'Connect to Wi-Fi or turn off Wi-Fi only in Bootstrap Settings.');
    return false;
  }
  try {
    const network = await BundleUpdater.getNetworkStatus();
    if (network.wifi) return true;
    setStatus('Waiting for Wi-Fi', 'Connect to Wi-Fi or change Bootstrap Settings before downloading.');
    return false;
  } catch (error) {
    setStatus('Could not verify Wi-Fi', 'The download is paused because Wi-Fi status could not be confirmed. Retry when connected.');
    log('WARN', 'Wi-Fi-only download check failed closed: ' + (error?.message || String(error)));
    return false;
  }
}
function formatApkProgress(event) {
  const bytes = Number(event.downloadedBytes) || 0;
  const total = Number(event.totalBytes) || 0;
  const speed = Number(event.bytesPerSecond) || 0;
  const format = value => value < 1048576 ? Math.round(value / 1024) + ' KB' : (value / 1048576).toFixed(2) + ' MB';
  const rate = format(speed) + '/s';
  const percent = Number(event.percent);
  const known = Number.isFinite(percent) && percent >= 0 && total > 0;
  $('#apk-progress-fill').style.width = (known ? Math.min(100, percent) : 0) + '%';
  $('#apk-progress-fill').classList.toggle('indeterminate', !known);
  $('#apk-progress-meta').textContent = (known ? Math.round(percent) + '%' : '—') + ' • ' + format(bytes) + ' / ' + (total ? format(total) : '—') + ' • ' + rate;
}
function openApkDialog() {
  $('#apk-update-dialog').classList.remove('hidden');
  $('#apk-update-dialog').setAttribute('aria-hidden', 'false');
}
function closeApkDialog() {
  $('#apk-update-dialog').classList.add('hidden');
  $('#apk-update-dialog').setAttribute('aria-hidden', 'true');
  if (apkDownloading && typeof BundleUpdater.cancelApkDownload === 'function') {
    void BundleUpdater.cancelApkDownload();
    apkDownloading = false;
  }
}
async function checkDebugApk({ quiet = false } = {}) {
  const status = $('#apk-update-status'), action = $('#apk-update-action');
  if (isWindowsBootloader) {
    if (!quiet) {
      status.textContent = 'Checking GitHub Releases for the latest Windows installer…';
      action.disabled = true;
      action.textContent = 'CHECKING…';
    }
    try {
      apkUpdate = await withTimeout(windowsInvoke('check_windows_app_update'), 20000, 'Windows installer update check');
      if (!apkUpdate.updateAvailable) {
        if (!quiet) {
          status.textContent = 'You already have the latest Windows Debug installer.';
          action.disabled = true;
          action.textContent = 'UP TO DATE';
        }
        log('UPDATE', 'Windows installer is up to date · ' + (apkUpdate.updatedAt || 'latest release'));
        return;
      }
      if (quiet) openApkDialog();
      status.textContent = 'Windows installer update available · ' + (Number(apkUpdate.sizeBytes) ? (apkUpdate.sizeBytes / 1048576).toFixed(2) + ' MB' : 'size unavailable') + '. Download the latest installer from GitHub Releases.';
      action.disabled = false;
      action.textContent = 'OPEN GITHUB RELEASE';
      log('UPDATE', 'New Windows installer is available · ' + (apkUpdate.updatedAt || 'latest release'));
    } catch (error) {
      if (quiet) log('WARN', 'Automatic Windows installer update check failed: ' + (error?.message || String(error)));
      else {
        status.textContent = error?.message || String(error);
        action.disabled = false;
        action.textContent = 'RETRY CHECK';
      }
    }
    return;
  }
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('BundleUpdater')) {
    if (!quiet) {
      status.textContent = 'APK updates require the installed Android app.';
      action.disabled = true;
      action.textContent = 'UNAVAILABLE';
    }
    return;
  }
  if (!quiet) {
    status.textContent = 'Checking GitHub Releases for the latest Debug APK…';
    action.disabled = true;
    action.textContent = 'Checking…';
  }
  try {
    apkUpdate = await BundleUpdater.checkAppUpdate();
    if (!apkUpdate.updateAvailable) {
      if (!quiet) {
        status.textContent = 'You already have the latest Debug build · v' + apkUpdate.installedVersion + ' · build #' + apkUpdate.installedBuildNumber + '.';
        action.disabled = true;
        action.textContent = 'UP TO DATE';
      }
      return;
    }
    if (quiet) openApkDialog();
    status.textContent = 'Debug update available · v' + apkUpdate.version + ' · build #' + apkUpdate.buildNumber + ' · ' + (Number(apkUpdate.sizeBytes) ? (apkUpdate.sizeBytes / 1048576).toFixed(2) + ' MB' : 'size unavailable') + '.';
    action.disabled = false;
    action.textContent = 'DOWNLOAD UPDATE';
  } catch (error) {
    if (quiet) log('WARN', 'Automatic Debug APK check failed: ' + (error?.message || String(error)));
    else {
      status.textContent = error?.message || String(error);
      action.disabled = false;
      action.textContent = 'RETRY CHECK';
    }
  }
}
async function startApkDownload() {
  const action = $('#apk-update-action'), status = $('#apk-update-status');
  if (isWindowsBootloader) {
    action.disabled = true;
    action.textContent = 'OPENING GITHUB…';
    try {
      await windowsInvoke('open_windows_release');
      status.textContent = 'GitHub Releases opened. Download “Techy Clicker Debug Setup.exe”, close Techy Clicker, then run the installer to update.';
      action.disabled = true;
      action.textContent = 'RELEASE OPENED';
      log('UPDATE', 'Opened GitHub Release page for the Windows Debug installer.');
    } catch (error) {
      status.textContent = error?.message || String(error);
      action.disabled = false;
      action.textContent = 'OPEN GITHUB RELEASE';
    }
    return;
  }
  if (!apkUpdate) { await checkDebugApk(); return; }
  if (apkDownloaded) {
    action.disabled = true; action.textContent = 'OPENING INSTALLER…';
    try {
      const result = await BundleUpdater.installApk();
      if (result.needsPermission) {
        status.textContent = 'Allow Techy Clicker to install unknown apps in Android Settings, return here, then tap CHECK & INSTALL again.';
        action.disabled = false; action.textContent = 'CHECK & INSTALL';
      } else {
        status.textContent = 'Android package installer opened. Confirm the update in Android.';
        action.disabled = true; action.textContent = 'INSTALLER OPENED';
      }
    } catch (error) { status.textContent = error?.message || String(error); action.disabled = false; action.textContent = 'CHECK & INSTALL'; }
    return;
  }
  if (!(await ensureWifiForDownload())) { action.disabled = false; action.textContent = 'RETRY DOWNLOAD'; return; }
  apkDownloading = true; action.disabled = true; action.textContent = 'DOWNLOADING…';
  $('#apk-update-progress').classList.remove('hidden');
  let listener;
  try {
    listener = await BundleUpdater.addListener('apkDownloadProgress', event => {
      formatApkProgress(event);
      if (event.phase === 'connecting') status.textContent = 'Connecting to GitHub…';
      else status.textContent = 'Downloading Debug APK…';
    });
    await BundleUpdater.downloadApk({ url: apkUpdate.url, name: apkUpdate.name, digest: apkUpdate.digest || '', sizeBytes: apkUpdate.sizeBytes });
    apkDownloaded = true;
    status.textContent = 'Download complete. Android will ask you to confirm installation.';
    action.disabled = false; action.textContent = 'CHECK & INSTALL';
  } catch (error) {
    status.textContent = error?.message || String(error);
    action.disabled = false; action.textContent = 'RETRY DOWNLOAD';
  } finally {
    apkDownloading = false;
    try { await listener?.remove(); } catch {}
  }
}
$('#bootstrap-settings-open').addEventListener('click', openBootstrapSettings);
$('#bootstrap-settings-close').addEventListener('click', () => $('#bootstrap-settings-dialog').classList.add('hidden'));
$('#bootstrap-wifi-only').addEventListener('change', event => writeUpdatePrefs({ ...readUpdatePrefs(), wifiOnly: event.target.checked }));
$('#bootstrap-auto-app-check').addEventListener('change', event => writeUpdatePrefs({ ...readUpdatePrefs(), autoAppCheck: event.target.checked }));
$('#open-apk-updater').addEventListener('click', () => { openApkDialog(); void checkDebugApk(); });
$('#apk-update-close').addEventListener('click', closeApkDialog);
$('#apk-update-action').addEventListener('click', startApkDownload);

$('#confirm-download').addEventListener('click', downloadResources);
$('#cancel-download').addEventListener('click', () => {
  closeConfirmation();
  $('#download-spinner').classList.add('hidden');
  setStatus('Download waiting', 'Your resources have not been downloaded yet.');
  $('#open-confirmation').classList.remove('hidden');
});
$('#open-confirmation').addEventListener('click', showConfirmation);
$('#error-retry').addEventListener('click', () => {
  closeFailure();
  if (failureRetryAction === 'check') void prepareDownload();
  else void downloadResources();
});
$('#dismiss-failure').addEventListener('click', async () => {
  // A failed bootstrap cannot continue into the game, so closing the error exits the native app.
  if (isWindowsBootloader) {
    try { await windowsInvoke('exit_app'); } catch (error) { log('ERROR', 'Could not close the app: ' + (error?.message || String(error))); }
    return;
  }
  if (Capacitor.isNativePlatform()) {
    try { await App.exitApp(); }
    catch (error) { log('ERROR', 'Could not close the app: ' + (error?.message || String(error))); }
    return;
  }
  // Browser previews cannot close their own tab reliably; navigate away from the bootstrap instead.
  if (history.length > 1) history.back();
  else window.close();
});
$('#copy-logs').addEventListener('click', () => navigator.clipboard?.writeText(logs.map(x => '[' + x.time + '] ' + x.level + ' ' + x.message).join('\n')));
$('#export-logs').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([logs.map(x => '[' + x.time + '] ' + x.level + ' ' + x.message).join('\n')], { type: 'text/plain' }));
  a.download = 'techy-clicker-bootstrap.log';
  a.click();
  URL.revokeObjectURL(a.href);
});
if (debug) $('#debug-panel').classList.remove('hidden');
log('BOOT', 'Minimal resource bootstrap initialized');
if (isWindowsBootloader) {
  log('BOOT', 'Windows standalone resource bootloader initialized');
  if (readUpdatePrefs().autoAppCheck) setTimeout(() => { void checkDebugApk({ quiet: true }); }, 900);
} else void withTimeout(Promise.resolve().then(() => BundleUpdater.getAppInfo()), 2500, 'Native app metadata check')
  .then(info => {
    debug = debug || info?.channel === 'debug';
    if (info?.channel === 'debug') {
      try { localStorage.setItem(DEBUG_KEY, 'true'); } catch {}
    }
    if (debug) $('#debug-panel').classList.remove('hidden');
    log('BOOT', 'Native app metadata loaded · ' + (info?.channel || 'unknown') + ' channel');
  })
  .catch(error => log('WARN', 'Native app metadata unavailable; continuing without it: ' + (error.message || String(error))))
  .finally(() => {
    if (readUpdatePrefs().autoAppCheck) {
      setTimeout(() => { void checkDebugApk({ quiet: true }); }, 900);
      log('UPDATE', 'Automatic Debug APK check enabled by user preference.');
    }
  });
void prepareDownload();
