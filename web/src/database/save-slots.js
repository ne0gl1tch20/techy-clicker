// Save-slot CRUD and slot metadata. Save payload validation is delegated to save-normalization.js.
import { db } from './connection.js';
import { syncPlatformSaveSlotsFromIndexedDb } from '../core/save-storage.js';
import { isValidSaveSlotId, resolveActiveSaveSlotId } from './save-slot-identity.js';
import { DEFAULT_SAVE } from '../data/game-data.js';
import { normalizeSaveData, isValidSavePayload, isSupportedSavePayloadVersion, checksumSaveData, hasValidSaveChecksum, normalizeSaveRevision, nextSaveRevision } from './save-normalization.js';

const MAX_SLOT_NAME_LENGTH = 32;
const MAX_BACKUPS_PER_SLOT = 20;
const SAVE_EXPORT_SCHEMA_VERSION = 2;
const MAX_SAVE_IMPORT_BYTES = 10 * 1024 * 1024;

function validateImportText(json, label) {
  if (typeof json !== 'string') throw new Error(`Choose a ${label} file with content.`);
  if (json.length > MAX_SAVE_IMPORT_BYTES || new TextEncoder().encode(json).byteLength > MAX_SAVE_IMPORT_BYTES) {
    throw new Error(`This ${label} exceeds the 10 MB import limit.`);
  }
  if (!json.trim()) throw new Error(`Choose a ${label} file with content.`);
}

function validateSlotId(id) {
  if (!isValidSaveSlotId(id)) throw new Error('A valid save slot ID is required.');
  return id;
}

function normalizeSlotName(name, fallback = 'New Slot') {
  const clean = value => String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  const normalized = clean(name).slice(0, MAX_SLOT_NAME_LENGTH);
  return normalized || clean(fallback || 'New Slot').slice(0, MAX_SLOT_NAME_LENGTH) || 'New Slot';
}

function validateBackupId(backupId) {
  const validInput = typeof backupId === 'number'
    || typeof backupId === 'string' && /^[1-9]\d*$/.test(backupId);
  const id = validInput ? Number(backupId) : NaN;
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error('A valid backup ID is required.');
  return id;
}

function compareBackupsNewestFirst(a, b) {
  const aTime = Number.isFinite(Number(a.createdAt)) && Number(a.createdAt) >= 0 ? Number(a.createdAt) : 0;
  const bTime = Number.isFinite(Number(b.createdAt)) && Number(b.createdAt) >= 0 ? Number(b.createdAt) : 0;
  const aId = Number.isFinite(Number(a.id)) ? Number(a.id) : 0;
  const bId = Number.isFinite(Number(b.id)) ? Number(b.id) : 0;
  return bTime - aTime || bId - aId;
}

async function getBackupsForSlot(backups, slotId) {
  return backups.indexNames.contains('slotId')
    ? backups.index('slotId').getAll(slotId)
    : (await backups.getAll()).filter(item => item.slotId === slotId);
}

async function getAllBackupsNewestFirst(backups) {
  if (backups.indexNames.contains('createdAt')) {
    const index = backups.index('createdAt');
    const [indexedCount, totalCount] = await Promise.all([index.count(), backups.count()]);
    if (indexedCount === totalCount) {
      const indexed = await index.getAll();
      // Indexed order is trustworthy only when every timestamp is a valid
      // nonnegative number. Legacy malformed values use the stable fallback.
      if (indexed.every(item => typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) && item.createdAt >= 0)) {
        return indexed.reverse();
      }
    }
  }
  // Legacy records without createdAt are absent from the index. Fall back to
  // the object store so they remain visible rather than silently disappearing.
  return (await backups.getAll())
    .sort(compareBackupsNewestFirst);
}

async function trimSlotBackups(backups, slotId, keep = MAX_BACKUPS_PER_SLOT) {
  const matching = (await getBackupsForSlot(backups, slotId))
    .sort(compareBackupsNewestFirst);
  for (const item of matching.slice(keep)) await backups.delete(item.id);
}

