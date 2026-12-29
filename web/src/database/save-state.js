// Active-slot save loading, migration persistence and reset backups.
import { db } from './connection.js';
import { initializePlatformSaveStorage, syncPlatformSaveSlotsFromIndexedDb } from '../core/save-storage.js';
import { isValidSaveSlotId, resolveActiveSaveSlotId } from './save-slot-identity.js';
import { DEFAULT_SAVE } from '../data/game-data.js';
import { CURRENT_SAVE_VERSION, normalizeSaveData, isValidLiveSaveState, isSupportedSavePayloadVersion, checksumSaveData, normalizeSaveRevision, nextSaveRevision } from './save-normalization.js';

const MAX_BACKUPS_PER_SLOT = 20;

function saveContentChecksum(save) {
  const snapshot = normalizeSaveData(save);
  delete snapshot.slotName;
  delete snapshot.createdAt;
  delete snapshot.lastSeen;
  delete snapshot.saveRevision;
  return checksumSaveData(snapshot);
}

function compareBackupsNewestFirst(a, b) {
  const aTime = Number.isFinite(Number(a.createdAt)) ? Math.max(0, Number(a.createdAt)) : 0;
  const bTime = Number.isFinite(Number(b.createdAt)) ? Math.max(0, Number(b.createdAt)) : 0;
  const aId = Number.isFinite(Number(a.id)) ? Number(a.id) : 0;
  const bId = Number.isFinite(Number(b.id)) ? Number(b.id) : 0;
  return bTime - aTime || bId - aId;
}

async function trimResetBackups(backups, slotId) {
  const records = backups.indexNames.contains('slotId')
    ? await backups.index('slotId').getAll(slotId)
    : (await backups.getAll()).filter(item => item.slotId === slotId);
  const all = records.sort(compareBackupsNewestFirst);
  for (const item of all.slice(MAX_BACKUPS_PER_SLOT)) await backups.delete(item.id);
}

