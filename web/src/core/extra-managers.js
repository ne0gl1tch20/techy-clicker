import { t } from './i18n.js';
import { parseEmbeddedTags } from './audio-metadata.js';\nimport { getLauncherProfile } from './launcher.js';
import { Capacitor, registerPlugin } from '@capacitor/core';
import {
  listSaveSlots, createSaveSlot, renameSaveSlot, setActiveSaveSlot,
  duplicateSaveSlot, deleteSaveSlot, deleteAllSaveSlots, exportSaveSlot, importSaveSlot,
  listSaveBackups, createSaveBackup, restoreSaveBackup, exportSaveBackup, importSaveBackup, deleteSaveBackup,
  isValidSavePayload, isSupportedSavePayloadVersion, hasValidSaveChecksum,
  getActiveSaveSlotId, db, resetDatabase,
  getMusicTracks, saveMusicTrack, deleteMusicTrack, getMusicPlaylists, saveMusicPlaylist, deleteMusicPlaylist
} from './database.js';

const SharedAudio = registerPlugin('SharedAudio');

const $ = (s, root = document) => root.querySelector(s);
const MUSIC_KEY = 'techy-clicker-music-v1';
const SUPPORTED = /\.(mp3|wav|ogg|flac|m4a)$/i;
let audio;
let tracks = [];
let activeTrackId = null;
let repeatMode = 'all';
let shuffle = false;
let musicVolume = 0.65;
let sfxVolume = 0.8;
let fadeTimer = null;
let backgroundMute = true;
let playlists = [];
let activePlaylistId = null;
let focusListener = null;
let resumeAfterFocus = false;
let resumeAfterBackground = false;
let focusReady = false;
let audioDucked = false;
let focusPauseTimer = null;
let shuffleOrder = [];
let setupDone = false;

function logMusicDiagnostic(event, details = {}) {
  console.info('[BackgroundMusic]', event, {
    trackId: activeTrackId,
    paused: audio?.paused ?? null,
    currentTime: Number.isFinite(audio?.currentTime) ? Number(audio.currentTime.toFixed(2)) : null,
    visibility: document.visibilityState,
    ...details
  });
}

function safeText(value) { return String(value ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function requestBase64SaveText() {
  return new Promise(resolve => {
    const backdrop = document.createElement('div');
    backdrop.className = 'save-text-import-backdrop';
    backdrop.innerHTML = `
      <section class="save-text-import-dialog" role="dialog" aria-modal="true" aria-labelledby="save-text-import-title">
        <header class="save-text-import-heading">
          <div><span class="kicker">SAVE SLOT IMPORT</span><h2 id="save-text-import-title">Paste Base64 save text</h2></div>
          <button type="button" class="text-button" data-import-cancel aria-label="Close">✕</button>
        </header>
        <p class="save-text-import-hint">Paste the complete exported text below. Long saves can scroll inside this field.</p>
        <textarea class="save-text-import-input" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" placeholder="Paste Base64 save text here…" aria-label="Base64 save text"></textarea>
        <footer class="save-text-import-actions">
          <button type="button" class="text-button" data-import-cancel>CANCEL</button>
          <button type="button" class="buy-button" data-import-confirm disabled>IMPORT SAVE</button>
        </footer>
      </section>`;
    const textarea = backdrop.querySelector('.save-text-import-input');
    const confirmButton = backdrop.querySelector('[data-import-confirm]');
    let settled = false;
    const finish = value => {
      if (settled) return;
      settled = true;
      document.removeEventListener('keydown', onKeyDown);
      backdrop.remove();
      resolve(value);
    };
    const onKeyDown = event => {
      if (event.key === 'Escape') finish(null);
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && !confirmButton.disabled) finish(textarea.value);
    };
    textarea.addEventListener('input', () => { confirmButton.disabled = !textarea.value.trim(); });
    backdrop.addEventListener('click', event => {
      if (event.target === backdrop || event.target.closest('[data-import-cancel]')) finish(null);
      if (event.target.closest('[data-import-confirm]') && !confirmButton.disabled) finish(textarea.value);
    });
    document.addEventListener('keydown', onKeyDown);
    document.body.append(backdrop);
    requestAnimationFrame(() => textarea.focus());
  });
}
function saveMusicPrefs() {
  localStorage.setItem(MUSIC_KEY, JSON.stringify({ activeTrackId, activePlaylistId, repeatMode, shuffle, musicVolume, sfxVolume, backgroundMute, position: audio?.currentTime || 0 }));
}
function fadeTo(target, duration = 450) {
  clearInterval(fadeTimer);
  const start = audio.volume, began = performance.now();
  fadeTimer = setInterval(() => {
    const t = Math.min(1, (performance.now() - began) / duration);
    audio.volume = Math.max(0, Math.min(1, start + (target - start) * t));
    if (t >= 1) clearInterval(fadeTimer);
  }, 25);
}
function activeTrack() { return tracks.find(track => track.id === activeTrackId) || null; }
function activePlaylist() { return playlists.find(item => item.id === activePlaylistId) || playlists[0] || null; }
function playlistTracks() {
  const playlist = activePlaylist();
  const ids = playlist?.trackIds || [];
  return ids.map(id => tracks.find(track => track.id === id)).filter(Boolean);
}
async function ensurePlaylists() {
  playlists = await getMusicPlaylists();
  if (!playlists.length) {
    const id = 'playlist-' + crypto.randomUUID();
    playlists = [{ id, name: 'My Playlist', trackIds: tracks.map(track => track.id), createdAt: Date.now(), updatedAt: Date.now() }];
    await saveMusicPlaylist(playlists[0]);
  } else {
    const known = new Set(tracks.map(track => track.id));
    for (const playlist of playlists) {
      playlist.trackIds = (playlist.trackIds || []).filter(id => known.has(id));
      await saveMusicPlaylist(playlist);
    }
  }
  activePlaylistId = playlists.some(item => item.id === activePlaylistId) ? activePlaylistId : playlists[0].id;
}
async function addTracksToActivePlaylist(ids) {
  const playlist = activePlaylist();
  if (!playlist) return;
  const existing = new Set(playlist.trackIds || []);
  for (const id of ids) if (!existing.has(id)) playlist.trackIds.push(id);
  playlist.updatedAt = Date.now();
  await saveMusicPlaylist(playlist);
}
async function readTrackMetadata(file) {
  const fallback = { title: String(file.name || 'Untitled').replace(/\.[^.]+$/, ''), artist: '', album: '' };
  try {
    const head = await file.slice(0, Math.min(file.size, 2 * 1024 * 1024)).arrayBuffer();
    let metadata = parseEmbeddedTags(head, file.name);
    if ((!metadata.artist || metadata.title === fallback.title) && file.size > 2 * 1024 * 1024) {
      const tail = await file.slice(Math.max(0, file.size - 2 * 1024 * 1024)).arrayBuffer();
      const tailMetadata = parseEmbeddedTags(tail, file.name);
      metadata = { title: metadata.title !== fallback.title ? metadata.title : tailMetadata.title, artist: metadata.artist || tailMetadata.artist, album: metadata.album || tailMetadata.album };
    }
    return metadata;
  } catch { return fallback; }
}
async function setupAudioFocus() {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('SharedAudio')) return;
  try {
    focusListener = await SharedAudio.addListener('audioFocusChanged', event => {
      logMusicDiagnostic('audio-focus-change', { change: event.change, event });
      if (event.change === 'duck') { audioDucked = true; if (!audio.paused) audio.volume = Math.min(audio.volume, musicVolume * 0.22); }
      else if (event.change === 'transient-loss' || event.change === 'loss') {
        resumeAfterFocus = !audio.paused;
        if (resumeAfterFocus) { clearTimeout(focusPauseTimer); fadeTo(0, 120); focusPauseTimer = setTimeout(() => { logMusicDiagnostic('pause-after-transient-focus-loss'); audio.pause(); }, 140); }
        if (event.change === 'loss') resumeAfterFocus = false;
      } else if (event.change === 'gain') {
        audioDucked = false;
        clearTimeout(focusPauseTimer);
        if (resumeAfterFocus) { resumeAfterFocus = false; audio.play().then(() => fadeTo(musicVolume, 350)).catch(() => {}); }
        else if (!audio.paused) fadeTo(musicVolume, 250);
      }
    });
  } catch {}
}
async function requestMusicFocus() {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('SharedAudio')) return true;
  try {
    const result = await SharedAudio.requestAudioFocus();
    focusReady = !!result.granted;
    if (focusReady) audioDucked = false;
    logMusicDiagnostic('audio-focus-request', { granted: focusReady, result });
    return focusReady;
  } catch (error) {
    logMusicDiagnostic('audio-focus-request-error', { error: String(error) });
    return false;
  }
}
async function releaseMusicFocus() {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('SharedAudio')) return;
  try { await SharedAudio.abandonAudioFocus(); } catch {}
  audioDucked = false;
}