export async function listSaveSlots({ createDefault = true } = {}) {
  const database = await db();
  // Read slot records and the active pointer from one consistent snapshot.
  const transaction = database.transaction(['slots', 'appMeta'], 'readonly');
  const slotStore = transaction.objectStore('slots');
  const metadata = transaction.objectStore('appMeta');
  const [keys, saves, storedActiveSlotId] = await Promise.all([
    slotStore.getAllKeys(),
    slotStore.getAll(),
    metadata.get('activeSlotId')
  ]);
  await transaction.done;
  const activeSlotId = resolveActiveSaveSlotId(storedActiveSlotId, keys);
  const slots = keys.map((id, index) => {
    const save = saves[index];
    return {
      id,
      name: save?.slotName || (id === 'slot-1' ? 'Slot 1' : id),
      lastPlayed: save?.lastSeen || null,
      points: Number.isFinite(Number(save?.points)) && Number(save?.points) >= 0 ? Number(save.points) : 0,
      gems: Number.isFinite(Number(save?.gems)) && Number(save?.gems) >= 0 ? Number(save.gems) : 0,
      saveRank: Number.isSafeInteger(Number(save?.saveRank?.rank)) ? Math.max(1, Number(save.saveRank.rank)) : 1,
      totalGenerators: Array.isArray(save?.generatorCounts) ? save.generatorCounts.reduce((total, count) => total + (Number.isFinite(Number(count)) && Number(count) >= 0 ? Number(count) : 0), 0) : 0,
      prestige: Number.isFinite(Number(save?.prestige)) && Number(save.prestige) >= 0 ? Number(save.prestige) : 0,
      lifetimePoints: Number.isFinite(Number(save?.lifetimePoints)) && Number(save.lifetimePoints) >= 0 ? Number(save.lifetimePoints) : 0,
      playtimeSeconds: Number.isFinite(Number(save?.saveRank?.activeSeconds)) && Number(save.saveRank.activeSeconds) >= 0 ? Number(save.saveRank.activeSeconds) : 0,
      active: id === activeSlotId,
      supported: isSupportedSavePayloadVersion(save),
      receivedGiftUnopened: save?.receivedGiftUnopened === true
    };
  });
  if (!slots.length && createDefault) {
    try {
      await createSaveSlot('Slot 1', 'slot-1');
    } catch (error) {
      if (error?.message !== 'That save slot already exists.') throw error;
    }
    return listSaveSlots({ createDefault });
  }
  return slots;
}

export async function createSaveSlot(name = 'New Slot', id = 'slot-' + crypto.randomUUID()) {
  validateSlotId(id);
  const database = await db();
  // add() and the uniqueness check share one transaction, preventing two
  // simultaneous create requests from silently overwriting the same slot.
  const transaction = database.transaction('slots', 'readwrite');
  try {
  const slots = transaction.objectStore('slots');
  try {
    await slots.add({
      ...structuredClone(DEFAULT_SAVE),
      slotName: normalizeSlotName(name),
      saveRevision: 0,
      createdAt: Date.now(),
      lastSeen: Date.now()
    }, id);
    await transaction.done;
  await syncPlatformSaveSlotsFromIndexedDb();
  } catch (error) {
    try { transaction.abort(); } catch {}
    try { await transaction.done; } catch {}
    if (error?.name === 'ConstraintError') throw new Error('That save slot already exists.');
    throw error;
  }
  return id;
  } catch (error) {
    try { transaction.abort(); } catch {}
    try { await transaction.done; } catch {}
    throw error;
  }
}

