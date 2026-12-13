import { openDB } from 'idb';
import { DEFAULT_SAVE, DEFAULT_SETTINGS, GENERATORS } from '../data/game-data.js';
import { normalizeNotificationState } from './notifications.js';
import { normalizeSaveRank } from './progression.js';
import { normalizeCollection } from './wishes.js';
import { normalizePendingSaveRankReveals } from './save-rank-reveals.js';

const DB_NAME = 'techy-clicker-local';
const DB_VERSION = 5;
const GENERATORS_COUNT = GENERATORS.length;
let database;

export async function db() {
  if (!database) database = openDB(DB_NAME, DB_VERSION, {
    upgrade(database, oldVersion, _newVersion, transaction) {
      if (!database.objectStoreNames.contains('state')) database.createObjectStore('state');
      if (!database.objectStoreNames.contains('settings')) database.createObjectStore('settings');
      if (!database.objectStoreNames.contains('events')) database.createObjectStore('events', { keyPath: 'id', autoIncrement: true });
      if (!database.objectStoreNames.contains('slots')) database.createObjectStore('slots');
      if (!database.objectStoreNames.contains('appMeta')) database.createObjectStore('appMeta');
      if (!database.objectStoreNames.contains('backups')) database.createObjectStore('backups', { keyPath: 'id', autoIncrement: true });
      if (!database.objectStoreNames.contains('musicTracks')) database.createObjectStore('musicTracks', { keyPath: 'id' });
      if (!database.objectStoreNames.contains('musicPlaylists')) database.createObjectStore('musicPlaylists', { keyPath: 'id' });
      const meta = transaction.objectStore('appMeta');
      const activeSlot = meta.get('activeSlotId');
      activeSlot.onsuccess = () => { if (!activeSlot.result) meta.put('slot-1', 'activeSlotId'); };
      if (oldVersion < 3) {
        const legacy = transaction.objectStore('state').get('current');
        legacy.onsuccess = () => {
          if (legacy.result) transaction.objectStore('slots').put(legacy.result, 'slot-1');
        };
      }
    }
  });
  return database;
}

export async function closeDatabase() {
  if (database) { database.close(); database = undefined; }
}

export async function listSaveSlots({ createDefault = true } = {}) {
  const database = await db();
  const keys = await database.getAllKeys('slots');
  const activeSlotId = await database.get('appMeta', 'activeSlotId') || 'slot-1';
  const slots = [];
  for (const id of keys) {
    const save = await database.get('slots', id);
    slots.push({ id, name: save?.slotName || (id === 'slot-1' ? 'Slot 1' : id), lastPlayed: save?.lastSeen || null, points: Number(save?.points) || 0, active: id === activeSlotId });
  }
  if (!slots.length && createDefault) {
    await createSaveSlot('Slot 1', 'slot-1');
    return listSaveSlots({ createDefault });
  }
  return slots;
}

export async function createSaveSlot(name = 'New Slot', id = 'slot-' + crypto.randomUUID()) {
  const database = await db();
  if (await database.get('slots', id)) throw new Error('That save slot already exists.');
  await database.put('slots', { ...structuredClone(DEFAULT_SAVE), slotName: String(name).trim() || 'New Slot', createdAt: Date.now(), lastSeen: Date.now() }, id);
  return id;
}

export async function renameSaveSlot(id, name) {
  const database = await db();
  const save = await database.get('slots', id);
  if (!save) throw new Error('Save slot not found.');
  save.slotName = String(name).trim().slice(0, 32) || save.slotName;
  await database.put('slots', save, id);
}

export async function setActiveSaveSlot(id) {
  const database = await db();
  if (!(await database.get('slots', id))) await createSaveSlot(id === 'slot-1' ? 'Slot 1' : id === 'slot-2' ? 'Slot 2' : id === 'slot-3' ? 'Slot 3' : 'New Slot', id);
  await database.put('appMeta', id, 'activeSlotId');
  return id;
}

export async function duplicateSaveSlot(id, name) {
  const database = await db();
  const save = await database.get('slots', id);
  if (!save) throw new Error('Save slot not found.');
  const duplicateId = 'slot-' + crypto.randomUUID();
  await database.put('slots', { ...normalizeSaveData(save), slotName: String(name).trim() || 'Copy of ' + (save.slotName || 'Slot'), createdAt: Date.now() }, duplicateId);
  return duplicateId;
}

