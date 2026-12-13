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
  const transaction = database.transaction(['slots', 'appMeta'], 'readwrite');
  const slots = transaction.objectStore('slots');
  const metadata = transaction.objectStore('appMeta');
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
  // The backup and replacement are one commit. An interrupted import can
  // never leave the old save backed up while the slot still contains partial data.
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
export async function getActiveSaveSlotId() {
  const database = await db();
  return await database.get('appMeta', 'activeSlotId') || 'slot-1';
}

export async function listSaveBackups(slotId = null) {
  const database = await db();
  const backups = await database.getAll('backups');
  return backups.filter(item => !slotId || item.slotId === slotId).sort((a, b) => b.createdAt - a.createdAt);
}