export async function renameSaveSlot(id, name) {
  validateSlotId(id);
  const database = await db();
  // Serialize renames with autosaves so a stale save cannot race and restore
  // the previous name after this operation completes.
  const transaction = database.transaction('slots', 'readwrite');
  try {
  const store = transaction.store;
  const save = await store.get(id);
  if (!save) {
    transaction.abort();
    try { await transaction.done; } catch {}
    throw new Error('Save slot not found.');
  }
  save.slotName = normalizeSlotName(name, save.slotName || 'New Slot');
  await store.put(save, id);
  await transaction.done;
  await syncPlatformSaveSlotsFromIndexedDb();
  } catch (error) {
    try { transaction.abort(); } catch {}
    try { await transaction.done; } catch {}
    throw error;
  }
}

export async function setActiveSaveSlot(id) {
  validateSlotId(id);
  const database = await db();
  // Slot creation and activation are one transaction. If the app is interrupted,
  // it cannot leave the active-slot pointer half-updated.
  const transaction = database.transaction(['slots', 'appMeta'], 'readwrite');
  try {
  const slots = transaction.objectStore('slots');
  const metadata = transaction.objectStore('appMeta');
  const existing = await slots.get(id);
  if (existing && !isSupportedSavePayloadVersion(existing)) {
    transaction.abort();
    try { await transaction.done; } catch {}
    throw new Error('This save was created by a newer or unsupported version. Update the app before opening it.');
  }
  if (!existing) {
    const name = id === 'slot-1' ? 'Slot 1' : id === 'slot-2' ? 'Slot 2' : id === 'slot-3' ? 'Slot 3' : 'New Slot';
    await slots.put({ ...structuredClone(DEFAULT_SAVE), slotName: name, saveRevision: 0, createdAt: Date.now(), lastSeen: Date.now() }, id);
  }
  await metadata.put(id, 'activeSlotId');
  await transaction.done;
  await syncPlatformSaveSlotsFromIndexedDb();
  return id;
  } catch (error) {
    try { transaction.abort(); } catch {}
    try { await transaction.done; } catch {}
    throw error;
  }
}

export async function duplicateSaveSlot(id, name) {
  validateSlotId(id);
  const database = await db();
  const duplicateId = 'slot-' + crypto.randomUUID();
  // Snapshot the source and insert its copy under one transaction so the
  // duplicate cannot capture a half-updated source save.
  const transaction = database.transaction('slots', 'readwrite');
  try {
  const slots = transaction.objectStore('slots');
  const save = await slots.get(id);
  if (!save) {
    transaction.abort();
    try { await transaction.done; } catch {}
    throw new Error('Save slot not found.');
  }
  if (!isSupportedSavePayloadVersion(save)) {
    transaction.abort();
    try { await transaction.done; } catch {}
    throw new Error('This save was created by a newer or unsupported version and cannot be duplicated safely.');
  }
  await slots.add({
    ...normalizeSaveData(save),
    slotName: normalizeSlotName(name, 'Copy of ' + (save.slotName || 'Slot')),
    saveRevision: 0,
    createdAt: Date.now()
  }, duplicateId);
  await transaction.done;
  await syncPlatformSaveSlotsFromIndexedDb();
  return duplicateId;
  } catch (error) {
    try { transaction.abort(); } catch {}
    try { await transaction.done; } catch {}
    throw error;
  }
}

export async function deleteSaveSlot(id) {
  validateSlotId(id);
  const database = await db();
  // Check the active pointer and delete inside one transaction so a concurrent
  // slot switch cannot turn the active save into a deletion target.
  const transaction = database.transaction(['slots', 'appMeta', 'backups'], 'readwrite');
  try {
  const slots = transaction.objectStore('slots');
  const metadata = transaction.objectStore('appMeta');
  const backups = transaction.objectStore('backups');
  const keys = await slots.getAllKeys();
  const storedActiveSlotId = await metadata.get('activeSlotId');
  const active = resolveActiveSaveSlotId(storedActiveSlotId, keys);
  if (!keys.includes(id)) {
    transaction.abort();
    try { await transaction.done; } catch {}
    throw new Error('Save slot not found.');
  }
  if (keys.length <= 1) {
    transaction.abort();
    try { await transaction.done; } catch {}
    throw new Error('At least one save slot must remain.');
  }
  if (id === active) {
    transaction.abort();
    try { await transaction.done; } catch {}
    throw new Error('Switch to another slot before deleting this one.');
  }
  // Remove this slot's recovery history in the same transaction as the slot.
  // If cleanup fails or the transaction is interrupted, neither deletion commits.
  const slotBackups = await getBackupsForSlot(backups, id);
  for (const backup of slotBackups) await backups.delete(backup.id);
  await slots.delete(id);
  await transaction.done;
  await syncPlatformSaveSlotsFromIndexedDb();
  } catch (error) {
    try { transaction.abort(); } catch {}
    try { await transaction.done; } catch {}
    throw error;
  }
}

