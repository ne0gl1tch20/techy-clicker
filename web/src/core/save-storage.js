import { registerPlugin } from '@capacitor/core';
import { db } from '../database/connection.js';
import {
  isValidSavePayload,
  isSupportedSavePayloadVersion,
  normalizeSaveData,
  checksumSaveData,
  hasValidSaveChecksum,
  normalizeSaveRevision
} from '../database/save-normalization.js';

const STORAGE_KEY = 'save-slots-v1';
const FORMAT = 'techy-clicker-platform-saves';
const SCHEMA_VERSION = 2;
const MAX_DELETED_SLOT_TOMBSTONES = 2000;
const MAX_STORAGE_BYTES = 64 * 1024 * 1024;

// Capacitor 7 exposes custom native plugins through registerPlugin(), not the
// removed global Capacitor.Plugins registry. Keep the legacy lookup only for
// older in-app bundles and isolated tests that inject a mock bridge.
const RegisteredAndroidSaveStorage = registerPlugin('SaveStorage');
function getAndroidSaveStoragePlugin() {
  return globalThis.Capacitor?.Plugins?.SaveStorage || RegisteredAndroidSaveStorage;
}


const testStorage = new Map();
function browserStorage() {
  // Node 24 exposes a process-wide localStorage shim. Tests must use an
  // isolated adapter so one test's platform mirror cannot hydrate another
  // test's IndexedDB fixture.
  if (typeof process !== 'undefined' && process.env?.NODE_TEST_CONTEXT) {
    return {
      getItem: key => testStorage.has(key) ? testStorage.get(key) : null,
      setItem: (key, value) => testStorage.set(key, String(value)),
      removeItem: key => testStorage.delete(key)
    };
  }
  if (globalThis.localStorage) return globalThis.localStorage;
  throw new Error('Browser localStorage is unavailable. No alternate storage was selected.');
}

function runtimeBackend() {
  const capacitor = globalThis.Capacitor;
  if (capacitor?.getPlatform?.() === 'android') return 'android';
  if (globalThis.__TAURI__?.core?.invoke || globalThis.__TAURI_INTERNALS__) return 'windows';
  return 'browser';
}

async function nativeRead(key) {
  const backend = runtimeBackend();
  if (backend === 'android') {
    const plugin = getAndroidSaveStoragePlugin();
    if (!plugin?.read) throw new Error('Android private save storage is unavailable in this app build. No alternate storage was selected.');
    const result = await plugin.read({ key });
    return result.found ? result.value : null;
  }
  if (backend === 'windows') {
    const result = await globalThis.__TAURI__.core.invoke('read_save_storage', { key });
    return result.found ? result.value : null;
  }
  try { return browserStorage().getItem(key); }
  catch (error) { throw new Error('Browser save storage is unavailable. No alternate storage was selected.', { cause: error }); }
}

async function nativeWrite(key, value) {
  if (new TextEncoder().encode(value).byteLength > MAX_STORAGE_BYTES) {
    throw new Error('Save data exceeds the 64 MB safety limit.');
  }
  const backend = runtimeBackend();
  if (backend === 'android') {
    const plugin = getAndroidSaveStoragePlugin();
    if (!plugin?.write) throw new Error('Android private save storage is unavailable in this app build. No alternate storage was selected.');
    return plugin.write({ key, value });
  }
  if (backend === 'windows') return globalThis.__TAURI__.core.invoke('write_save_storage', { key, value });
  try { browserStorage().setItem(key, value); return { written: true }; }
  catch (error) { throw new Error('Browser save storage could not be written. No alternate storage was selected.', { cause: error }); }
}

async function nativeRemove(key) {
  const backend = runtimeBackend();
  if (backend === 'android') {
    const plugin = getAndroidSaveStoragePlugin();
    if (!plugin?.remove) throw new Error('Android private save storage is unavailable in this app build. No alternate storage was selected.');
    return plugin.remove({ key });
  }
  if (backend === 'windows') return globalThis.__TAURI__.core.invoke('remove_save_storage', { key });
  try { browserStorage().removeItem(key); return { deleted: true }; }
  catch (error) { throw new Error('Browser save storage could not be cleared. No alternate storage was selected.', { cause: error }); }
}

function validateEnvelope(raw) {
  let parsed;
  try { parsed = JSON.parse(raw); } catch { throw new Error('Platform save storage contains invalid JSON. Existing data was left untouched.'); }
  if (!parsed || parsed.format !== FORMAT || ![1, SCHEMA_VERSION].includes(parsed.schemaVersion) || !Array.isArray(parsed.slots)) {
    throw new Error('Platform save storage has an unsupported format. Existing data was left untouched.');
  }
  const ids = new Set();
  const slots = parsed.slots.map(item => {
    if (!item || typeof item.id !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(item.id) || ids.has(item.id)
        || !isValidSavePayload(item.save) || !isSupportedSavePayloadVersion(item.save)
        || !hasValidSaveChecksum(item.save, item.checksum)) {
      throw new Error('Platform save storage failed save validation. Existing data was left untouched.');
    }
    ids.add(item.id);
    return { id: item.id, save: normalizeSaveData(item.save), checksum: item.checksum };
  });
  if (slots.length && !ids.has(parsed.activeSlotId)) {
    throw new Error('Platform save storage has an invalid active slot reference.');
  }
  const deletedSlotIds = [...new Set((Array.isArray(parsed.deletedSlotIds) ? parsed.deletedSlotIds : [])
    .filter(id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(id) && !ids.has(id)))].slice(-MAX_DELETED_SLOT_TOMBSTONES);
  return { format: FORMAT, schemaVersion: SCHEMA_VERSION, activeSlotId: parsed.activeSlotId || slots[0]?.id || null, slots, deletedSlotIds };
}

