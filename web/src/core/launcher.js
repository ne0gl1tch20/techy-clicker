import { t } from './i18n.js';
import { setActiveSaveSlot, listSaveSlots, createSaveSlot, renameSaveSlot, duplicateSaveSlot, deleteSaveSlot, exportSaveSlot, importSaveSlot } from './database.js';
import { Capacitor, registerPlugin } from '@capacitor/core';

const SharedAudio = registerPlugin('SharedAudio');
const BundleUpdater = registerPlugin('BundleUpdater');
const isWindowsRuntime = () => new URLSearchParams(location.search).get('tc-runtime') === 'windows-debug';
const hasNativeBundleUpdater = () => !isWindowsRuntime() && Capacitor.isNativePlatform()
  && Capacitor.getPlatform?.() === 'android' && Capacitor.isPluginAvailable('BundleUpdater');
const hasNativeSharedAudio = () => !isWindowsRuntime() && Capacitor.isNativePlatform()
  && Capacitor.getPlatform?.() === 'android' && Capacitor.isPluginAvailable('SharedAudio');

const STORAGE_KEY = 'techy-clicker-launcher-v1';
const PROFILE_PICTURE_REF = 'indexeddb:profile-picture';
const PROFILE_IMAGE_DB = 'techy-clicker-profile-images';
let profileImageDbPromise;

function openProfileImageDb() {
  if (profileImageDbPromise) return profileImageDbPromise;
  profileImageDbPromise = new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) { reject(new Error('IndexedDB is unavailable on this device.')); return; }
    const request = indexedDB.open(PROFILE_IMAGE_DB, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains('images')) request.result.createObjectStore('images');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open profile image storage.'));
  }).catch(error => { profileImageDbPromise = null; throw error; });
  return profileImageDbPromise;
}

async function writeProfileImage(dataUrl) {
  const db = await openProfileImageDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction('images', 'readwrite');
    tx.objectStore('images').put(dataUrl, 'profile-picture');
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error || new Error('Could not save profile picture.'));
    tx.onabort = () => reject(tx.error || new Error('Profile picture save was interrupted.'));
  });
}

async function readProfileImage() {
  const db = await openProfileImageDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction('images', 'readonly').objectStore('images').get('profile-picture');
    request.onsuccess = () => resolve(typeof request.result === 'string' ? request.result : '');
    request.onerror = () => reject(request.error || new Error('Could not read profile picture.'));
  });
}

async function deleteProfileImage() {
  const db = await openProfileImageDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction('images', 'readwrite');
    tx.objectStore('images').delete('profile-picture');
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error || new Error('Could not remove profile picture.'));
  });
}

const $ = (selector, root = document) => root.querySelector(selector);
let nativeDebugBuild = null;
let debugModeResolution = null;
const isWindowsDebugRuntime = () => new URLSearchParams(location.search).get('tc-runtime') === 'windows-debug';
const revealDeveloperMenu = () => {
  $('#developer-menu')?.classList.remove('hidden');
  $('#open-developer')?.classList.remove('hidden');
  $('#developer-settings-category')?.classList.remove('hidden');
};
const debugEnabled = () => nativeDebugBuild === true || isWindowsDebugRuntime() ||
  new URLSearchParams(location.search).get('debug') === '1' ||
  localStorage.getItem('techy-clicker-debug') === 'true' || import.meta.env.VITE_BUILD_CHANNEL === 'debug' || import.meta.env.DEV;

// The APK contains the authoritative build channel. The downloaded game bundle
// is shared with Web Play and therefore cannot infer the installed APK channel
// from its own Vite build metadata.
export async function resolveLauncherDebugMode() {
  if (nativeDebugBuild !== null) return nativeDebugBuild;
  // The Windows bootloader passes its build channel on the stable localhost
  // game URL. Tauri is not a Capacitor native platform, so detect it before
  // taking the browser-only path.
  if (isWindowsDebugRuntime()) {
    nativeDebugBuild = true;
    revealDeveloperMenu();
    return true;
  }
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform?.() !== 'android') {
    nativeDebugBuild = false;
    return false;
  }
  // The Capacitor bridge can report a custom plugin as unavailable during the
  // earliest WebView startup. Do not permanently cache that transient result.
  if (!Capacitor.isPluginAvailable('BundleUpdater')) return false;
  if (debugModeResolution) return debugModeResolution;

  debugModeResolution = (async () => {
    let timeout;
    try {
      const info = await Promise.race([
        BundleUpdater.getAppInfo(),
        new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('Native build metadata timed out.')), 2500); })
      ]);
      if (info?.channel === 'debug') nativeDebugBuild = true;
      else if (info?.channel === 'stable') nativeDebugBuild = false;
      else log('WARN', 'Installed APK returned an unknown build channel; debug detection will retry.');
    } catch (error) {
      // Keep the result unresolved so the post-session retry can recover.
      log('WARN', 'Could not read installed APK build channel: ' + (error?.message || String(error)));
    } finally {
      clearTimeout(timeout);
    }
    if (nativeDebugBuild === true) revealDeveloperMenu();
    return nativeDebugBuild === true;
  })().finally(() => { debugModeResolution = null; });
  return debugModeResolution;
}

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