export async function deleteAllSaveSlots() {
  const database = await db();
  // A confirmed delete-all must also remove hidden recovery copies and legacy
  // state, otherwise old progress could remain recoverable after the wipe.
  const tx = database.transaction(['slots', 'events', 'appMeta', 'backups', 'state'], 'readwrite');
  try {
  const slots = tx.objectStore('slots');
  const previousSaves = await slots.getAll();
  const highestRevision = Math.max(0, ...previousSaves.map(save => normalizeSaveRevision(save?.saveRevision)));
  const nextRevision = nextSaveRevision(highestRevision);
  await slots.clear();
  await tx.objectStore('events').clear();
  await tx.objectStore('backups').clear();
  await tx.objectStore('state').clear();
  const now = Date.now();
  await slots.put({ ...structuredClone(DEFAULT_SAVE), slotName: 'Slot 1', saveRevision: nextRevision, createdAt: now, lastSeen: now }, 'slot-1');
  await tx.objectStore('appMeta').put('slot-1', 'activeSlotId');
  await tx.done;
  await syncPlatformSaveSlotsFromIndexedDb();
  } catch (error) {
    try { tx.abort(); } catch {}
    try { await tx.done; } catch {}
    throw error;
  }
}

export async function exportSaveSlot(id) {
  validateSlotId(id);
  const database = await db();
  // Export the slot from one readonly snapshot so the JSON cannot mix fields
  // from two autosave commits.
  const tx = database.transaction('slots', 'readonly');
  const save = await tx.objectStore('slots').get(id);
  await tx.done;
  if (!save) throw new Error('Save slot not found.');
  if (!isValidSavePayload(save) || !isSupportedSavePayloadVersion(save)) throw new Error('This save slot contains invalid or unsupported data and cannot be exported safely.');
  const snapshot = normalizeSaveData(save);
  return JSON.stringify({
    format: 'techy-clicker-save',
    schemaVersion: SAVE_EXPORT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    save: snapshot,
    checksum: checksumSaveData(snapshot)
  }, null, 2);
}