export function resetTestSaveStorage() {
  if (typeof process !== 'undefined' && process.env?.NODE_TEST_CONTEXT) testStorage.clear();
}

export function getSaveStorageBackend() {
  return runtimeBackend();
}

export async function readPlatformSaveSlots() {
  const raw = await nativeRead(STORAGE_KEY);
  if (raw == null) return null;
  return validateEnvelope(raw);
}

export async function writePlatformSaveSlots({ activeSlotId, slots }) {
  if (!Array.isArray(slots)) throw new Error('Save slots must be an array.');
  const previous = await readPlatformSaveSlots();
  const normalizedSlots = slots.map(({ id, save }) => {
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(id)
        || !isValidSavePayload(save) || !isSupportedSavePayloadVersion(save)) {
      throw new Error('A save slot failed validation and was not written.');
    }
    const normalized = normalizeSaveData(save);
    return { id, save: normalized, checksum: checksumSaveData(normalized) };
  });
  const liveIds = new Set(normalizedSlots.map(item => item.id));
  // Tombstones distinguish an intentionally deleted slot from a slot missing
  // because IndexedDB was cleared or corrupted. Without them, restoring the
  // durable snapshot could resurrect deleted saves, or refusing to restore
  // could lose every other slot after an IndexedDB reset.
  const deletedSlotIds = new Set(previous?.deletedSlotIds || []);
  for (const item of previous?.slots || []) {
    if (!liveIds.has(item.id)) deletedSlotIds.add(item.id);
  }
  for (const id of liveIds) deletedSlotIds.delete(id);
  const envelope = {
    format: FORMAT,
    schemaVersion: SCHEMA_VERSION,
    activeSlotId: activeSlotId || normalizedSlots[0]?.id || null,
    deletedSlotIds: [...deletedSlotIds].slice(-MAX_DELETED_SLOT_TOMBSTONES),
    slots: normalizedSlots
  };
  const encoded = JSON.stringify(envelope);
  await nativeWrite(STORAGE_KEY, encoded);
  return { backend: runtimeBackend(), slotCount: envelope.slots.length };
}


// Save writes can finish close together (autosave, slot metadata changes, imports).
// Serialize snapshots as well as writes so an older, slower native write can
// never finish after a newer snapshot and roll the durable copy backwards.
let platformSyncQueue = Promise.resolve();

export function syncPlatformSaveSlotsFromIndexedDb() {
  const run = () => syncPlatformSaveSlotsFromIndexedDbNow();
  const result = platformSyncQueue.then(run, run);
  platformSyncQueue = result.catch(() => {});
  return result;
}

async function syncPlatformSaveSlotsFromIndexedDbNow() {
  const database = await db();
  const tx = database.transaction(['slots', 'appMeta'], 'readonly');
  const [ids, saves, activeSlotId] = await Promise.all([
    tx.objectStore('slots').getAllKeys(),
    tx.objectStore('slots').getAll(),
    tx.objectStore('appMeta').get('activeSlotId')
  ]);
  await tx.done;
  if (!ids.length) throw new Error('No save slots are available to synchronize.');
  const slots = [];
  for (let index = 0; index < ids.length; index += 1) {
    const save = saves[index];
    if (!isValidSavePayload(save) || !isSupportedSavePayloadVersion(save)) {
      // Keep future-version records in IndexedDB untouched and leave the last
      // known-good platform snapshot intact until this app can read them.
      return { backend: runtimeBackend(), skipped: true, reason: 'unsupported-local-slot' };
    }
    slots.push({ id: String(ids[index]), save: normalizeSaveData(save) });
  }
  // First-launch setup can create and name slots before the player confirms
  // which one becomes active. Do not fail that creation or invent an active
  // slot in platform storage; setActiveSaveSlot() will sync the complete set
  // as soon as the player confirms their choice.
  if (activeSlotId == null || activeSlotId === '') {
    return { backend: runtimeBackend(), skipped: true, reason: 'no-active-slot' };
  }
  if (!slots.some(slot => slot.id === activeSlotId)) {
    if (ids.includes(activeSlotId)) return { backend: runtimeBackend(), skipped: true, reason: 'unsupported-active-slot' };
    throw new Error('The active save slot could not be verified. Platform storage was not changed.');
  }
  return writePlatformSaveSlots({ activeSlotId, slots });
}