export async function deleteSaveSlot(id) {
  const database = await db();
  const keys = await database.getAllKeys('slots');
  if (keys.length <= 1) throw new Error('At least one save slot must remain.');
  const active = await database.get('appMeta', 'activeSlotId') || 'slot-1';
  if (id === active) throw new Error('Switch to another slot before deleting this one.');
  await database.delete('slots', id);
}

export async function deleteAllSaveSlots() {
  const database = await db();
  const tx = database.transaction(['slots', 'events', 'appMeta'], 'readwrite');
  tx.objectStore('slots').clear(); tx.objectStore('events').clear();
  tx.objectStore('slots').put({ ...structuredClone(DEFAULT_SAVE), slotName: 'Slot 1', createdAt: Date.now(), lastSeen: Date.now() }, 'slot-1');
  tx.objectStore('appMeta').put('slot-1', 'activeSlotId');
  await tx.done;
}

export async function exportSaveSlot(id) {
  const database = await db();
  const save = await database.get('slots', id);
  if (!save) throw new Error('Save slot not found.');
  return JSON.stringify({ format: 'techy-clicker-save', schemaVersion: 1, exportedAt: new Date().toISOString(), save }, null, 2);
}

export async function importSaveSlot(id, json) {
  const parsed = JSON.parse(json);
  const save = parsed?.format === 'techy-clicker-save' ? parsed.save : parsed;
  if (!save || typeof save !== 'object' || !Array.isArray(save.generatorCounts) || !Number.isFinite(Number(save.points))) {
    throw new Error('This file is not a valid Techy Clicker save.');
  }
  const database = await db();
  const current = await database.get('slots', id);
  if (current) await database.add('backups', { slotId: id, reason: 'before-import', createdAt: Date.now(), save: structuredClone(current) });
  const tx = database.transaction('slots', 'readwrite');
  tx.store.put({ ...structuredClone(DEFAULT_SAVE), ...save, slotName: current?.slotName || save.slotName || 'Imported Slot' }, id);
  await tx.done;
}

export const CURRENT_SAVE_VERSION = 6;

/**
 * Idempotent save migration. Legacy achievement IDs were rewarded with Tech
 * Points immediately, so they are marked as legacy-claimed to prevent a second
 * reward when the new manual claim flow is introduced.
 */
export function normalizeSaveData(saved) {
  const source = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  const merged = { ...structuredClone(DEFAULT_SAVE), ...structuredClone(source) };
  merged.version = CURRENT_SAVE_VERSION;
  merged.generatorCounts = Array.from({ length: GENERATORS_COUNT }, (_, i) => Math.max(0, Number(merged.generatorCounts?.[i]) || 0));
  merged.achievements = Array.isArray(merged.achievements) ? [...new Set(merged.achievements.filter(id => typeof id === 'string'))] : [];
  merged.achievementStates = merged.achievementStates && typeof merged.achievementStates === 'object' && !Array.isArray(merged.achievementStates)
    ? { ...merged.achievementStates } : {};
  for (const id of merged.achievements) {
    if (!merged.achievementStates[id]) {
      merged.achievementStates[id] = { status: 'claimed', completedAt: null, claimedAt: null, legacy: true };
    }
  }
  merged.saveRank = normalizeSaveRank(merged.saveRank);
  merged.pendingSaveRankReveals = normalizePendingSaveRankReveals(merged.pendingSaveRankReveals);
  merged.minigameRecords = normalizeMinigameRecords(merged.minigameRecords);
  merged.collection = normalizeCollection(merged.collection);
  merged.eventReadState = merged.eventReadState && typeof merged.eventReadState === 'object' && !Array.isArray(merged.eventReadState)
    ? { ...merged.eventReadState } : {};
  merged.notifications = normalizeNotificationState(merged.notifications);
  merged.notificationHistory = Array.isArray(merged.notificationHistory)
    ? merged.notificationHistory.filter(item => item && Number.isFinite(Number(item.createdAt))).slice(-100)
    : [];
  merged.team = normalizeTeamSave(merged.team);
  merged.permanentClickLevel = Math.max(0, Number(merged.permanentClickLevel) || 0);
  merged.permanentIncomeLevel = Math.max(0, Number(merged.permanentIncomeLevel) || 0);
  merged.permanentDiscountLevel = Math.max(0, Number(merged.permanentDiscountLevel) || 0);
  merged.gems = Math.max(0, Math.floor(Number(merged.gems) || 0));
  return merged;
}