export async function importSaveSlot(id, json) {
  validateSlotId(id);
  validateImportText(json, 'save');
  let parsed;
  try { parsed = JSON.parse(json); }
  catch { throw new Error('This file is not valid JSON.'); }
  const isEnvelope = parsed?.format === 'techy-clicker-save';
  if (parsed?.format && !isEnvelope) throw new Error('This file is not a Techy Clicker save.');
  if (isEnvelope && (!Number.isInteger(parsed.schemaVersion) || parsed.schemaVersion < 1 || parsed.schemaVersion > SAVE_EXPORT_SCHEMA_VERSION)) {
    throw new Error('This save was created by a newer or unsupported save format.');
  }
  const rawSave = isEnvelope ? parsed.save : parsed;
  if (!isValidSavePayload(rawSave) || !isSupportedSavePayloadVersion(rawSave)
      || (isEnvelope && parsed.checksum !== undefined && !hasValidSaveChecksum(rawSave, parsed.checksum))) {
    throw new Error('This file is not a valid Techy Clicker save.');
  }
  const save = normalizeSaveData(rawSave);
  const database = await db();
  // Backup creation and replacement are one transaction. Any failed write
  // aborts both operations, leaving the original slot untouched.
  const tx = database.transaction(['slots', 'backups'], 'readwrite');
  try {
  const slots = tx.objectStore('slots');
  const backups = tx.objectStore('backups');
  const current = await slots.get(id);
  if (current && !isSupportedSavePayloadVersion(current)) {
    tx.abort();
    try { await tx.done; } catch {}
    throw new Error('The selected slot contains a newer or unsupported save. Update the app before replacing it.');
  }
  const nextRevision = current ? nextSaveRevision(current.saveRevision) : 0;
  if (current) {
    const snapshot = normalizeSaveData(current);
    await backups.add({ slotId: id, reason: 'before-import', createdAt: Date.now(), save: snapshot, checksum: checksumSaveData(snapshot) });
  }
  await slots.put({
    ...structuredClone(DEFAULT_SAVE),
    ...save,
    slotName: current?.slotName || normalizeSlotName(save.slotName, 'Imported Slot'),
    saveRevision: nextRevision,
    createdAt: Number.isFinite(Number(current?.createdAt)) && Number(current.createdAt) > 0 ? Number(current.createdAt) : Date.now()
  }, id);
  await trimSlotBackups(backups, id);
  await tx.done;
  await syncPlatformSaveSlotsFromIndexedDb();
  } catch (error) {
    try { tx.abort(); } catch {}
    try { await tx.done; } catch {}
    throw error;
  }
}

export async function importSaveSlotAsNew(json, name = 'Received Slot') {
  validateImportText(json, 'save');
  let parsed;
  try { parsed = JSON.parse(json); }
  catch { throw new Error('This file is not valid JSON.'); }
  const isEnvelope = parsed?.format === 'techy-clicker-save';
  if (parsed?.format && !isEnvelope) throw new Error('This file is not a Techy Clicker save.');
  if (isEnvelope && (!Number.isInteger(parsed.schemaVersion) || parsed.schemaVersion < 1 || parsed.schemaVersion > SAVE_EXPORT_SCHEMA_VERSION)) {
    throw new Error('This save was created by a newer or unsupported save format.');
  }
  const rawSave = isEnvelope ? parsed.save : parsed;
  if (!isValidSavePayload(rawSave) || !isSupportedSavePayloadVersion(rawSave)
      || (isEnvelope && parsed.checksum !== undefined && !hasValidSaveChecksum(rawSave, parsed.checksum))) {
    throw new Error('This file is not a valid Techy Clicker save.');
  }
  const save = normalizeSaveData(rawSave);
  const id = 'slot-' + crypto.randomUUID();
  const now = Date.now();
  const database = await db();
  // add() guarantees a received save can never replace an existing slot.
  const tx = database.transaction('slots', 'readwrite');
  try {
    await tx.objectStore('slots').add({
      ...structuredClone(DEFAULT_SAVE),
      ...save,
      slotName: normalizeSlotName(name || save.slotName || 'Received Slot', 'Received Slot'),
      saveRevision: 0,
      createdAt: now,
      lastSeen: now
    }, id);
    await tx.done;
  await syncPlatformSaveSlotsFromIndexedDb();
    return id;
  } catch (error) {
    try { tx.abort(); } catch {}
    try { await tx.done; } catch {}
    if (error?.name === 'ConstraintError') throw new Error('A new save slot could not be created. Your existing saves are untouched.');
    throw error;
  }
}