export async function loadSaveSession() {
  await initializePlatformSaveStorage();
  const database = await db();
  // Read the active pointer, load its payload and persist any migration under
  // one readwrite transaction. A concurrent slot switch must wait until this
  // operation finishes, so migrated data cannot cross slot boundaries.
  const transaction = database.transaction(['slots', 'appMeta', 'state'], 'readwrite');
  try {
  const slots = transaction.objectStore('slots');
  const metadata = transaction.objectStore('appMeta');
  const legacyState = transaction.objectStore('state');
  const [slotIds, storedActiveSlotId] = await Promise.all([slots.getAllKeys(), metadata.get('activeSlotId')]);
  let activeSlotId = resolveActiveSaveSlotId(storedActiveSlotId, slotIds);
  if (activeSlotId !== storedActiveSlotId) await metadata.put(activeSlotId, 'activeSlotId');
  let slotSave = await slots.get(activeSlotId);
  const legacySave = await legacyState.get('current');
  let unsupportedSlotId = null;
  if (slotSave && !isSupportedSavePayloadVersion(slotSave)) {
    // Preserve the future-version slot untouched and open another compatible
    // slot when one exists, so a downgraded app does not lock out older saves.
    const compatibleIds = slotIds.filter(id => id !== activeSlotId && isValidSaveSlotId(id));
    let compatibleId = null;
    for (const id of compatibleIds) {
      const candidate = await slots.get(id);
      if (candidate && isSupportedSavePayloadVersion(candidate)) {
        compatibleId = id;
        slotSave = candidate;
        break;
      }
    }
    unsupportedSlotId = activeSlotId;
    if (compatibleId) {
      activeSlotId = compatibleId;
      slotSave = await slots.get(compatibleId);
    } else if (legacySave && isSupportedSavePayloadVersion(legacySave)) {
      // A supported legacy save can be moved into a fresh slot without
      // overwriting the future-version slot that was active.
      activeSlotId = 'slot-' + crypto.randomUUID();
      slotSave = undefined;
    } else {
      transaction.abort();
      try { await transaction.done; } catch {}
      throw new Error('The active save was created by a newer or unsupported version of Techy Clicker. Update the app before opening it to protect your progress.');
    }
    await metadata.put(activeSlotId, 'activeSlotId');
  }
  const saved = slotSave || legacySave;
  if (saved && !isSupportedSavePayloadVersion(saved)) {
    transaction.abort();
    try { await transaction.done; } catch {}
    throw new Error('This save was created by a newer or unsupported version of Techy Clicker. Update the app before opening it to protect your progress.');
  }
  const merged = normalizeSaveData(saved);
  // Slot identity is metadata, not gameplay state. Keep it through migrations.
  if (saved?.slotName) merged.slotName = String(saved.slotName).slice(0, 32);
  if (saved?.createdAt) merged.createdAt = Number(saved.createdAt) || Date.now();
  if (!slotSave || !saved || Number(saved.version) < CURRENT_SAVE_VERSION || JSON.stringify(saved) !== JSON.stringify(merged)) {
    // Bump the revision when an existing slot is migrated so another open tab
    // cannot later commit a pre-migration snapshot over the repaired record.
    merged.saveRevision = slotSave ? nextSaveRevision(saved?.saveRevision) : 0;
    await slots.put(merged, activeSlotId);
  }
  // Once a slot record is available, discard the obsolete single-save copy.
  // Keeping it around could resurrect stale progress if the slot is later missing.
  if (legacySave !== undefined && isSupportedSavePayloadVersion(legacySave)) {
    const legacySnapshot = slotSave ? saveContentChecksum(legacySave) : null;
    const slotSnapshot = slotSave ? saveContentChecksum(slotSave) : null;
    // Remove the old single-save copy only when it was migrated or is an
    // identical duplicate. A distinct legacy record may contain recoverable progress.
    if (!slotSnapshot || legacySnapshot === slotSnapshot) {
      await legacyState.delete('current');
    }
  }
  await transaction.done;
  await syncPlatformSaveSlotsFromIndexedDb();
  return { save: merged, slotId: activeSlotId, unsupportedSlotId };
  } catch (error) {
    try { transaction.abort(); } catch {}
    try { await transaction.done; } catch {}
    throw error;
  }
}

export async function loadSave() {
  return (await loadSaveSession()).save;
}

export async function saveGame(state, expectedSlotId = null) {
  if (!isValidLiveSaveState(state)) {
    throw new Error('Save data is invalid. The previous saved progress was kept.');
  }
  const normalized = normalizeSaveData(state);
  const database = await db();
  // Resolve the active pointer and write the payload under one transaction.
  // A queued snapshot from the previous slot must never land in a newly active slot.
  const transaction = database.transaction(['slots', 'appMeta'], 'readwrite');
  try {
  const slots = transaction.objectStore('slots');
  const metadata = transaction.objectStore('appMeta');
  const [slotIds, storedActiveSlotId] = await Promise.all([slots.getAllKeys(), metadata.get('activeSlotId')]);
  const activeSlotId = resolveActiveSaveSlotId(storedActiveSlotId, slotIds);
  if (activeSlotId !== storedActiveSlotId) await metadata.put(activeSlotId, 'activeSlotId');
  if (expectedSlotId && activeSlotId !== expectedSlotId) {
    transaction.abort();
    try { await transaction.done; } catch {}
    throw new Error('Save slot changed before this save could be committed.');
  }
  const existing = await slots.get(activeSlotId);
  if (existing && !isSupportedSavePayloadVersion(existing)) {
    transaction.abort();
    try { await transaction.done; } catch {}
    throw new Error('This save was updated by a newer or unsupported version. Reload with a compatible app before saving.');
  }
  const currentRevision = normalizeSaveRevision(existing?.saveRevision);
  const expectedRevision = Math.max(0, Math.floor(Number(normalized.saveRevision) || 0));
  if (expectedRevision !== currentRevision) {
    transaction.abort();
    try { await transaction.done; } catch {}
    throw new Error('Save changed in another tab. Reload this save slot before continuing.');
  }
  const nextRevision = nextSaveRevision(currentRevision);
  await slots.put({
    ...normalized,
    slotName: existing?.slotName || normalized.slotName || (activeSlotId === 'slot-1' ? 'Slot 1' : activeSlotId),
    saveRevision: nextRevision,
    createdAt: existing?.createdAt || normalized.createdAt || Date.now(),
    lastSeen: Date.now()
  }, activeSlotId);
  await transaction.done;
  await syncPlatformSaveSlotsFromIndexedDb();
  return nextRevision;
  } catch (error) {
    try { transaction.abort(); } catch {}
    try { await transaction.done; } catch {}
    throw error;
  }
}

