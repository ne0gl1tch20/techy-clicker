import { Capacitor, registerPlugin } from '@capacitor/core';
import { initI18n, setLocalizedText } from '../src/core/i18n.js';

initI18n('auto');

const BundleUpdater = registerPlugin('BundleUpdater');
const $ = selector => document.querySelector(selector);
const DEBUG_KEY = 'techy-clicker-debug';
const MANIFEST_URL = 'https://ne0gl1tch20.github.io/techy-clicker/updates/manifest.json';
const logs = [];
let debug = new URLSearchParams(location.search).get('debug') === '1' || localStorage.getItem(DEBUG_KEY) === 'true';
let manifest = null;

const formatBytes = bytes => {
  const value = Math.max(0, Number(bytes) || 0);
  if (value < 1048576) return (value / 1024).toFixed(0) + ' KB';
  return (value / 1048576).toFixed(2) + ' MB';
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
function addStatus(label, detail, state = 'done') {
  const row = document.createElement('div');
  row.className = 'status-step ' + state;
  const mark = document.createElement('span');
  mark.className = 'status-mark';
  mark.textContent = state === 'active' ? '◌' : state === 'error' ? '!' : '✓';
  const copy = document.createElement('div');
  const title = document.createElement('b');
  title.textContent = label;
  const description = document.createElement('small');
  description.textContent = detail;
  copy.append(title, description);
  row.append(mark, copy);
  $('#status-steps').append(row);
  return row;
}
function showError(error) {
  $('#error-panel').classList.remove('hidden');
  $('#error-message').textContent = error?.message || String(error);
  $('#download-title').textContent = 'Download paused';
  $('#download-message').textContent = 'The game was not launched because its files were not fully installed. Your next attempt can safely retry the download.';
  $('#progress-label').textContent = 'Installation stopped';
  log('ERROR', error?.message || String(error));
}
function showProgress() {
  $('#confirm-step').classList.add('hidden');
  $('#download-step').classList.remove('hidden');
  $('#error-panel').classList.add('hidden');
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
  const controller = new AbortController();
  let timer;
  try {
    const request = (async () => {
      const response = await fetch(MANIFEST_URL, { cache: 'no-store', headers: { Accept: 'application/json' }, signal: controller.signal });
      if (!response.ok) throw new Error('Update manifest returned HTTP ' + response.status);
      return await response.json();
    })();
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error('Manifest request or JSON parsing timed out after 12 seconds. Check your connection and retry.'));
      }, 12000);
    });
    const data = await Promise.race([request, timeout]);
  if (data.enabled !== true || !data.version || !data.url || !/^[a-f0-9]{64}$/i.test(data.sha256 || '')) {
    throw new Error('The published game bundle is not ready or its manifest is invalid.');
  }
  const url = new URL(data.url);
  if (url.protocol !== 'https:' || url.hostname !== 'ne0gl1tch20.github.io' || !url.pathname.startsWith('/techy-clicker/updates/')) {
    throw new Error('The game resource URL is not trusted.');
  }
    return data;
  } catch (error) {
    if (error?.name === 'AbortError') throw new Error('Manifest request was interrupted or timed out. Check your connection and retry.');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
async function prepareDownload() {
  const button = $('#confirm-download');
  button.disabled = true;
  button.textContent = 'CHECKING DOWNLOAD';
  $('#connection-status').textContent = 'Checking the latest game bundle…';
  try {
    if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('BundleUpdater')) {
      throw new Error('The native game installer is unavailable in this build.');
    }
    const status = await withTimeout(BundleUpdater.getStatus(), 5000, 'Native updater status check');
    if (status.version && status.version !== 'builtin' && status.serverPath && status.serverPath !== 'public') {
      log('BOOT', 'A game bundle is already installed; opening it.');
      $('#connection-status').textContent = 'Game already installed. Opening…';
      location.reload();
      return;
    }
    manifest = await loadManifest();
    const bytes = Number(manifest.sizeBytes || manifest.size || manifest.archiveSize) || 0;
    $('#estimated-size').textContent = bytes ? formatBytes(bytes) : 'Size unavailable';
    setLocalizedText($('#estimate-detail'), 'Game bundle v{version} · size may vary slightly', { version: manifest.version });
    $('#connection-status').textContent = 'Ready. Confirm to download and install the game.';
    button.disabled = false;
    button.textContent = 'CONFIRM AND DOWNLOAD';
    log('MANIFEST', 'Bundle v' + manifest.version + ' · estimated ' + (bytes ? formatBytes(bytes) : 'unknown size'));
  } catch (error) {
    $('#estimated-size').textContent = 'Unavailable';
    $('#estimate-detail').textContent = 'Could not check the game bundle';
    $('#connection-status').textContent = error.message || String(error);
    button.disabled = false;
    button.textContent = 'RETRY CHECK';
    log('ERROR', error.message || String(error));
  }
}
async function downloadResources() {
  if (!manifest) { await prepareDownload(); return; }
  showProgress();
  $('#error-panel').classList.add('hidden');
  setLocalizedText($('#download-title'), 'Downloading game');
  setLocalizedText($('#download-message'), 'Your game files are being downloaded, verified and installed. Keep Techy Clicker open.');
  $('#status-steps').replaceChildren();
  $('#progress-fill').style.width = '0%';
  $('#progress-percent').textContent = '0%';
  $('#progress-label').textContent = 'Starting download…';
  $('#downloaded-size').textContent = '0 MB';
  $('#total-size').textContent = formatBytes(manifest.sizeBytes || manifest.size || manifest.archiveSize);
  $('#download-speed').textContent = '—';
  $('#confirm-download').disabled = true;
  const statusRows = new Map();
  let listener;
  try {
    addStatus('Manifest checked', 'Bundle v' + manifest.version + ' · SHA-256 available');
    statusRows.set('connecting', addStatus('Connecting', 'Contacting the game resource server', 'active'));
    listener = await withTimeout(BundleUpdater.addListener('downloadProgress', event => {
      const phase = event.phase || 'downloading';
      const percent = Number(event.percent);
      const downloaded = Number(event.downloadedBytes) || 0;
      const total = Number(event.totalBytes) || Number(manifest.sizeBytes || manifest.size || 0);
      if (percent >= 0) {
        $('#progress-fill').style.width = Math.min(100, percent) + '%';
        $('#progress-percent').textContent = Math.round(percent) + '%';
      }
      $('#downloaded-size').textContent = formatBytes(downloaded);
      if (total > 0) $('#total-size').textContent = formatBytes(total);
      $('#download-speed').textContent = event.bytesPerSecond > 0 ? formatBytes(event.bytesPerSecond) + '/s' : '—';
      const labels = {
        connecting: ['Connecting', 'Connected to the resource server'],
        downloading: ['Downloading', formatBytes(downloaded) + (total > 0 ? ' of ' + formatBytes(total) : ' downloaded')],
        verifying: ['Verifying', 'Checking the SHA-256 checksum'],
        installing: ['Installing', 'Extracting and activating game resources']
      };
      const [title, detail] = labels[phase] || ['Working', phase];
      $('#progress-label').textContent = detail;
      for (const [key, row] of statusRows) {
        if (key !== phase && row.classList.contains('active')) {
          row.classList.remove('active');
          row.classList.add('done');
          row.querySelector('.status-mark').textContent = '✓';
        }
      }
      let row = statusRows.get(phase);
      if (!row) {
        row = addStatus(title, detail, phase === 'connecting' || phase === 'downloading' ? 'active' : 'done');
        statusRows.set(phase, row);
      } else {
        row.classList.toggle('active', phase === 'connecting' || phase === 'downloading');
        row.classList.toggle('done', phase !== 'connecting' && phase !== 'downloading');
        row.querySelector('.status-mark').textContent = phase === 'connecting' || phase === 'downloading' ? '◌' : '✓';
        row.querySelector('small').textContent = detail;
      }
      log(phase.toUpperCase(), detail + (event.bytesPerSecond > 0 ? ' · ' + formatBytes(event.bytesPerSecond) + '/s' : ''));
    }), 5000, 'Download progress listener registration');
    await withTimeout(BundleUpdater.install({ url: manifest.url, version: manifest.version, sha256: manifest.sha256 }), 300000, 'Game resource download and installation');
    $('#progress-fill').style.width = '100%';
    $('#progress-percent').textContent = '100%';
    $('#progress-label').textContent = 'Installed successfully';
    addStatus('Ready to play', 'Launching the full game. Profile setup happens inside the game.', 'done');
    $('#download-title').textContent = 'Game installed';
    $('#download-message').textContent = 'Opening the full game. You will create your player profile and choose a save slot next.';
    log('SUCCESS', 'Game bundle installed; handing off to main HTML');
    setTimeout(() => location.reload(), 650);
  } catch (error) {
    showError(error);
  } finally {
    try { await withTimeout(Promise.resolve(listener?.remove()), 2000, 'Progress listener cleanup'); } catch {}
    $('#confirm-download').disabled = false;
  }
}
$('#confirm-download').addEventListener('click', () => {
  if (!manifest) { prepareDownload(); return; }
  downloadResources();
});
$('#error-retry').addEventListener('click', downloadResources);
$('#copy-logs').addEventListener('click', () => navigator.clipboard?.writeText(logs.map(x => '[' + x.time + '] ' + x.level + ' ' + x.message).join('\n')));
$('#export-logs').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([logs.map(x => '[' + x.time + '] ' + x.level + ' ' + x.message).join('\n')], { type: 'text/plain' }));
  a.download = 'techy-clicker-bootstrap.log';
  a.click();
  URL.revokeObjectURL(a.href);
});
// App metadata is optional. Never let a stalled native metadata bridge prevent
// the downloader from initializing and enabling its retry controls.
if (debug) $('#debug-panel').classList.remove('hidden');
log('BOOT', 'Minimal download-only bootstrap initialized');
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
await prepareDownload();