/**
 * Initialize the runtime-selected backend before the game loads a save.
 * Existing platform data is validated and restored into the IndexedDB
 * compatibility cache; otherwise legacy IndexedDB data is migrated once.
 */
export async function initializePlatformSaveStorage() {
  let snapshot = await readPlatformSaveSlots();
  if (!snapshot) {
    const migration = await migrateLegacyIndexedDbSaves();
    if (migration.migrated) {
      // This device's IndexedDB is the migration source. Do not immediately
      // hydrate its normalized copy back over the original revision history.
      return { initialized: true, migrated: true, backend: runtimeBackend(), slotCount: migration.slotCount };
    }
    snapshot = migration.data;
  }
  if (!snapshot) return { initialized: false, backend: runtimeBackend(), reason: 'no-existing-saves' };

  const database = await db();
  const tx = database.transaction(['slots', 'appMeta'], 'readwrite');
  try {
    const store = tx.objectStore('slots');
    const metadata = tx.objectStore('appMeta');
    const localSlotIds = await store.getAllKeys();
    const hasLocalSlotSet = localSlotIds.length > 0;
    for (const item of snapshot.slots) {
      const local = await store.get(item.id);
      // Restore platform-only slots unless a durable deletion tombstone
      // explicitly records that the player removed this slot. This allows
      // recovery after IndexedDB is cleared without resurrecting deleted data.
      if (!local && snapshot.deletedSlotIds?.includes(item.id)) continue;
      // Never overwrite a future-version local record. For equal revisions,
      // prefer the current device's IndexedDB copy so pending schema migrations
      // and local edits are not replaced by an older mirror snapshot.
      if (local && (!isSupportedSavePayloadVersion(local)
          || normalizeSaveRevision(local.saveRevision) >= normalizeSaveRevision(item.save.saveRevision))) continue;
      await store.put({
        ...item.save,
        slotName: item.save.slotName || (item.id === 'slot-1' ? 'Slot 1' : item.id),
        saveRevision: normalizeSaveRevision(item.save.saveRevision),
        lastSeen: item.save.lastSeen || Date.now()
      }, item.id);
    }
    const active = snapshot.slots.find(item => item.id === snapshot.activeSlotId);
    const currentActiveId = await metadata.get('activeSlotId');
    const currentActiveSave = currentActiveId ? await store.get(currentActiveId) : null;
    const currentActiveIsFuture = currentActiveSave && !isSupportedSavePayloadVersion(currentActiveSave);
    const activeExistsLocally = localSlotIds.includes(snapshot.activeSlotId);
    // A valid active pointer already present in the local slot set is a newer
    // user choice than the mirrored pointer. Restore the platform pointer only
    // when the local database has no slots or its active pointer is missing.
    if (active && (!hasLocalSlotSet || (!currentActiveSave && activeExistsLocally)) && !currentActiveIsFuture) {
      await metadata.put(active.id, 'activeSlotId');
    }
    await tx.done;
    return { initialized: true, backend: runtimeBackend(), slotCount: snapshot.slots.length };
  } catch (error) {
    try { tx.abort(); } catch {}
    try { await tx.done; } catch {}
    throw error;
  }
}

export async function removePlatformSaveSlots() {
  return nativeRemove(STORAGE_KEY);
}

/**
 * One-time, non-destructive import from the existing IndexedDB slot store.
 * The old records are never deleted. Existing platform data always wins and
 * is validated before it is returned.
 */
export async function migrateLegacyIndexedDbSaves() {
  const existing = await readPlatformSaveSlots();
  if (existing) return { migrated: false, reason: 'platform-data-exists', data: existing };

  const database = await db();
  const tx = database.transaction(['slots', 'appMeta'], 'readonly');
  const [keys, saves, activeSlotId] = await Promise.all([
    tx.objectStore('slots').getAllKeys(),
    tx.objectStore('slots').getAll(),
    tx.objectStore('appMeta').get('activeSlotId')
  ]);
  await tx.done;

  const validSlots = [];
  for (let index = 0; index < keys.length; index += 1) {
    const save = saves[index];
    if (typeof keys[index] !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(keys[index])) {
      throw new Error('A legacy save slot has an invalid identifier. No platform data was written; original saves remain untouched.');
    }
    if (!isValidSavePayload(save) || !isSupportedSavePayloadVersion(save)) continue;
    const normalized = normalizeSaveData(save);
    validSlots.push({ id: String(keys[index]), save: normalized });
  }
  if (!validSlots.length) return { migrated: false, reason: 'no-valid-legacy-saves', data: null };

  const platformActiveSlotId = validSlots.some(slot => slot.id === activeSlotId) ? activeSlotId : validSlots[0].id;
  await writePlatformSaveSlots({ activeSlotId: platformActiveSlotId, slots: validSlots });
  const verified = await readPlatformSaveSlots();
  if (!verified || verified.slots.length !== validSlots.length) {
    throw new Error('Save migration verification failed. Original IndexedDB saves remain untouched.');
  }
  return { migrated: true, backend: runtimeBackend(), slotCount: verified.slots.length, data: verified };
}