export async function importSaveSlotsAsNew(items) {
  if (!Array.isArray(items) || !items.length || items.length > 20) throw new Error('Choose between 1 and 20 save slots to receive.');
  const prepared = items.map((item, index) => {
    const json = typeof item === 'string' ? item : item?.json;
    validateImportText(json, 'save');
    let parsed;
    try { parsed = JSON.parse(json); }
    catch { throw new Error('Save ' + (index + 1) + ' is not valid JSON.'); }
    const isEnvelope = parsed?.format === 'techy-clicker-save';
    if (parsed?.format && !isEnvelope) throw new Error('Save ' + (index + 1) + ' is not a Techy Clicker save.');
    if (isEnvelope && (!Number.isInteger(parsed.schemaVersion) || parsed.schemaVersion < 1 || parsed.schemaVersion > SAVE_EXPORT_SCHEMA_VERSION)) {
      throw new Error('Save ' + (index + 1) + ' uses a newer or unsupported format.');
    }
    const rawSave = isEnvelope ? parsed.save : parsed;
    if (!isValidSavePayload(rawSave) || !isSupportedSavePayloadVersion(rawSave)
        || (isEnvelope && parsed.checksum !== undefined && !hasValidSaveChecksum(rawSave, parsed.checksum))) {
      throw new Error('Save ' + (index + 1) + ' failed save validation or checksum verification.');
    }
    const save = normalizeSaveData(rawSave);
    return {
      id: 'slot-' + crypto.randomUUID(),
      save: {
        ...structuredClone(DEFAULT_SAVE),
        ...save,
        slotName: normalizeSlotName(item?.name || save.slotName || ('Received Slot ' + (index + 1)), 'Received Slot'),
        saveRevision: 0,
        createdAt: Date.now(),
        lastSeen: Date.now(),
        receivedGiftUnopened: true
      }
    };
  });
  const database = await db();
  const tx = database.transaction('slots', 'readwrite');
  try {
    const store = tx.objectStore('slots');
    for (const item of prepared) await store.add(item.save, item.id);
    await tx.done;
  await syncPlatformSaveSlotsFromIndexedDb();
    return prepared.map(item => item.id);
  } catch (error) {
    try { tx.abort(); } catch {}
    try { await tx.done; } catch {}
    if (error?.name === 'ConstraintError') throw new Error('The received save slots could not be created. Existing saves are untouched.');
    throw error;
  }
}

export async function unwrapReceivedSaveSlot(id) {
  validateSlotId(id);
  const database = await db();
  const tx = database.transaction('slots', 'readwrite');
  try {
    const store = tx.objectStore('slots');
    const save = await store.get(id);
    if (!save) throw new Error('Save slot not found.');
    if (save.receivedGiftUnopened === true) {
      delete save.receivedGiftUnopened;
      await store.put(save, id);
    }
    await tx.done;
    await syncPlatformSaveSlotsFromIndexedDb();
    return id;
  } catch (error) {
    try { tx.abort(); } catch {}
    try { await tx.done; } catch {}
    throw error;
  }
}

export async function restoreSaveBackup(slotId, backupId) {
  validateSlotId(slotId);
  backupId = validateBackupId(backupId);
  const database = await db();
  const tx = database.transaction(['slots', 'backups'], 'readwrite');
  try {
  const slots = tx.objectStore('slots');
  const backups = tx.objectStore('backups');
  const backup = await backups.get(backupId);
  if (!backup || backup.slotId !== slotId || !isValidSavePayload(backup.save) || !isSupportedSavePayloadVersion(backup.save)
      || (backup.checksum !== undefined && !hasValidSaveChecksum(backup.save, backup.checksum))) {
    tx.abort();
    try { await tx.done; } catch {}
    throw new Error('This backup is missing, damaged or belongs to another save slot.');
  }
  const current = await slots.get(slotId);
  if (current && !isSupportedSavePayloadVersion(current)) {
    tx.abort();
    try { await tx.done; } catch {}
    throw new Error('The selected slot contains a newer or unsupported save. Update the app before restoring over it.');
  }
  const nextRevision = current ? nextSaveRevision(current.saveRevision) : 0;
  if (current) {
    const snapshot = normalizeSaveData(current);
    await backups.add({ slotId, reason: 'before-restore', createdAt: Date.now(), save: snapshot, checksum: checksumSaveData(snapshot) });
  }
  await slots.put({
    ...structuredClone(DEFAULT_SAVE),
    ...normalizeSaveData(backup.save),
    slotName: current?.slotName || normalizeSlotName(backup.save.slotName, 'Restored Slot'),
    saveRevision: nextRevision,
    createdAt: Number.isFinite(Number(current?.createdAt)) && Number(current.createdAt) > 0 ? Number(current.createdAt) : Number.isFinite(Number(backup.save.createdAt)) && Number(backup.save.createdAt) > 0 ? Number(backup.save.createdAt) : Date.now()
  }, slotId);
  await trimSlotBackups(backups, slotId);
  await tx.done;
  await syncPlatformSaveSlotsFromIndexedDb();
  } catch (error) {
    try { tx.abort(); } catch {}
    try { await tx.done; } catch {}
    throw error;
  }
}

