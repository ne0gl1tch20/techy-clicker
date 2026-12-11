import { setActiveSaveSlot } from './database.js';
import { registerPlugin } from '@capacitor/core';

const SharedAudio = registerPlugin('SharedAudio');
const BundleUpdater = registerPlugin('BundleUpdater');

const STORAGE_KEY = 'techy-clicker-launcher-v1';

const $ = (selector, root = document) => root.querySelector(selector);
const debugEnabled = () => new URLSearchParams(location.search).get('debug') === '1' ||
  localStorage.getItem('techy-clicker-debug') === 'true' || import.meta.env.VITE_BUILD_CHANNEL === 'debug' || import.meta.env.DEV;

function log(level, message) {
  const entry = { time: new Date().toLocaleTimeString(), level, message };
  window.dispatchEvent(new CustomEvent('launcher-log', { detail: entry }));
  if (level === 'ERROR') console.error('[LAUNCHER]', message);
  else console.info('[LAUNCHER]', message);
}

function accountId() {
  if (crypto.randomUUID) return 'TC-' + crypto.randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase();
  return 'TC-' + Array.from(crypto.getRandomValues(new Uint8Array(6)), value => value.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function getLauncherProfile() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); }
  catch { return null; }
}

export async function updateLauncherProfile(changes) {
  const current = getLauncherProfile();
  if (!current?.setupComplete || !current.accountId) throw new Error('Player profile is not available.');
  const next = { ...current, displayName: String(changes.displayName || current.displayName).trim().slice(0, 24) || current.displayName, avatar: changes.avatar || current.avatar, banner: changes.banner || current.banner, updatedAt: Date.now() };
  const serialized = JSON.stringify(next);
  localStorage.setItem(STORAGE_KEY, serialized);
  try { await SharedAudio.setLauncherProfile({ value: serialized }); } catch (error) { log('WARN', 'Native profile sync unavailable: ' + (error.message || String(error))); }
  return next;
}

export function isLauncherDebugEnabled() { return debugEnabled(); }

export function isInitialSetupComplete() {
  return Boolean(getLauncherProfile()?.setupComplete);
}

async function restoreNativeLauncherProfile() {
  try {
    // Native bridge calls can remain pending if the WebView bridge is stale.
    // Profile setup must still initialize from localStorage and remain usable.
    const stored = await Promise.race([
      SharedAudio.getLauncherProfile(),
      new Promise(resolve => setTimeout(() => resolve(null), 1500))
    ]);
    if (stored?.value) {
      const profile = JSON.parse(stored.value);
      if (profile?.setupComplete && profile.accountId) localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } else {
      log('WARN', 'Native profile restore timed out or returned no profile; continuing with local profile data');
    }
  } catch (error) { log('WARN', 'Native profile restore unavailable: ' + (error.message || String(error))); }
}

