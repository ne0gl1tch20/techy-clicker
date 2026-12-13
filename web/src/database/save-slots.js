// Save-slot CRUD and slot metadata. Save payload validation is delegated to save-normalization.js.
import { db } from './connection.js';
import { DEFAULT_SAVE } from '../data/game-data.js';
import { normalizeSaveData } from './save-normalization.js';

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
  const activeSlotId = storedActiveSlotId || 'slot-1';
  const slots = keys.map((id, index) => {
    const save = saves[index];
    return {
      id,
      name: save?.slotName || (id === 'slot-1' ? 'Slot 1' : id),
      lastPlayed: save?.lastSeen || null,
      points: Number(save?.points) || 0,
      active: id === activeSlotId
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
  const database = await db();
  // add() and the uniqueness check share one transaction, preventing two
  // simultaneous create requests from silently overwriting the same slot.
  const transaction = database.transaction('slots', 'readwrite');
  const slots = transaction.objectStore('slots');
  try {
    await slots.add({
      ...structuredClone(DEFAULT_SAVE),
      slotName: String(name).trim() || 'New Slot',
      createdAt: Date.now(),
      lastSeen: Date.now()
    }, id);
    await transaction.done;
  } catch (error) {
    try { transaction.abort(); } catch {}
    try { await transaction.done; } catch {}
    if (error?.name === 'ConstraintError') throw new Error('That save slot already exists.');
    throw error;
  }
  return id;
}

export async function renameSaveSlot(id, name) {
  const database = await db();
  // Serialize renames with autosaves so a stale save cannot race and restore
  // the previous name after this operation completes.
  const transaction = database.transaction('slots', 'readwrite');
  const store = transaction.store;
  const save = await store.get(id);
  if (!save) {
    transaction.abort();
    throw new Error('Save slot not found.');
  }
  save.slotName = String(name).trim().slice(0, 32) || save.slotName;
  await store.put(save, id);
  await transaction.done;
}

export async function setActiveSaveSlot(id) {
  const database = await db();
  // Slot creation and activation are one transaction. If the app is interrupted,
  // it cannot leave the active-slot pointer half-updated.
  const transaction = database.transaction(['slots', 'appMeta'], 'readwrite');
  const slots = transaction.objectStore('slots');
  const metadata = transaction.objectStore('appMeta');
  if (!(await slots.get(id))) {
    const name = id === 'slot-1' ? 'Slot 1' : id === 'slot-2' ? 'Slot 2' : id === 'slot-3' ? 'Slot 3' : 'New Slot';
    await slots.put({ ...structuredClone(DEFAULT_SAVE), slotName: name, createdAt: Date.now(), lastSeen: Date.now() }, id);
  }
  metadata.put(id, 'activeSlotId');
  await transaction.done;
  return id;
}

export async function duplicateSaveSlot(id, name) {
  const database = await db();
  const duplicateId = 'slot-' + crypto.randomUUID();
  // Snapshot the source and insert its copy under one transaction so the
  // duplicate cannot capture a half-updated source save.
  const transaction = database.transaction('slots', 'readwrite');
  const slots = transaction.objectStore('slots');
  const save = await slots.get(id);
  if (!save) {
    transaction.abort();
    try { await transaction.done; } catch {}
    throw new Error('Save slot not found.');
  }
  await slots.add({
    ...normalizeSaveData(save),
    slotName: String(name).trim() || 'Copy of ' + (save.slotName || 'Slot'),
    createdAt: Date.now()
  }, duplicateId);
  await transaction.done;
  return duplicateId;
}

export async function deleteSaveSlot(id) {
  const database = await db();
  // Check the active pointer and delete inside one transaction so a concurrent
  // slot switch cannot turn the active save into a deletion target.
  const transaction = database.transaction(['slots', 'appMeta', 'backups'], 'readwrite');
  const slots = transaction.objectStore('slots');
  const metadata = transaction.objectStore('appMeta');
  const backups = transaction.objectStore('backups');
  const keys = await slots.getAllKeys();
  const active = await metadata.get('activeSlotId') || 'slot-1';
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
  const slotBackups = await backups.getAll();
  for (const backup of slotBackups) {
    if (backup.slotId === id) await backups.delete(backup.id);
  }
  await slots.delete(id);
  await transaction.done;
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
  // Export the slot from one readonly snapshot so the JSON cannot mix fields
  // from two autosave commits.
  const tx = database.transaction('slots', 'readonly');
  const save = await tx.objectStore('slots').get(id);
  await tx.done;
  if (!save) throw new Error('Save slot not found.');
  return JSON.stringify({
    format: 'techy-clicker-save',
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    save: normalizeSaveData(save)
  }, null, 2);
}

export async function importSaveSlot(id, json) {
  let parsed;
  try { parsed = JSON.parse(json); }
  catch { throw new Error('This file is not valid JSON.'); }
  const isEnvelope = parsed?.format === 'techy-clicker-save';
  if (isEnvelope && (!Number.isInteger(parsed.schemaVersion) || parsed.schemaVersion < 1 || parsed.schemaVersion > 2)) {
    throw new Error('This save was created by a newer or unsupported save format.');
  }
  const rawSave = isEnvelope ? parsed.save : parsed;
  if (!rawSave || typeof rawSave !== 'object' || Array.isArray(rawSave)
      || !Array.isArray(rawSave.generatorCounts)
      || !Number.isFinite(Number(rawSave.points))
      || rawSave.generatorCounts.some(value => !Number.isFinite(Number(value)) || Number(value) < 0)) {
    throw new Error('This file is not a valid Techy Clicker save.');
  }
  const save = normalizeSaveData(rawSave);
  const database = await db();
  // Backup creation and replacement are one transaction. Any failed write
  // aborts both operations, leaving the original slot untouched.
  const tx = database.transaction(['slots', 'backups'], 'readwrite');
  const slots = tx.objectStore('slots');
  const backups = tx.objectStore('backups');
  const current = await slots.get(id);
  if (current) {
    await backups.add({ slotId: id, reason: 'before-import', createdAt: Date.now(), save: structuredClone(current) });
  }
  await slots.put({
    ...structuredClone(DEFAULT_SAVE),
    ...save,
    slotName: current?.slotName || save.slotName || 'Imported Slot',
    createdAt: current?.createdAt || Date.now()
  }, id);
  await tx.done;
}

export async function restoreSaveBackup(slotId, backupId) {
  const database = await db();
  const tx = database.transaction(['slots', 'backups'], 'readwrite');
  const slots = tx.objectStore('slots');
  const backups = tx.objectStore('backups');
  const backup = await backups.get(backupId);
  if (!backup || backup.slotId !== slotId || !backup.save || typeof backup.save !== 'object'
      || !Array.isArray(backup.save.generatorCounts) || !Number.isFinite(Number(backup.save.points))) {
    tx.abort();
    try { await tx.done; } catch {}
    throw new Error('This backup is missing, damaged or belongs to another save slot.');
  }
  const current = await slots.get(slotId);
  if (current) {
    await backups.add({ slotId, reason: 'before-restore', createdAt: Date.now(), save: structuredClone(current) });
  }
  await slots.put({
    ...structuredClone(DEFAULT_SAVE),
    ...normalizeSaveData(backup.save),
    slotName: current?.slotName || backup.save.slotName || 'Restored Slot',
    createdAt: current?.createdAt || backup.save.createdAt || Date.now()
  }, slotId);
  await tx.done;
}

export async function listSaveBackups(slotId = null) {
  const database = await db();
  const tx = database.transaction('backups', 'readonly');
  const backups = await tx.objectStore('backups').getAll();
  await tx.done;
  return backups.filter(item => !slotId || item.slotId === slotId).sort((a, b) => b.createdAt - a.createdAt);
}

export async function pruneSaveBackups({ slotId = null, keep = 20 } = {}) {
  const limit = Math.max(1, Math.min(100, Math.floor(Number(keep) || 20)));
  const database = await db();
  const tx = database.transaction('backups', 'readwrite');
  const store = tx.objectStore('backups');
  const all = await store.getAll();
  const groups = new Map();
  for (const item of all) {
    if (slotId && item.slotId !== slotId) continue;
    const group = groups.get(item.slotId) || [];
    group.push(item);
    groups.set(item.slotId, group);
  }
  let removed = 0;
  for (const group of groups.values()) {
    group.sort((a, b) => b.createdAt - a.createdAt);
    for (const item of group.slice(limit)) {
      await store.delete(item.id);
      removed += 1;
    }
  }
  await tx.done;
  return removed;
}
export async function getActiveSaveSlotId() {
  const database = await db();
  return await database.get('appMeta', 'activeSlotId') || 'slot-1';
}