export async function getLauncherProfilePicture() {
  const profile = getLauncherProfile();
  if (!profile?.profilePicture) return '';
  if (profile.profilePicture === PROFILE_PICTURE_REF) {
    try { return await readProfileImage(); }
    catch (error) { log('WARN', 'Profile image storage could not be read: ' + (error.message || String(error))); return ''; }
  }
  // Read legacy inline images so older profiles can be migrated on their next save.
  return profile.profilePicture.startsWith('data:image/') ? profile.profilePicture : '';
}

export async function updateLauncherProfile(changes) {
  const current = getLauncherProfile();
  if (!current?.setupComplete || !current.accountId) throw new Error('Player profile is not available.');
  let profilePicture = current.profilePicture || '';
  if (typeof changes.profilePicture === 'string') {
    if (changes.profilePicture.startsWith('data:image/')) {
      await writeProfileImage(changes.profilePicture);
      profilePicture = PROFILE_PICTURE_REF;
    } else if (changes.profilePicture === PROFILE_PICTURE_REF) {
      profilePicture = PROFILE_PICTURE_REF;
    } else if (!changes.profilePicture) {
      await deleteProfileImage();
      profilePicture = '';
    } else {
      throw new Error('Unsupported profile picture format.');
    }
  } else if (profilePicture.startsWith('data:image/')) {
    await writeProfileImage(profilePicture);
    profilePicture = PROFILE_PICTURE_REF;
  }
  const next = { ...current, displayName: String(changes.displayName || current.displayName).trim().slice(0, 24) || current.displayName, bio: String(changes.bio ?? current.bio ?? '').trim().slice(0, 160), profilePicture, avatar: changes.avatar || current.avatar, banner: changes.banner || current.banner, updatedAt: Date.now() };
  const serialized = JSON.stringify(next);
  // Keep large binary data out of localStorage and Android SharedPreferences.
  localStorage.setItem(STORAGE_KEY, serialized);
  if (hasNativeSharedAudio()) {
    try { await SharedAudio.setLauncherProfile({ value: serialized }); } catch (error) { log('WARN', 'Native profile sync unavailable: ' + (error.message || String(error))); }
  }
  return next;
}

export function isLauncherDebugEnabled() { return debugEnabled(); }

/** True only for a debug build, not merely a user-enabled developer menu. */
export function isDebugBuild() {
  return nativeDebugBuild === true || isWindowsDebugRuntime() || import.meta.env.VITE_BUILD_CHANNEL === 'debug' || import.meta.env.DEV;
}

export function isInitialSetupComplete() {
  return Boolean(getLauncherProfile()?.setupComplete);
}

async function restoreNativeLauncherProfile() {
  if (!hasNativeSharedAudio()) return;
  try {
    // Native bridge calls can remain pending if the WebView bridge is stale.
    // Profile setup must still initialize from localStorage and remain usable.
    const stored = await Promise.race([
      SharedAudio.getLauncherProfile(),
      new Promise(resolve => setTimeout(() => resolve(null), 1500))
    ]);
    if (stored?.value) {
      const profile = JSON.parse(stored.value);
      if (profile?.setupComplete && profile.accountId) {
        const localProfile = getLauncherProfile();
        const nativeUpdatedAt = Number(profile.updatedAt || profile.createdAt || 0);
        const localUpdatedAt = Number(localProfile?.updatedAt || localProfile?.createdAt || 0);
        // Native restore is a fallback. It must never roll back a newer local edit
        // (for example a custom profile picture saved after the WebView booted).
        if (!localProfile?.setupComplete || nativeUpdatedAt > localUpdatedAt) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
        } else {
          log('PROFILE', 'Kept newer local player profile; skipped stale native restore');
        }
      }
    } else {
      log('WARN', 'Native profile restore timed out or returned no profile; continuing with local profile data');
    }
  } catch (error) { log('WARN', 'Native profile restore unavailable: ' + (error.message || String(error))); }
}