export async function runFirstLaunchSetup() {
  await restoreNativeLauncherProfile();
  const overlay = $('#first-launch');
  if (!overlay) return false;
  if (isInitialSetupComplete()) {
    overlay.classList.add('is-hidden');
    overlay.setAttribute('aria-hidden', 'true');
    log('PROFILE', 'Existing player profile restored; skipping first-time setup');
    return false;
  }
  const form = $('#launcher-profile-form');
  const nameInput = $('#launcher-display-name');
  const idLabel = $('#launcher-account-id');
  const logs = $('#launcher-live-logs');
  const debugPanel = $('#launcher-debug-panel');
  const debug = debugEnabled();
  debugPanel?.classList.toggle('hidden', !debug);
  let selectedAvatar = '◈';
  let selectedBanner = 'aurora';
  let selectedSlot = 'slot-1';
  let id = accountId();
  idLabel.textContent = id;
  const previewName = $('#launcher-preview-name');
  const previewAvatar = $('#launcher-preview-avatar');
  nameInput.addEventListener('input', () => { previewName.textContent = nameInput.value.trim() || 'New Player'; });

  const appendLog = event => {
    if (!debug || !logs) return;
    const line = document.createElement('div');
    line.className = 'launcher-log-line';
    line.textContent = '[' + event.time + '] ' + event.level + ' ' + event.message;
    logs.append(line);
    logs.scrollTop = logs.scrollHeight;
  };
  window.addEventListener('launcher-log', appendLog);
  const resourceStatus = $('#launcher-resource-status');
  // The bootstrap only opens this page after the game bundle was downloaded,
  // hash-verified and installed. Show that confirmed state immediately.
  // The native status query below is diagnostic only and may never resolve.
  if (resourceStatus) resourceStatus.textContent = '✓ GAME RESOURCES READY · CREATE YOUR PROFILE TO CONTINUE';
  Promise.resolve()
    .then(() => BundleUpdater.getStatus())
    .then(bundle => {
      const version = bundle?.version && bundle.version !== 'builtin' ? bundle.version : null;
      if (resourceStatus) resourceStatus.textContent = version
        ? '✓ GAME RESOURCES DOWNLOADED & VERIFIED · v' + version
        : '✓ GAME RESOURCES READY · bundled with this app';
      log('RESOURCE', version
        ? 'Downloaded game resources are installed and verified · v' + version
        : 'Game resources are available from the app bundle');
    })
    .catch(error => {
      if (resourceStatus) resourceStatus.textContent = 'Game resources are loaded. Complete your profile to continue.';
      log('WARN', 'Could not read installed resource status: ' + (error.message || String(error)));
    });
  log('BOOT', 'Main game launcher initialized');
  log('PROFILE', 'Waiting for player profile and save-slot setup');

  form.querySelectorAll('[data-avatar]').forEach(button => button.addEventListener('click', () => {
    form.querySelectorAll('[data-avatar]').forEach(item => item.classList.toggle('selected', item === button));
    selectedAvatar = button.dataset.avatar;
    previewAvatar.textContent = selectedAvatar;
  }));
  form.querySelectorAll('[data-banner]').forEach(button => button.addEventListener('click', () => {
    form.querySelectorAll('[data-banner]').forEach(item => item.classList.toggle('selected', item === button));
    selectedBanner = button.dataset.banner;
    $('#launcher-preview').dataset.banner = selectedBanner;
  }));
  form.querySelectorAll('[data-slot]').forEach(button => button.addEventListener('click', () => {
    form.querySelectorAll('[data-slot]').forEach(item => item.classList.toggle('selected', item === button));
    selectedSlot = button.dataset.slot;
  }));

  await new Promise(resolve => {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const displayName = nameInput.value.trim();
      if (!displayName) { nameInput.focus(); return; }
      const profile = {
        schemaVersion: 1,
        accountId: id,
        displayName,
        avatar: selectedAvatar,
        banner: selectedBanner,
        activeSlotId: selectedSlot,
        slots: [{ id: 'slot-1', name: 'Slot 1' }, { id: 'slot-2', name: 'Slot 2' }, { id: 'slot-3', name: 'Slot 3' }],
        setupComplete: true,
        createdAt: Date.now()
      };
      try { await setActiveSaveSlot(selectedSlot); }
      catch (error) { log('ERROR', 'Could not initialize save slot: ' + error.message); return; }
      const serialized = JSON.stringify(profile);
      localStorage.setItem(STORAGE_KEY, serialized);
      try { await SharedAudio.setLauncherProfile({ value: serialized }); } catch (error) { log('WARN', 'Native profile backup unavailable: ' + (error.message || String(error))); }
      localStorage.setItem('techy-clicker-suppress-daily-popup-once', 'true');
      log('PROFILE', 'Profile setup completed: ' + displayName);
      log('SAVE', 'Selected save slot: ' + selectedSlot);
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      window.removeEventListener('launcher-log', appendLog);
      resolve();
    }, { once: true });
  });
  return true;
}

export function emitLauncherLog(level, message) {
  log(level, message);
}