export async function createSaveBackup(slotId, reason = 'manual') {
  validateSlotId(slotId);
  const database = await db();
  // Read the live slot and add its recovery snapshot in one transaction. An
  // autosave cannot interleave between the snapshot and backup insertion.
  const tx = database.transaction(['slots', 'backups'], 'readwrite');
  try {
  const slots = tx.objectStore('slots');
  const backups = tx.objectStore('backups');
  const current = await slots.get(slotId);
  if (!current || !isValidSavePayload(current) || !isSupportedSavePayloadVersion(current)) {
    tx.abort();
    try { await tx.done; } catch {}
    throw new Error('This save slot is missing or contains invalid data.');
  }
  const snapshot = normalizeSaveData(current);
  const id = await backups.add({
    slotId,
    reason: String(reason || 'manual').slice(0, 48),
    createdAt: Date.now(),
    save: snapshot,
    checksum: checksumSaveData(snapshot)
  });
  await trimSlotBackups(backups, slotId);
  await tx.done;
  return id;
  } catch (error) {
    try { tx.abort(); } catch {}
    try { await tx.done; } catch {}
    throw error;
  }
}

export async function exportSaveBackup(slotId, backupId) {
  validateSlotId(slotId);
  const id = validateBackupId(backupId);
  const database = await db();
  const tx = database.transaction('backups', 'readonly');
  const backup = await tx.objectStore('backups').get(id);
  await tx.done;
  if (!backup || backup.slotId !== slotId || !isValidSavePayload(backup.save) || !isSupportedSavePayloadVersion(backup.save)
      || (backup.checksum !== undefined && !hasValidSaveChecksum(backup.save, backup.checksum))) {
    throw new Error('This backup is missing, damaged or belongs to another save slot.');
  }
  const snapshot = normalizeSaveData(backup.save);
  return JSON.stringify({
    format: 'techy-clicker-backup',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    backup: {
      reason: String(backup.reason || 'recovery').slice(0, 48),
      createdAt: Number.isFinite(Number(backup.createdAt)) && Number(backup.createdAt) > 0 ? Number(backup.createdAt) : Date.now(),
      save: snapshot,
      checksum: checksumSaveData(snapshot)
    }
  }, null, 2);
}