export async function resetDatabase() {
  const database = await db();
  // Backup creation, active-slot resolution, reset and event clearing must be
  // atomic. A concurrent slot switch cannot redirect this reset to another slot.
  const transaction = database.transaction(['slots', 'appMeta', 'backups', 'events', 'state'], 'readwrite');
  try {
  const slots = transaction.objectStore('slots');
  const metadata = transaction.objectStore('appMeta');
  const backups = transaction.objectStore('backups');
  const events = transaction.objectStore('events');
  const legacyState = transaction.objectStore('state');
  const [slotIds, storedActiveSlotId] = await Promise.all([slots.getAllKeys(), metadata.get('activeSlotId')]);
  const activeSlotId = resolveActiveSaveSlotId(storedActiveSlotId, slotIds);
  if (activeSlotId !== storedActiveSlotId) await metadata.put(activeSlotId, 'activeSlotId');
  const slotSave = await slots.get(activeSlotId);
  const legacySave = await legacyState.get('current');
  const current = slotSave || legacySave;
  if (current && !isSupportedSavePayloadVersion(current)) {
    transaction.abort();
    try { await transaction.done; } catch {}
    throw new Error('This save was created by a newer or unsupported version. Update the app before resetting it to protect your progress.');
  }
  const legacySupported = legacySave && isSupportedSavePayloadVersion(legacySave);
  const legacyIsDistinct = Boolean(slotSave && legacySupported
    && saveContentChecksum(legacySave) !== saveContentChecksum(slotSave));
  const nextRevision = current ? nextSaveRevision(current.saveRevision) : 0;
  if (current) {
    const snapshot = normalizeSaveData(current);
    await backups.add({
      slotId: activeSlotId,
      reason: 'before-reset',
      createdAt: Date.now(),
      save: snapshot,
      checksum: checksumSaveData(snapshot)
    });
  }
  if (legacyIsDistinct) {
    const legacySnapshot = normalizeSaveData(legacySave);
    await backups.add({
      slotId: activeSlotId,
      reason: 'before-reset-legacy',
      createdAt: Date.now(),
      save: legacySnapshot,
      checksum: checksumSaveData(legacySnapshot)
    });
  }
  if (current || legacyIsDistinct) await trimResetBackups(backups, activeSlotId);
  await slots.put({
    ...structuredClone(DEFAULT_SAVE),
    slotName: current?.slotName || (activeSlotId === 'slot-1' ? 'Slot 1' : activeSlotId),
    saveRevision: nextRevision,
    createdAt: current?.createdAt || Date.now()
  }, activeSlotId);
  await events.clear();
  const [legacyKeys, legacyValues] = await Promise.all([legacyState.getAllKeys(), legacyState.getAll()]);
  for (let index = 0; index < legacyKeys.length; index++) {
    const value = legacyValues[index];
    const isFutureSave = Number.isSafeInteger(value?.version) && value.version > CURRENT_SAVE_VERSION;
    if (!isFutureSave) await legacyState.delete(legacyKeys[index]);
  }
  await transaction.done;
  await syncPlatformSaveSlotsFromIndexedDb();
  } catch (error) {
    try { transaction.abort(); } catch {}
    try { await transaction.done; } catch {}
    throw error;
  }
}