function renderTracks() {
  const list = $('#music-track-list');
  if (!list) return;
  const visibleTracks = playlistTracks();
  list.innerHTML = visibleTracks.map((track, index) => `<div class="music-track ${track.id === activeTrackId ? 'is-active' : ''}" data-track="${safeText(track.id)}"><button class="music-track-play" data-play-track="${safeText(track.id)}" aria-label="Play ${safeText(track.name)}">${track.id === activeTrackId && !audio.paused ? 'Ⅱ' : '▶'}</button><span class="music-track-meta"><b>${safeText(track.title || track.name)}</b><small>${safeText(track.artist || track.type || t('Audio'))}${track.album ? ' · '+safeText(track.album) : ''} · ${track.duration ? Math.floor(track.duration / 60) + ':' + String(Math.floor(track.duration % 60)).padStart(2,'0') : t('Duration unknown')}</small></span><button class="music-track-up" data-move-up="${safeText(track.id)}" ${index===0?'disabled':''}>↑</button><button class="music-track-down" data-move-down="${safeText(track.id)}" ${index===visibleTracks.length-1?'disabled':''}>↓</button><button data-remove-track="${safeText(track.id)}" aria-label="Remove track">×</button></div>`).join('') || '<p class="about-description">' + t('Your playlist is empty. Import a local audio file to begin.') + '</p>';
  const current = activeTrack();
  const title = $('#music-track-title');
  if (title) title.textContent = current ? (current.title || current.name) : t('Nothing playing');
  const artist = $('#music-track-artist');
  if (artist) artist.textContent = current ? (current.artist || current.album || current.type || t('Local audio')) : t('Choose a track from your playlist');
  const playIcon = $('#music-play [data-icon]'); if (playIcon) { playIcon.removeAttribute('data-icon'); playIcon.textContent = current && !audio.paused ? 'Ⅱ' : '▶'; }
  $('#music-play')?.setAttribute('aria-label', current && !audio.paused ? t('Pause') : t('Play'));
  const selector = $('#music-playlist-select');
  if (selector) { selector.innerHTML = playlists.map(item => '<option value="'+safeText(item.id)+'">'+safeText(item.name)+'</option>').join(''); selector.value = activePlaylistId || ''; }
  const librarySelect = $('#music-library-track');
  if (librarySelect) { const assigned = new Set(activePlaylist()?.trackIds || []); const available = tracks.filter(track => !assigned.has(track.id)); librarySelect.innerHTML = available.length ? '<option value="">' + t('ADD AN IMPORTED TRACK…') + '</option>' + available.map(track => '<option value="'+safeText(track.id)+'">'+safeText(track.title || track.name)+(track.artist ? ' · '+safeText(track.artist) : '')+'</option>').join('') : '<option value="">' + t('All imported tracks are in this playlist') + '</option>'; }
  const repeat = $('#music-repeat'); if (repeat) repeat.textContent = 'REPEAT · ' + repeatMode.toUpperCase();
  $('#music-shuffle')?.classList.toggle('selected', shuffle);
}
async function refreshTracks() { tracks = (await getMusicTracks()).sort((a,b)=>(a.order||0)-(b.order||0)); renderTracks(); }
async function importPendingSharedAudio() {
  try {
    const result = await SharedAudio.getPendingFiles();
    const pending = result.files || [];
    if (!pending.length) return;
    for (const item of pending) {
      if (!SUPPORTED.test(item.name || '')) continue;
      const response = await fetch(Capacitor.convertFileSrc(item.path));
      if (!response.ok) throw new Error('Could not read shared audio file ' + item.name);
      const blob = await response.blob();
      const metadata = await readTrackMetadata(new File([blob], item.name, { type: item.mime || blob.type }));
      const track = { id: 'music-' + crypto.randomUUID(), name: String(item.name).replace(/\.[^.]+$/, ''), title: metadata.title, artist: metadata.artist, album: metadata.album, type: item.mime || blob.type || 'Audio', size: blob.size, blob, order: tracks.length, addedAt: Date.now(), duration: 0 };
      await saveMusicTrack(track);
      await addTracksToActivePlaylist([track.id]);
      const probe = new Audio(URL.createObjectURL(blob));
      probe.addEventListener('loadedmetadata', async () => { track.duration = probe.duration; await saveMusicTrack(track); URL.revokeObjectURL(probe.src); await refreshTracks(); }, { once: true });
    }
    await SharedAudio.clearPendingFiles();
    await refreshTracks();
  } catch (error) {
    console.warn('Shared audio import could not finish.', error);
  }
}