export function normalizeTeamSave(team) {
  const source = team && typeof team === 'object' ? team : {};
  const employees = Array.isArray(source.employees) ? [...new Set(source.employees.filter(id => typeof id === 'string'))] : [];
  const resting = Array.isArray(source.resting) ? [...new Set(source.resting.filter(id => typeof id === 'string' && !employees.includes(id)))] : [];
  const levels = source.levels && typeof source.levels === 'object' && !Array.isArray(source.levels) ? source.levels : {};
  const requestedSlots = Math.floor(Number(source.slots) || 2);
  return {
    slots: Math.max(2, Math.min(8, Math.max(requestedSlots, employees.length))),
    employees,
    resting,
    levels
  };
}

export async function loadSave() {
  const database = await db();
  const activeSlotId = await database.get('appMeta', 'activeSlotId') || 'slot-1';
  const saved = await database.get('slots', activeSlotId) || await database.get('state', 'current');
  const merged = normalizeSaveData(saved);
  if (!saved || Number(saved.version) < CURRENT_SAVE_VERSION || JSON.stringify(saved) !== JSON.stringify(merged)) {
    await database.put('slots', merged, activeSlotId);
  }
  return merged;
}

export async function saveGame(state) {
  const database = await db();
  const activeSlotId = await database.get('appMeta', 'activeSlotId') || 'slot-1';
  await database.put('slots', { ...state, lastSeen: Date.now() }, activeSlotId);
}
export async function loadSettings() {
  const database = await db();
  return { ...DEFAULT_SETTINGS, ...((await database.get('settings', 'current')) || {}) };
}
export async function saveSettings(settings) {
  const database = await db();
  await database.put('settings', settings, 'current');
}
export async function resetDatabase() {
  const database = await db();
  const activeSlotId = await database.get('appMeta', 'activeSlotId') || 'slot-1';
  const current = await database.get('slots', activeSlotId);
  if (current) await database.add('backups', { slotId: activeSlotId, reason: 'before-reset', createdAt: Date.now(), save: structuredClone(current) });
  const tx = database.transaction(['slots', 'events'], 'readwrite');
  tx.objectStore('slots').put({ ...structuredClone(DEFAULT_SAVE), slotName: current?.slotName || 'Slot 1', createdAt: current?.createdAt || Date.now() }, activeSlotId);
  tx.objectStore('events').clear();
  await tx.done;
}


export async function getActiveSaveSlotId() {
  const database = await db();
  return await database.get('appMeta', 'activeSlotId') || 'slot-1';
}

export async function listSaveBackups(slotId = null) {
  const database = await db();
  const backups = await database.getAll('backups');
  return backups.filter(item => !slotId || item.slotId === slotId).sort((a, b) => b.createdAt - a.createdAt);
}

export async function getMusicTracks() {
  const database = await db();
  return database.getAll('musicTracks');
}

export async function saveMusicTrack(track) {
  const database = await db();
  await database.put('musicTracks', track);
}

export async function deleteMusicTrack(id) {
  const database = await db();
  await database.delete('musicTracks', id);
}


export async function getMusicPlaylists() {
  const database = await db();
  return database.getAll('musicPlaylists');
}

export async function saveMusicPlaylist(playlist) {
  const database = await db();
  await database.put('musicPlaylists', playlist);
}

export async function deleteMusicPlaylist(id) {
  const database = await db();
  await database.delete('musicPlaylists', id);
}

export function normalizeMinigameRecords(records) {
  if (!records || typeof records !== 'object' || Array.isArray(records)) return {};
  const normalized = {};
  for (const [id, value] of Object.entries(records).slice(0, 10)) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    normalized[id] = {
      bestScore: Math.max(0, Math.floor(Number(value.bestScore) || 0)),
      runs: Math.max(0, Math.floor(Number(value.runs) || 0)),
      completedStages: [...new Set((Array.isArray(value.completedStages) ? value.completedStages : []).map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 20))].sort((a,b)=>a-b).slice(0,20),
      medals: Object.fromEntries(Object.entries(value.medals && typeof value.medals === 'object' && !Array.isArray(value.medals) ? value.medals : {}).filter(([stage,medal]) => Number.isInteger(Number(stage)) && Number(stage)>=1 && Number(stage)<=20 && ['bronze','silver','gold'].includes(medal)).map(([stage,medal])=>[String(Number(stage)),medal]))
    };
  }
  return normalized;
}
