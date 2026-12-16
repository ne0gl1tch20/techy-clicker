import { Capacitor, registerPlugin } from '@capacitor/core';
import { App } from '@capacitor/app';
import { initI18n, setLocalizedText } from '../src/core/i18n.js';
import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/jetbrains-mono';

initI18n('auto');

const BundleUpdater = registerPlugin('BundleUpdater');
const $ = selector => document.querySelector(selector);
const DEBUG_KEY = 'techy-clicker-debug';
const MANIFEST_URLS = [
  { name: 'GitHub Releases', url: 'https://github.com/ne0gl1tch20/techy-clicker/releases/download/debug-latest/manifest.json' },
  { name: 'GitHub Pages', url: 'https://ne0gl1tch20.github.io/techy-clicker/updates/manifest.json' }
];
const logs = [];
let debug = new URLSearchParams(location.search).get('debug') === '1';
try { debug = debug || localStorage.getItem(DEBUG_KEY) === 'true'; } catch {}
let manifest = null;
let downloadInProgress = false;
let failureRetryAction = 'download';

const formatBytes = bytes => {
  const value = Math.max(0, Number(bytes) || 0);
  if (value < 1048576) return Math.round(value / 1024) + ' KB';
  return (value / 1048576).toFixed(2) + ' MB';
};
const formatRate = bytes => formatBytes(bytes) + '/s';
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
  if (!navigator.onLine) throw new Error('No internet connection. Connect to Wi-Fi or mobile data and retry.');
  const errors = [];
  for (const source of MANIFEST_URLS) {
    const controller = new AbortController();
    let timer;
    try {
      log('MANIFEST', 'Trying ' + source.name + ' first-priority order.');
      const request = (async () => {
        const response = await fetch(source.url, { cache: 'no-store', headers: { Accept: 'application/json' }, signal: controller.signal });
        if (!response.ok) throw new Error(source.name + ' manifest returned HTTP ' + response.status);
        const data = await response.json();
        if (data.enabled !== true || !data.version || !data.url || !/^[a-f0-9]{64}$/i.test(data.sha256 || '')) {
          throw new Error(source.name + ' manifest is disabled, incomplete or has an invalid SHA-256 checksum.');
        }
        const url = new URL(data.url);
        const releaseAsset = url.protocol === 'https:' && url.hostname === 'github.com' &&
          url.pathname === '/ne0gl1tch20/techy-clicker/releases/download/debug-latest/techy-clicker-resources.zip';
        const pagesAsset = url.protocol === 'https:' && url.hostname === 'ne0gl1tch20.github.io' &&
          url.pathname === '/techy-clicker/updates/techy-clicker-resources.zip';
        if (!releaseAsset && !pagesAsset) throw new Error(source.name + ' manifest contains an untrusted resource URL.');
        return data;
      })();
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error(source.name + ' manifest request or JSON parsing timed out after 32 seconds.'));
        }, 32000);
      });
      const data = await Promise.race([request, timeout]);
      log('MANIFEST', 'Using ' + source.name + ' manifest · v' + data.version);
      return data;
    } catch (error) {
      const message = error?.name === 'AbortError'
        ? source.name + ' manifest request was interrupted or timed out.'
        : (error?.message || String(error));
      errors.push(source.name + ': ' + message);
      log('WARN', source.name + ' unavailable; trying the next source. ' + message);
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error('Could not load game resources from GitHub Releases or GitHub Pages. ' + errors.join(' | '));
}
async function prepareDownload() {
  if (downloadInProgress) return;
  const button = $('#confirm-download');
  button.disabled = true;
  clearError();
  setStatus('Checking game resources…', 'Connecting to the resource server.');
  setProgress(-1);
  try {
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
void withTimeout(Promise.resolve().then(() => BundleUpdater.getAppInfo()), 2500, 'Native app metadata check')
  .then(info => {
    debug = debug || info?.channel === 'debug';
    if (info?.channel === 'debug') {
      try { localStorage.setItem(DEBUG_KEY, 'true'); } catch {}
    }
    if (debug) $('#debug-panel').classList.remove('hidden');
    log('BOOT', 'Native app metadata loaded · ' + (info?.channel || 'unknown') + ' channel');
  })
  .catch(error => log('WARN', 'Native app metadata unavailable; continuing without it: ' + (error.message || String(error))));
void prepareDownload();