async function playTrack(id, resume = false) {
  const track = tracks.find(item => item.id === id);
  if (!track) return;
  logMusicDiagnostic('play-track-requested', { requestedTrackId: id, resume });
  if (!(await requestMusicFocus())) { logMusicDiagnostic('play-blocked-no-audio-focus', { requestedTrackId: id }); alert(t('Android audio focus is currently unavailable.')); return; }
  const previous = activeTrack();
  if (previous?.id === id && audio.src) {
    if (!audio.paused) { audio.pause(); await releaseMusicFocus(); }
    else { await audio.play(); fadeTo(musicVolume, 350); }
    renderTracks(); saveMusicPrefs(); return;
  }
  fadeTo(0, 160);
  setTimeout(() => {
    if (audio.src.startsWith('blob:')) URL.revokeObjectURL(audio.src);
    audio.src = URL.createObjectURL(track.blob);
    activeTrackId = id;
    audio.load();
    audio.onloadedmetadata = () => {
      if (!resume) audio.currentTime = 0;
      audio.volume = 0;
      audio.play().then(() => {
        logMusicDiagnostic('play-promise-resolved');
        fadeTo(musicVolume, 500);
      }).catch(error => {
        logMusicDiagnostic('play-promise-rejected', { error: String(error), name: error?.name });
      });
      renderTracks();
      saveMusicPrefs();
    };
  }, 170);
}
async function nextTrack() {
  const queue = playlistTracks();
  if (!queue.length) { audio.pause(); await releaseMusicFocus(); return; }
  if (repeatMode === 'one') { audio.currentTime = 0; audio.play(); return; }
  let next = null;
  if (shuffle) {
    const ids = queue.map(track => track.id);
    if (shuffleOrder.length !== ids.length || ids.some(id => !shuffleOrder.includes(id))) {
      shuffleOrder = [...ids].sort(() => Math.random() - 0.5);
    }
    const currentIndex = shuffleOrder.indexOf(activeTrackId);
    if (currentIndex >= shuffleOrder.length - 1) {
      if (repeatMode === 'off') { audio.pause(); await releaseMusicFocus(); return; }
      shuffleOrder = [...ids].filter(id => id !== activeTrackId).sort(() => Math.random() - 0.5);
      if (!shuffleOrder.length) shuffleOrder = ids;
      next = queue.find(track => track.id === shuffleOrder[0]);
    } else {
      next = queue.find(track => track.id === shuffleOrder[currentIndex < 0 ? 0 : currentIndex + 1]);
    }
  } else {
    const index = queue.findIndex(track => track.id === activeTrackId);
    if (index === queue.length - 1 && repeatMode === 'off') { audio.pause(); await releaseMusicFocus(); return; }
    next = queue[index < 0 ? 0 : (index + 1) % queue.length];
  }
  if (next) playTrack(next.id);
}
function downloadText(name, content) {
  const url = URL.createObjectURL(new Blob([content], {type:'application/json'}));
  const link = document.createElement('a'); link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function encodeSaveAsBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}
const MAX_SAVE_IMPORT_BYTES = 10 * 1024 * 1024;
const MAX_BASE64_SAVE_CHARS = Math.ceil(MAX_SAVE_IMPORT_BYTES / 3) * 4;