export async function runFirstLaunchSetup() {
  const overlay = $('#first-launch');
  if (!overlay) { window.__TC_STARTUP_GUARD__?.ready(); return false; }
  // Keep the first-run wizard hidden while local save/profile state is checked.
  // This prevents returning installs from flashing setup UI before the loading screen.
  overlay.classList.add('is-hidden');
  overlay.setAttribute('aria-hidden', 'true');
  const resourceStatus = $('#launcher-resource-status');
  if (resourceStatus) resourceStatus.textContent = t('✓ GAME RESOURCES READY · CREATE YOUR PROFILE TO CONTINUE');

  // Never wait for the native profile bridge before making the HTML setup usable.
  // On some Android WebViews the bridge can remain pending even while local HTML works.
  const nativeRestore = restoreNativeLauncherProfile();
  let finishSetup;
  let setupFinished = false;
  const setupCompletion = new Promise(resolve => { finishSetup = value => {
    if (setupFinished) return;
    setupFinished = true;
    resolve(value);
  }; });
  if (isInitialSetupComplete()) {
    log('PROFILE', 'Existing player profile restored; skipping first-time setup');
    window.__TC_STARTUP_GUARD__?.ready();
    return false;
  }

  // An existing save is proof that this is not a first launch, even if an older
  // install is missing the separate launcher-profile record. Restore a minimal
  // local profile silently instead of asking the player to choose again.
  let existingSlots = [];
  try { existingSlots = await listSaveSlots({ createDefault: false }); }
  catch (error) { log('WARN', 'Could not inspect existing save slots before setup: ' + (error.message || String(error))); }
  const usableExistingSlots = existingSlots.filter(slot => slot?.supported !== false);
  if (existingSlots.length) {
    const selected = existingSlots.find(slot => slot.active) || usableExistingSlots[0] || existingSlots[0];
    if (selected.supported !== false) {
      try { await setActiveSaveSlot(selected.id); } catch (error) {
        log('WARN', 'Could not restore the existing active save slot: ' + (error.message || String(error)));
      }
    }
    const profile = {
      schemaVersion: 1, accountId: accountId(), displayName: 'Technician',
      avatar: '◈', banner: 'aurora', activeSlotId: selected.id,
      slots: existingSlots.map(slot => ({ id: slot.id, name: slot.name })),
      setupComplete: true, createdAt: Date.now()
    };
    const serialized = JSON.stringify(profile);
    localStorage.setItem(STORAGE_KEY, serialized);
    if (hasNativeSharedAudio()) Promise.resolve().then(() => SharedAudio.setLauncherProfile({ value: serialized }))
      .catch(error => log('WARN', 'Native profile backup unavailable: ' + (error.message || String(error))));
    log('PROFILE', 'Existing save detected; restored launcher profile without showing first-run setup');
    window.__TC_STARTUP_GUARD__?.ready();
    return false;
  }

  // Only a genuinely empty install reaches the visible first-run wizard.
  overlay.classList.remove('is-hidden');
  overlay.setAttribute('aria-hidden', 'false');
  const form = $('#launcher-profile-form');
  const nameInput = $('#launcher-display-name');
  const idLabel = $('#launcher-account-id');
  let selectedAvatar = '◈';
  let selectedBanner = 'aurora';
  let selectedSlot = null;
  const id = accountId();
  idLabel.textContent = id;
  $('#launcher-account-id-copy')?.addEventListener('click', async event => {
    const button = event.currentTarget;
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(id);
      else {
        const field = document.createElement('textarea');
        field.value = id; field.setAttribute('readonly', '');
        document.body.append(field); field.select();
        const copied = document.execCommand('copy'); field.remove();
        if (!copied) throw new Error('Clipboard access is unavailable.');
      }
      button.textContent = '✓';
      button.setAttribute('aria-label', 'Account ID copied');
      button.title = 'Copied';
    } catch (error) { log('ERROR', 'Could not copy account ID: ' + (error.message || String(error))); }
  });

  if (hasNativeBundleUpdater()) Promise.resolve().then(() => BundleUpdater.getStatus()).then(bundle => {
    const version = bundle?.version && bundle.version !== 'builtin' ? bundle.version : null;
    if (resourceStatus) resourceStatus.textContent = version
      ? t('✓ GAME RESOURCES DOWNLOADED & VERIFIED · v{version}', { version })
      : t('✓ GAME RESOURCES READY · BUNDLED WITH THIS APP');
    log('RESOURCE', version ? 'Downloaded game resources are installed and verified · v' + version : 'Game resources are available from the app bundle');
  }).catch(error => {
    if (resourceStatus) resourceStatus.textContent = t('Game resources are loaded. Complete your profile to continue.');
    log('WARN', 'Could not read installed resource status: ' + (error.message || String(error)));
  });

  const steps = [...form.querySelectorAll('[data-launcher-step]')];
  const stepLabel = $('#launcher-step-label');
  const showStep = number => {
    steps.forEach(step => step.classList.toggle('hidden', Number(step.dataset.launcherStep) !== number));
    if (stepLabel) stepLabel.textContent = t('STEP {number} OF 3', { number });
    overlay.dataset.step = String(number);
  };
  const previewName = $('#launcher-preview-name');
  const previewAvatar = $('#launcher-preview-avatar');
  nameInput.addEventListener('input', () => { previewName.textContent = nameInput.value.trim() || 'New Player'; });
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

  const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const slotList = $('#launcher-slot-list');
  const slotEmpty = $('#launcher-slot-empty');
  const slotCreate = $('#launcher-slot-create');
  const slotImport = $('#launcher-slot-import');
  const importFile = $('#launcher-slot-import-file');
  const refreshSlots = async () => {
    const slots = await listSaveSlots({ createDefault: false });
    if (!slotList) return slots;
    if (!slots.some(slot => slot.id === selectedSlot && slot.supported)) selectedSlot = slots.find(slot => slot.supported)?.id || null;
    const usableSlots = slots.filter(slot => slot.supported);
    slotEmpty?.classList.toggle('hidden', usableSlots.length !== 0);
    slotList.innerHTML = slots.map(slot => {
      const supported = slot.supported !== false;
      const active = supported && slot.id === selectedSlot;
      return `<article class="save-slot-card launcher-slot-card ${active ? 'is-active' : ''} ${supported ? '' : 'is-unsupported'}">
        <div class="save-slot-heading"><div><b>${escapeHtml(slot.name)}</b><small>${supported ? (active ? t('SELECTED FOR NEW PROFILE') : t('LOCAL SAVE SLOT')) : t('UNAVAILABLE')} · ${slot.lastPlayed ? t('Last played {date}', { date: escapeHtml(new Date(slot.lastPlayed).toLocaleDateString()) }) : t('Not played yet')}</small></div></div>
        <div class="save-slot-actions"><button type="button" data-launcher-slot-select="${escapeHtml(slot.id)}" ${active || !supported ? 'disabled' : ''}>${active ? t('SELECTED') : t('SELECT')}</button><button type="button" data-launcher-slot-rename="${escapeHtml(slot.id)}">${t('RENAME')}</button><button type="button" data-launcher-slot-duplicate="${escapeHtml(slot.id)}" ${supported ? '' : 'disabled'}>${t('DUPLICATE')}</button><button type="button" data-launcher-slot-export="${escapeHtml(slot.id)}" ${supported ? '' : 'disabled'}>${t('EXPORT')}</button><button type="button" data-launcher-slot-import="${escapeHtml(slot.id)}" ${supported ? '' : 'disabled'}>${t('IMPORT')}</button><button type="button" data-launcher-slot-delete="${escapeHtml(slot.id)}" ${active || slots.length === 1 ? 'disabled' : ''}>${t('DELETE')}</button></div></article>`;
    }).join('');

    // Side-by-side snapshot uses the same slot list read as the cards above.
    const comparison = document.createElement('section');
    comparison.className = 'save-slot-comparison';
    comparison.setAttribute('aria-label', 'Save slot comparison');
    const compact = value => {
      const number = Number(value) || 0;
      if (number >= 1e12) return (number / 1e12).toFixed(1).replace(/\\.0$/, '') + 'T';
      if (number >= 1e9) return (number / 1e9).toFixed(1).replace(/\\.0$/, '') + 'B';
      if (number >= 1e6) return (number / 1e6).toFixed(1).replace(/\\.0$/, '') + 'M';
      if (number >= 1e3) return (number / 1e3).toFixed(1).replace(/\\.0$/, '') + 'K';
      return Math.floor(number).toLocaleString();
    };
    const duration = seconds => {
      const total = Math.max(0, Math.floor(Number(seconds) || 0));
      const days = Math.floor(total / 86400);
      const hours = Math.floor((total % 86400) / 3600);
      const minutes = Math.floor((total % 3600) / 60);
      return days ? days + 'd ' + hours + 'h' : hours ? hours + 'h ' + minutes + 'm' : minutes + 'm';
    };
    const rows = [
      ['Save Rank', slot => 'Rank ' + slot.saveRank],
      ['Tech Points', slot => compact(slot.points)],
      ['Gems', slot => compact(slot.gems)],
      ['Generators owned', slot => compact(slot.totalGenerators)],
      ['Prestige', slot => compact(slot.prestige)],
      ['Playtime', slot => duration(slot.playtimeSeconds)],
      ['Last played', slot => slot.lastPlayed ? new Date(slot.lastPlayed).toLocaleString() : 'Not played yet']
    ];
    comparison.innerHTML = '<div class="save-slot-comparison-heading"><strong>SAVE SLOT COMPARISON</strong><small>Compare progress before switching or managing a save.</small></div>' +
      '<div class="save-slot-comparison-scroll"><table><thead><tr><th>PROGRESS</th>' +
      slots.map(slot => '<th>' + escapeHtml(slot.name) + (slot.active ? ' · ACTIVE' : '') + '</th>').join('') +
      '</tr></thead><tbody>' + rows.map(([label, value]) => '<tr><th>' + label + '</th>' +
      slots.map(slot => '<td>' + (slot.supported ? escapeHtml(value(slot)) : 'Unsupported') + '</td>').join('') +
      '</tr>').join('') + '</tbody></table></div>';
    slotList.append(comparison);
    return slots;
  };

  slotCreate?.addEventListener('click', async () => {
    const name = prompt(t('Name your new save slot:'), t('New Slot'));
    if (name === null) return;
    try {
      selectedSlot = await createSaveSlot(name);
      await refreshSlots();
      log('SAVE', 'Created save slot: ' + name.trim());
    } catch (error) { alert(error.message); }
  });
  slotList?.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button) return;
    const id = Object.entries(button.dataset).find(([key]) => key.startsWith('launcherSlot'))?.[1];
    if (!id) return;
    try {
      if (button.dataset.launcherSlotSelect) {
        const targetSlot = (await listSaveSlots({ createDefault: false })).find(slot => slot.id === id);
        if (!targetSlot?.supported) throw new Error(t('If a save was created by a newer unsupported game version, the game protects it instead of overwriting it. When possible, it opens another compatible slot. Use a backup or export before deleting slots or resetting data.'));
        selectedSlot = id;
      }
      else if (button.dataset.launcherSlotRename) {
        const slots = await listSaveSlots({ createDefault: false });
        const current = slots.find(slot => slot.id === id);
        const name = prompt(t('Rename save slot:'), current?.name || t('Save Slot'));
        if (name !== null) await renameSaveSlot(id, name);
      } else if (button.dataset.launcherSlotDuplicate) {
        const name = prompt(t('Name your new save slot:'), t('Backup copy'));
        if (name !== null) selectedSlot = await duplicateSaveSlot(id, name);
      } else if (button.dataset.launcherSlotDelete) {
        if (confirm(t('Delete this save slot permanently?'))) await deleteSaveSlot(id);
      } else if (button.dataset.launcherSlotExport) {
        const url = URL.createObjectURL(new Blob([await exportSaveSlot(id)], { type: 'application/json' }));
        const link = document.createElement('a'); link.href = url; link.download = 'techy-clicker-' + id + '.json'; link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else if (button.dataset.launcherSlotImport) {
        if (importFile) { importFile.dataset.targetSlot = id; importFile.click(); }
      }
      await refreshSlots();
    } catch (error) { alert(error.message); }
  });
  importFile?.addEventListener('change', async event => {
    const file = event.target.files?.[0], id = event.target.dataset.targetSlot;
    if (!file || !id) return;
    try { await importSaveSlot(id, await file.text()); selectedSlot = id; await refreshSlots(); alert(t('Save imported.')); }
    catch (error) { alert(t('Import failed: {error}', { error: error.message })); }
    finally { event.target.value = ''; }
  });
  slotImport?.addEventListener('click', () => {
    if (!selectedSlot || !importFile) return;
    importFile.dataset.targetSlot = selectedSlot;
    importFile.click();
  });

  $('#launcher-next-profile')?.addEventListener('click', async () => {
    if (!nameInput.value.trim()) { nameInput.focus(); return; }
    showStep(2);
    try { await refreshSlots(); }
    catch (error) { log('ERROR', 'Could not load save slots: ' + error.message); }
  });
  $('#launcher-back-profile')?.addEventListener('click', () => showStep(1));
  $('#launcher-next-slots')?.addEventListener('click', async () => {
    const slots = await listSaveSlots({ createDefault: false });
    if (!slots.length) {
      slotEmpty?.classList.remove('hidden');
      slotEmpty?.classList.add('launcher-slot-empty-attention');
      slotCreate?.focus();
      return;
    }
    if (!selectedSlot || !slots.some(slot => slot.id === selectedSlot)) selectedSlot = slots[0].id;
    $('#launcher-final-profile-name').textContent = nameInput.value.trim();
    $('#launcher-final-slot-name').textContent = slots.find(slot => slot.id === selectedSlot)?.name || 'Save Slot';
    $('#launcher-final-avatar').textContent = selectedAvatar;
    showStep(3);
  });
  $('#launcher-back-slots')?.addEventListener('click', () => showStep(2));

  log('BOOT', 'Main game launcher initialized');
  log('PROFILE', 'Waiting for player profile, save slot and start confirmation');
  showStep(1);
  // The profile controls now have their event listeners; optional native work is non-blocking.
  window.__TC_STARTUP_GUARD__?.ready();

  const formSubmission = new Promise(resolve => {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!nameInput.value.trim()) { showStep(1); nameInput.focus(); return; }
      const slots = await listSaveSlots({ createDefault: false });
      if (!selectedSlot || !slots.some(slot => slot.id === selectedSlot)) {
        showStep(2);
        slotEmpty?.classList.add('launcher-slot-empty-attention');
        return;
      }
      try { await setActiveSaveSlot(selectedSlot); }
      catch (error) { log('ERROR', 'Could not activate selected save slot: ' + error.message); alert(t('Could not select this save slot: {error}', { error: error.message })); return; }
      const profile = {
        schemaVersion: 1,
        accountId: id,
        displayName: nameInput.value.trim().slice(0, 24),
        avatar: selectedAvatar,
        banner: selectedBanner,
        activeSlotId: selectedSlot,
        slots: slots.map(slot => ({ id: slot.id, name: slot.name })),
        setupComplete: true,
        createdAt: Date.now()
      };
      localStorage.setItem('techy-clicker-nimmy-tutorial-enabled', $('#launcher-nimmy-tutorial')?.checked ? 'true' : 'false');
      const serialized = JSON.stringify(profile);
      localStorage.setItem(STORAGE_KEY, serialized);
      // Local storage is authoritative for this session. Native backup must never block setup.
      if (hasNativeSharedAudio()) Promise.resolve().then(() => SharedAudio.setLauncherProfile({ value: serialized }))
        .catch(error => log('WARN', 'Native profile backup unavailable: ' + (error.message || String(error))));
      localStorage.setItem('techy-clicker-suppress-daily-popup-once', 'true');
      log('PROFILE', 'Profile setup completed: ' + profile.displayName);
      log('SAVE', 'Selected save slot: ' + selectedSlot);
      setupFinished = true;
      overlay.classList.add('is-hidden');
      overlay.setAttribute('aria-hidden', 'true');
      resolve(true);
    }, { once: true });
  });

  // Native profile restoration is a fallback only. The form listeners above are
  // already live, so a slow plugin cannot freeze first launch. If a native-only
  // profile is restored, close setup and let normal boot continue.
  nativeRestore.then(() => {
    if (!isInitialSetupComplete() || setupFinished) return;
    overlay.classList.add('is-hidden');
    overlay.setAttribute('aria-hidden', 'true');
    log('PROFILE', 'Existing native player profile restored; skipping first-time setup');
    finishSetup(false);
  }).catch(error => log('WARN', 'Native profile restore failed: ' + (error.message || String(error))));

  const result = await Promise.race([formSubmission, setupCompletion]);
  return result !== false;
}
export function emitLauncherLog(level, message) {
  log(level, message);
}