export async function importSaveBackup(slotId, json) {
  validateSlotId(slotId);
  validateImportText(json, 'backup');
  let parsed;
  try { parsed = JSON.parse(json); }
  catch { throw new Error('This backup file is not valid JSON.'); }
  if (parsed?.format !== 'techy-clicker-backup') throw new Error('This file is not a Techy Clicker backup.');
  if (!Number.isInteger(parsed.schemaVersion) || parsed.schemaVersion !== 1) {
    throw new Error('This backup uses an unsupported format version.');
  }
  const source = parsed.backup;
  if (!source || typeof source !== 'object' || Array.isArray(source) || !isValidSavePayload(source.save) || !isSupportedSavePayloadVersion(source.save)
      || (source.checksum !== undefined && !hasValidSaveChecksum(source.save, source.checksum))) {
    throw new Error('This file does not contain a valid save backup.');
  }
  const snapshot = normalizeSaveData(source.save);
  const database = await db();
  const tx = database.transaction(['slots', 'backups'], 'readwrite');
  try {
  const slots = tx.objectStore('slots');
  const store = tx.objectStore('backups');
  if (!(await slots.get(slotId))) {
    tx.abort();
    try { await tx.done; } catch {}
    throw new Error('The selected save slot no longer exists. Choose an existing slot before importing a backup.');
  }
  const id = await store.add({
    slotId,
    reason: 'imported',
    sourceReason: String(source.reason || 'recovery').slice(0, 48),
    sourceCreatedAt: Number.isFinite(Number(source.createdAt)) && Number(source.createdAt) > 0 ? Number(source.createdAt) : null,
    createdAt: Date.now(),
    save: snapshot,
    checksum: checksumSaveData(snapshot)
  });
  await trimSlotBackups(store, slotId);
  await tx.done;
  await syncPlatformSaveSlotsFromIndexedDb();
  return id;
  } catch (error) {
    try { tx.abort(); } catch {}
    try { await tx.done; } catch {}
    throw error;
  }
}

export async function deleteSaveBackup(slotId, backupId) {
  validateSlotId(slotId);
  const id = validateBackupId(backupId);
  const database = await db();
  const tx = database.transaction('backups', 'readwrite');
  try {
  const store = tx.objectStore('backups');
  const backup = await store.get(id);
  if (!backup || backup.slotId !== slotId) {
    tx.abort();
    try { await tx.done; } catch {}
    throw new Error('This backup does not exist in the selected save slot.');
  }
  await store.delete(id);
  await tx.done;
  } catch (error) {
    try { tx.abort(); } catch {}
    try { await tx.done; } catch {}
    throw error;
  }
}

export async function listSaveBackups(slotId = null) {
  if (slotId !== null) validateSlotId(slotId);
  const database = await db();
  const tx = database.transaction('backups', 'readonly');
  const store = tx.objectStore('backups');
  const backups = slotId ? await getBackupsForSlot(store, slotId) : await getAllBackupsNewestFirst(store);
  await tx.done;
  return slotId ? backups.sort(compareBackupsNewestFirst) : backups;
}

export async function pruneSaveBackups({ slotId = null, keep = MAX_BACKUPS_PER_SLOT } = {}) {
  if (slotId !== null) validateSlotId(slotId);
  const requested = Number(keep);
  const limit = Math.max(1, Math.min(100, Number.isFinite(requested) ? Math.floor(requested) : MAX_BACKUPS_PER_SLOT));
  const database = await db();
  const tx = database.transaction('backups', 'readwrite');
  try {
  const store = tx.objectStore('backups');
  const all = slotId ? await getBackupsForSlot(store, slotId) : await getAllBackupsNewestFirst(store);
  const groups = new Map();
  for (const item of all) {
    const group = groups.get(item.slotId) || [];
    group.push(item);
    groups.set(item.slotId, group);
  }
  let removed = 0;
  for (const group of groups.values()) {
    if (slotId) group.sort(compareBackupsNewestFirst);
    for (const item of group.slice(limit)) {
      await store.delete(item.id);
      removed += 1;
    }
  }
  await tx.done;
  return removed;
  } catch (error) {
    try { tx.abort(); } catch {}
    try { await tx.done; } catch {}
    throw error;
  }
}
export async function getActiveSaveSlotId() {
  const database = await db();
  const transaction = database.transaction(['slots', 'appMeta'], 'readonly');
  const [slotIds, storedActiveSlotId] = await Promise.all([
    transaction.objectStore('slots').getAllKeys(),
    transaction.objectStore('appMeta').get('activeSlotId')
  ]);
  await transaction.done;
  return resolveActiveSaveSlotId(storedActiveSlotId, slotIds);
}