function decodeSaveFromBase64(value) {
  const source = String(value || '');
  if (source.length > MAX_BASE64_SAVE_CHARS + 1024) throw new Error('The Base64 save exceeds the 10 MB import limit.');
  const normalized = source.replace(/^data:.*?,/, '').replace(/\s+/g, '');
  if (normalized.length > MAX_BASE64_SAVE_CHARS) throw new Error('The Base64 save exceeds the 10 MB import limit.');
  if (!normalized || !/^[A-Za-z0-9+/]*={0,2}$/.test(normalized) || normalized.length % 4 !== 0) {
    throw new Error('Paste a valid Base64 save string.');
  }
  let binary;
  try { binary = atob(normalized); }
  catch { throw new Error('The Base64 text is invalid.'); }
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { throw new Error('The Base64 text does not contain valid UTF-8 save data.'); }
}

async function renderSaveSlots() {
  const slots = await listSaveSlots(), active = await getActiveSaveSlotId(), target = $('#save-slot-list'), profile = getLauncherProfile();
  if (!target) return;
  const backupsBySlot = await Promise.all(slots.map(slot => listSaveBackups(slot.id)));
  target.innerHTML = slots.map((slot, index) => {
    const backups = backupsBySlot[index];
    const supported = slot.supported !== false;
    const slotStatus = supported ? (slot.id === active ? 'ACTIVE SLOT' : 'LOCAL SAVE SLOT') : 'UNSUPPORTED VERSION';
    const backupRows = backups.map(backup => {
      const created = Number.isFinite(Number(backup.createdAt)) ? new Date(Number(backup.createdAt)).toLocaleString() : t('Unknown date');
      const points = Number.isFinite(Number(backup.save?.points)) ? Number(backup.save.points).toLocaleString() : '0';
      const hasChecksum = Object.prototype.hasOwnProperty.call(backup, 'checksum');
      const integrity = !isValidSavePayload(backup.save) || !isSupportedSavePayloadVersion(backup.save) || (hasChecksum && !hasValidSaveChecksum(backup.save, backup.checksum))
        ? 'DAMAGED' : hasChecksum ? 'VERIFIED' : 'LEGACY';
      const exportable = integrity !== 'DAMAGED';
      const restorable = supported && exportable;
      const backupSave = backup.save || {};
      const generatorCount = Array.isArray(backupSave.generatorCounts) ? backupSave.generatorCounts.reduce((sum, count) => sum + (Number(count) || 0), 0) : 0;
      const previewRows = [
        [t('Tech Points'), points, Number(slot.points || 0).toLocaleString()],
        [t('Gems'), Number.isFinite(Number(backupSave.gems)) ? Number(backupSave.gems).toLocaleString() : '0', Number(slot.gems || 0).toLocaleString()],
        [t('Prestige'), Number.isFinite(Number(backupSave.prestige)) ? Number(backupSave.prestige).toLocaleString() : '0', Number(slot.prestige || 0).toLocaleString()],
        [t('Save Rank'), 'SR ' + (Number.isFinite(Number(backupSave.saveRank?.rank)) ? Number(backupSave.saveRank.rank) : '1'), 'SR ' + Number(slot.saveRank || 1)],
        [t('Generators owned'), generatorCount.toLocaleString(), Number(slot.totalGenerators || 0).toLocaleString()],
        [t('Lifetime TP'), Number.isFinite(Number(backupSave.lifetimePoints)) ? Number(backupSave.lifetimePoints).toLocaleString() : '0', Number(slot.lifetimePoints || 0).toLocaleString()]
      ];
      const currentPoints = Number(slot.points) || 0;
      const backupPoints = Number(backupSave.points) || 0;
      const difference = backupPoints - currentPoints;
      const comparison = difference === 0 ? t('Same TP as current slot') : (difference > 0 ? '+' : '') + difference.toLocaleString() + ' TP ' + t('vs current slot');
      return `<div class="save-backup-row"><span><b>${safeText(t('Backup'))} · ${safeText(t(backup.reason || 'Recovery'))}</b><small>${safeText(created)} · ${safeText(points)} TP</small><small class="save-backup-integrity" data-integrity="${integrity.toLowerCase()}">${t(integrity)}</small></span><div class="save-backup-actions"><button type="button" class="text-button" data-backup-preview="${Number(backup.id)}" aria-expanded="false" aria-controls="backup-preview-${Number(backup.id)}">${t('PREVIEW')}</button><button type="button" data-backup-restore="${Number(backup.id)}" data-backup-slot="${safeText(slot.id)}" ${restorable?'':'disabled'}>${t('RESTORE')}</button><button type="button" data-backup-export="${Number(backup.id)}" data-backup-slot="${safeText(slot.id)}" ${exportable?'':'disabled'}>${t('EXPORT')}</button><button type="button" data-backup-delete="${Number(backup.id)}" data-backup-slot="${safeText(slot.id)}">${t('DELETE')}</button></div><div class="save-backup-preview hidden" id="backup-preview-${Number(backup.id)}" role="region" aria-label="${t('Backup details')}"><strong>${safeText(t('Backup snapshot'))}</strong><small>${safeText(t('Save Slot'))}: ${safeText(slot.name)} · ${safeText(slot.id)}</small><small>${safeText(t('Player profile'))}: ${safeText(profile?.displayName || t('Player'))} · ${safeText(t('Shared across save slots'))}</small><small>${safeText(comparison)}</small><dl>${previewRows.map(([label,value,current]) => `<div><dt>${safeText(label)}</dt><dd>${safeText(value)}<small>${safeText(t('Current'))}: ${safeText(current)}</small></dd></div>`).join('')}</dl>${integrity === 'DAMAGED' ? `<p>${t('This backup is damaged and cannot be restored.')}</p>` : `<p>${t('Your current save remains untouched until you confirm a restore.')}</p>`}</div></div>`;
    }).join('') || `<p class="save-backup-empty">${t('No backups found for this slot.')}</p>`;
    return `<article class="save-slot-card ${slot.id===active?'is-active':''} ${supported?'':'is-unsupported'}"><div class="save-slot-heading"><div><b>${safeText(slot.name)}</b><small>${slotStatus} · ${slot.lastPlayed ? 'Last played '+new Date(slot.lastPlayed).toLocaleString() : 'Not played yet'}</small></div></div><div class="save-slot-actions">
      <button class="save-slot-icon-action" data-slot-switch="${safeText(slot.id)}" ${slot.id===active||!supported?'disabled':''} aria-label="Switch save" title="Switch save">⇄</button>
      <button class="save-slot-icon-action" data-slot-rename="${safeText(slot.id)}" aria-label="Rename save" title="Rename save">✎</button>
      <button class="save-slot-icon-action" data-slot-more-toggle="${safeText(slot.id)}" aria-label="More save actions" title="More" aria-expanded="false">⋯</button>
    </div>
    <div class="save-slot-more-menu hidden" role="group" aria-label="More save actions">
      <button data-slot-duplicate="${safeText(slot.id)}" ${supported?'':'disabled'}>DUPLICATE</button>
      <button data-slot-export="${safeText(slot.id)}" ${supported?'':'disabled'}>EXPORT FILE</button>
      <button data-slot-import="${safeText(slot.id)}" ${supported?'':'disabled'}>IMPORT FILE</button>
      <button data-slot-export-text="${safeText(slot.id)}" ${supported?'':'disabled'}>EXPORT TEXT</button>
      <button data-slot-import-text="${safeText(slot.id)}" ${supported?'':'disabled'}>IMPORT TEXT</button>
      <button data-slot-backups="${safeText(slot.id)}" aria-expanded="false">${t('BACKUPS')} · ${backups.length}</button>
      <button data-slot-backup-create="${safeText(slot.id)}" ${supported?'':'disabled'}>${t('CREATE BACKUP')}</button>
      <button data-slot-backup-import="${safeText(slot.id)}">${t('IMPORT BACKUP')}</button>
      <button data-slot-delete="${safeText(slot.id)}" ${slot.id===active||slots.length===1?'disabled':''}>DELETE</button>
    </div><div class="save-backup-list hidden" data-slot-backups-panel="${safeText(slot.id)}" role="region" aria-label="${safeText(slot.name)} backups">${backupRows}</div></article>`;
  }).join('');
}
function bindSlotActions(persist, reload) {
  const persistRequired = async () => {
    if (await persist() === false) throw new Error('The latest progress could not be saved. The requested operation was cancelled.');
  };
  $('#reset-save')?.addEventListener('click', async () => {
    const confirmed = confirm('Reset the active save slot? This clears its progress only. Other slots, settings, music and your player profile stay untouched. A backup is saved first.');
    if (!confirmed) return;
    const button = $('#reset-save');
    button.disabled = true;
    try { await persistRequired(); await resetDatabase(); location.reload(); }
    catch (error) { button.disabled = false; alert('Could not reset this save: ' + error.message); }
  });
  $('#full-app-reset')?.addEventListener('click', async () => {
    const confirmed = confirm('Reset everything? Android will open Techy Clicker App info. Choose Storage, then Clear data. This removes all saves, profile details, music, settings and downloaded game resources. Continue?');
    if (!confirmed) return;
    if (!Capacitor.isNativePlatform()) {
      alert('On Android, open your device Settings → Apps → Techy Clicker → Storage → Clear data.');
      return;
    }
    try { await SharedAudio.openAppInfo(); }
    catch (error) { alert('Could not open Android App info: ' + error.message); }
  });
  $('#save-slot-delete-all')?.addEventListener('click', async () => {
    if (!confirm('Delete every save slot and all game progress? This cannot be undone. A fresh empty Slot 1 will be created.')) return;
    try { await deleteAllSaveSlots(); location.reload(); }
    catch (error) { alert('Could not delete all saves: ' + error.message); }
  });
  $('#save-slot-create')?.addEventListener('click', async () => {
    const name = prompt('Name your new save slot:', 'New Slot'); if (name === null) return;
    try { await createSaveSlot(name); await renderSaveSlots(); } catch (error) { alert(error.message); }
  });
  $('#save-slot-list')?.addEventListener('click', async event => {
    const button = event.target.closest('button'); if (!button) return;
    if (button.dataset.slotMoreToggle) {
      const menu = button.closest('.save-slot-card')?.querySelector('.save-slot-more-menu');
      if (!menu) return;
      const opening = menu.classList.contains('hidden');
      menu.classList.toggle('hidden', !opening);
      button.setAttribute('aria-expanded', String(opening));
      return;
    }
    const id = Object.entries(button.dataset)[0]?.[1]; if (!id) return;
    try {
      if (button.dataset.backupPreview) {
        const preview = button.closest('.save-backup-row')?.querySelector('.save-backup-preview');
        if (!preview) return;
        const opening = preview.classList.contains('hidden');
        preview.classList.toggle('hidden', !opening);
        button.setAttribute('aria-expanded', String(opening));
      }
      else if (button.dataset.slotBackups) {
        const panel = button.closest('.save-slot-card')?.querySelector('.save-backup-list');
        if (!panel) return;
        const opening = panel.classList.contains('hidden');
        panel.classList.toggle('hidden', !opening);
        button.setAttribute('aria-expanded', String(opening));
      }
      else if (button.dataset.backupRestore) {
        const slotId = button.dataset.backupSlot;
        const backupId = Number(button.dataset.backupRestore);
        if (!slotId || !Number.isInteger(backupId) || backupId <= 0) throw new Error('Invalid backup selection.');
        const backup = (await listSaveBackups(slotId)).find(item => Number(item.id) === backupId);
        if (!backup) throw new Error('This backup no longer exists.');
        const created = Number.isFinite(Number(backup.createdAt)) ? new Date(Number(backup.createdAt)).toLocaleString() : t('Unknown date');
        if (!confirm(t('Restore this backup from {date}? Your current save will be backed up first.', { date: created }))) return;
        if (slotId === await getActiveSaveSlotId()) await persistRequired();
        await restoreSaveBackup(slotId, backupId);
        if (slotId === await getActiveSaveSlotId()) reload();
        else await renderSaveSlots();
      }
      else if (button.dataset.backupExport) {
        const slotId = button.dataset.backupSlot, backupId = Number(button.dataset.backupExport);
        if (!slotId || !Number.isInteger(backupId) || backupId <= 0) throw new Error('Invalid backup selection.');
        downloadText('techy-clicker-' + slotId + '-backup-' + backupId + '.json', await exportSaveBackup(slotId, backupId));
      }
      else if (button.dataset.backupDelete) {
        const slotId = button.dataset.backupSlot, backupId = Number(button.dataset.backupDelete);
        if (!slotId || !Number.isInteger(backupId) || backupId <= 0) throw new Error('Invalid backup selection.');
        if (!confirm(t('Delete this backup permanently?'))) return;
        await deleteSaveBackup(slotId, backupId);
        await renderSaveSlots();
      }
      else if (button.dataset.slotBackupCreate) {
        if (id === await getActiveSaveSlotId()) await persistRequired();
        await createSaveBackup(id, 'manual');
        await renderSaveSlots();
        alert(t('Backup created successfully.'));
      }
      else if (button.dataset.slotBackupImport) {
        const input = $('#save-backup-import-file');
        if (!input) throw new Error('Backup import is unavailable.');
        input.dataset.targetSlot = id;
        input.click();
      }
      else if (button.dataset.slotSwitch) {
        const activeSlotId = await getActiveSaveSlotId();
        const currentSlot = (await listSaveSlots({ createDefault: false })).find(slot => slot.id === activeSlotId);
        if (currentSlot?.supported !== false) await persistRequired();
        await setActiveSaveSlot(id);
        reload();
      }
      else if (button.dataset.slotRename) { const name=prompt('New slot name:'); if(name!==null){await renameSaveSlot(id,name);await renderSaveSlots();} }
      else if (button.dataset.slotDuplicate) { const name=prompt('Name for the copy:','Backup copy'); if(name!==null){if (id === await getActiveSaveSlotId()) await persistRequired(); await duplicateSaveSlot(id,name);await renderSaveSlots();} }
      else if (button.dataset.slotDelete) { if(confirm('Delete this save slot permanently?')){await deleteSaveSlot(id);await renderSaveSlots();} }
      else if (button.dataset.slotExport) { if (id === await getActiveSaveSlotId()) await persistRequired(); downloadText('techy-clicker-'+id+'.json',await exportSaveSlot(id)); }
      else if (button.dataset.slotImport) { const input=$('#save-slot-import-file'); input.dataset.targetSlot=id; input.click(); }
      else if (button.dataset.slotExportText) {
        if (id === await getActiveSaveSlotId()) await persistRequired();
        const encoded = encodeSaveAsBase64(await exportSaveSlot(id));
        try {
          await navigator.clipboard.writeText(encoded);
          alert('Base64 save text copied to clipboard.');
        } catch {
          prompt('Copy this Base64 save text:', encoded);
        }
      }
      else if (button.dataset.slotImportText) {
        const pasted = await requestBase64SaveText();
        if (pasted === null) return;
        if (id === await getActiveSaveSlotId()) await persistRequired();
        await importSaveSlot(id, decodeSaveFromBase64(pasted));
        if (id === await getActiveSaveSlotId()) {
          alert('Save imported from Base64 text. The game will reload to apply it. A backup of the previous slot was kept.');
          reload();
        } else {
          await renderSaveSlots();
          alert('Save imported from Base64 text. A backup of the previous slot was kept.');
        }
      }
    } catch(error) { alert(error.message); }
  });
  $('#save-slot-import-file')?.addEventListener('change', async event => {
    const file=event.target.files?.[0], id=event.target.dataset.targetSlot;
    if(!file||!id)return;
    try {
      if (file.size > MAX_SAVE_IMPORT_BYTES) throw new Error('Save file exceeds the 10 MB import limit.');
      if (id === await getActiveSaveSlotId()) await persistRequired();
      await importSaveSlot(id, await file.text());
      if (id === await getActiveSaveSlotId()) {
        alert('Save imported. The game will reload to apply it. A backup of the previous slot was kept.');
        reload();
      } else {
        await renderSaveSlots();
        alert('Save imported. A backup of the previous slot was kept.');
      }
    } catch(error) { alert('Import failed: ' + error.message); }
    finally{event.target.value='';}
  });
  $('#save-backup-import-file')?.addEventListener('change', async event => {
    const file = event.target.files?.[0], slotId = event.target.dataset.targetSlot;
    if (!file || !slotId) return;
    try {
      if (file.size > MAX_SAVE_IMPORT_BYTES) throw new Error('Backup file exceeds the 10 MB import limit.');
      await importSaveBackup(slotId, await file.text());
      await renderSaveSlots();
      alert(t('Backup imported. It is available in this slot’s backup list.'));
    } catch (error) {
      alert(t('Backup import failed: {error}', { error: error.message }));
    } finally {
      event.target.value = '';
      delete event.target.dataset.targetSlot;
    }
  });
}
export async function setupExtraManagers({ persist, setPage }) {
  if (setupDone) return; setupDone = true;
  const database = await db();
  if (!database.objectStoreNames.contains('musicTracks')) return;
  audio = new Audio(); audio.preload = 'metadata'; audio.loop = false;
  for (const eventName of ['play', 'playing', 'pause', 'waiting', 'stalled', 'suspend', 'ended', 'emptied']) {
    audio.addEventListener(eventName, () => logMusicDiagnostic('media-' + eventName, {
      readyState: audio.readyState,
      networkState: audio.networkState,
      errorCode: audio.error?.code ?? null
    }));
  }
  audio.addEventListener('error', () => {
    logMusicDiagnostic('media-error', {
      readyState: audio.readyState,
      networkState: audio.networkState,
      errorCode: audio.error?.code ?? null,
      errorMessage: audio.error?.message ?? null
    });
    alert('This audio file could not be played. It may be damaged or use an unsupported codec.');
  });
  let prefs = {}; try { prefs = JSON.parse(localStorage.getItem(MUSIC_KEY) || '{}'); } catch {}
  activeTrackId=prefs.activeTrackId||null; activePlaylistId=prefs.activePlaylistId||null; repeatMode=prefs.repeatMode||'all'; shuffle=!!prefs.shuffle;
  musicVolume=Number.isFinite(prefs.musicVolume)?prefs.musicVolume:.65;
  sfxVolume=Number.isFinite(prefs.sfxVolume)?prefs.sfxVolume:.8;
  backgroundMute=prefs.backgroundMute!==false;
  await refreshTracks();
  await ensurePlaylists();
  await setupAudioFocus();
  await importPendingSharedAudio();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) importPendingSharedAudio(); });
  window.addEventListener('focus', importPendingSharedAudio);
  if(activeTrackId && tracks.some(t=>t.id===activeTrackId)) {
    const position=Number(prefs.position)||0;
    await playTrack(activeTrackId,true);
    audio.addEventListener('loadedmetadata',()=>{audio.currentTime=Math.min(position,audio.duration||position);},{once:true});
  }
  audio.addEventListener('ended',nextTrack);
  const clock = value => Number.isFinite(value) ? Math.floor(value / 60) + ':' + String(Math.floor(value % 60)).padStart(2, '0') : '0:00';
  const updateSeek = () => { const duration = audio.duration || 0, seek = $('#music-seek'); const currentTime = $('#music-current-time'), durationLabel = $('#music-duration'); if (currentTime) currentTime.textContent = clock(audio.currentTime); if (durationLabel) durationLabel.textContent = clock(duration); if (seek && duration && !seek.matches(':active')) seek.value = String(Math.round(audio.currentTime / duration * 1000)); if (seek) seek.disabled = !duration; };
  audio.addEventListener('loadedmetadata', updateSeek);
  audio.addEventListener('durationchange', updateSeek);
  audio.addEventListener('timeupdate', updateSeek);
  audio.addEventListener('play', renderTracks);
  audio.addEventListener('pause', renderTracks);
  $('#music-seek')?.addEventListener('input', event => { if (audio.duration) { audio.currentTime = audio.duration * Number(event.target.value) / 1000; updateSeek(); } });
  $('#open-save-slots')?.addEventListener('click',async()=>{await renderSaveSlots();setPage('slots');});
  $('#open-music-studio')?.addEventListener('click',()=>setPage('music'));
  bindSlotActions(persist,()=>location.reload());
  $('#music-add-library-track')?.addEventListener('click',async()=>{const id=$('#music-library-track')?.value;if(!id)return;await addTracksToActivePlaylist([id]);renderTracks();saveMusicPrefs();});
  $('#music-playlist-create')?.addEventListener('click', async()=>{const name=prompt('Name your playlist:','New Playlist');if(!name?.trim())return;const item={id:'playlist-'+crypto.randomUUID(),name:name.trim().slice(0,40),trackIds:[],createdAt:Date.now(),updatedAt:Date.now()};playlists.push(item);await saveMusicPlaylist(item);activePlaylistId=item.id;if(activeTrackId){audio.pause();activeTrackId=null;await releaseMusicFocus();}renderTracks();saveMusicPrefs();});
  $('#music-playlist-select')?.addEventListener('change',async event=>{activePlaylistId=event.target.value;const queue=playlistTracks();if(queue.length&&!queue.some(t=>t.id===activeTrackId))await playTrack(queue[0].id);else if(!queue.length&&activeTrackId){audio.pause();activeTrackId=null;await releaseMusicFocus();}renderTracks();saveMusicPrefs();});
  $('#music-playlist-rename')?.addEventListener('click',async()=>{const item=activePlaylist();if(!item)return;const name=prompt('Rename playlist:',item.name);if(name?.trim()){item.name=name.trim().slice(0,40);item.updatedAt=Date.now();await saveMusicPlaylist(item);renderTracks();}});
  $('#music-playlist-delete')?.addEventListener('click',async()=>{if(playlists.length<=1){alert('At least one playlist must remain.');return;}const item=activePlaylist();if(!item||!confirm('Delete playlist “'+item.name+'”? Tracks remain in your library.'))return;await deleteMusicPlaylist(item.id);playlists=playlists.filter(p=>p.id!==item.id);activePlaylistId=playlists[0].id;if(activeTrackId&&!playlistTracks().some(t=>t.id===activeTrackId)){audio.pause();activeTrackId=null;await releaseMusicFocus();}renderTracks();saveMusicPrefs();});
  $('#music-import')?.addEventListener('change',async event=>{
    const files=Array.from(event.target.files||[]);
    for(const file of files){
      if(!SUPPORTED.test(file.name)){alert('Unsupported audio file: '+file.name);continue;}
      if(file.size>250*1024*1024){alert('File is larger than the 250 MB import limit.');continue;}
      const id='music-'+crypto.randomUUID();
      const metadata=await readTrackMetadata(file);
      const track={id,name:file.name.replace(/\.[^.]+$/,''),title:metadata.title,artist:metadata.artist,album:metadata.album,type:file.type||file.name.split('.').pop().toUpperCase(),size:file.size,blob:file,order:tracks.length,addedAt:Date.now(),duration:0};
      await saveMusicTrack(track);
      await addTracksToActivePlaylist([id]);
      const probe=new Audio(URL.createObjectURL(file));
      probe.addEventListener('loadedmetadata',async()=>{track.duration=probe.duration;await saveMusicTrack(track);URL.revokeObjectURL(probe.src);await refreshTracks();},{once:true});
      probe.addEventListener('error',async()=>{await deleteMusicTrack(id);URL.revokeObjectURL(probe.src);await refreshTracks();alert('This file could not be decoded as supported audio.');},{once:true});
    }
    await refreshTracks(); event.target.value='';
  });
  $('#music-track-list')?.addEventListener('click',async event=>{
    const b=event.target.closest('button');if(!b)return;
    if(b.dataset.playTrack)await playTrack(b.dataset.playTrack);
    if(b.dataset.removeTrack){if(confirm('Remove this track from your library?')){await deleteMusicTrack(b.dataset.removeTrack);if(activeTrackId===b.dataset.removeTrack){audio.pause();activeTrackId=null;await releaseMusicFocus();}for(const playlist of playlists){playlist.trackIds=(playlist.trackIds||[]).filter(id=>id!==b.dataset.removeTrack);await saveMusicPlaylist(playlist);}await refreshTracks();saveMusicPrefs();}}
    const move=b.dataset.moveUp||b.dataset.moveDown;
    if(move){const queue=playlistTracks(),i=queue.findIndex(t=>t.id===move),j=i+(b.dataset.moveUp?-1:1),playlist=activePlaylist();if(playlist&&j>=0&&j<queue.length){[playlist.trackIds[i],playlist.trackIds[j]]=[playlist.trackIds[j],playlist.trackIds[i]];playlist.updatedAt=Date.now();await saveMusicPlaylist(playlist);renderTracks();}}
  });
  $('#music-play')?.addEventListener('click',()=>activeTrackId?playTrack(activeTrackId):tracks[0]&&playTrack(tracks[0].id));
  $('#music-next')?.addEventListener('click',nextTrack);
  $('#music-previous')?.addEventListener('click', async () => { if (!activeTrackId) return; if (audio.currentTime > 3) { audio.currentTime = 0; saveMusicPrefs(); return; } const queue = playlistTracks(), index = queue.findIndex(track => track.id === activeTrackId); const previous = queue[(index - 1 + queue.length) % queue.length]; if (previous) await playTrack(previous.id); });
  $('#music-repeat')?.addEventListener('click',()=>{repeatMode=repeatMode==='all'?'one':repeatMode==='one'?'off':'all';renderTracks();saveMusicPrefs();});
  $('#music-shuffle')?.addEventListener('click',()=>{shuffle=!shuffle;renderTracks();saveMusicPrefs();});
  $('#music-volume')?.addEventListener('input',event=>{musicVolume=Number(event.target.value)/100;if(!audio.paused)audio.volume=audioDucked?musicVolume*0.22:musicVolume;saveMusicPrefs();});
  $('#sfx-volume')?.addEventListener('input',event=>{sfxVolume=Number(event.target.value)/100;saveMusicPrefs();});
  $('#music-background-mute')?.addEventListener('change',event=>{backgroundMute=event.target.checked;saveMusicPrefs();});
  document.addEventListener('visibilitychange',async()=>{if(document.hidden){saveMusicPrefs();if(backgroundMute&&!audio.paused){resumeAfterBackground=true;fadeTo(0,250);setTimeout(async()=>{if(backgroundMute&&document.hidden){audio.pause();await releaseMusicFocus();}},280);}}else if(resumeAfterBackground){resumeAfterBackground=false;if(await requestMusicFocus()){audio.play().then(()=>fadeTo(musicVolume,400)).catch(()=>{});}}else if(!audio.paused)fadeTo(musicVolume,500);});
  window.addEventListener('pagehide',saveMusicPrefs);
  const musicImport=$('#music-import');
  if(musicImport){musicImport.disabled=false;musicImport.title='Import after first launch setup is complete';}
  const volume=$('#music-volume');if(volume)volume.value=String(Math.round(musicVolume*100));
  const sfx=$('#sfx-volume');if(sfx)sfx.value=String(Math.round(sfxVolume*100));
  const mute=$('#music-background-mute');if(mute)mute.checked=backgroundMute;
  await renderSaveSlots();renderTracks();
}
