// Active-slot save loading, migration persistence and reset backups.
import { db } from './connection.js';
import { DEFAULT_SAVE } from '../data/game-data.js';
import { CURRENT_SAVE_VERSION, normalizeSaveData } from './save-normalization.js';

export async function loadSave() {
  const database = await db();
  const activeSlotId = await database.get('appMeta', 'activeSlotId') || 'slot-1';
  const saved = await database.get('slots', activeSlotId) || await database.get('state', 'current');
  const merged = normalizeSaveData(saved);
  // Slot identity is metadata, not gameplay state. Keep it through migrations.
  if (saved?.slotName) merged.slotName = String(saved.slotName).slice(0, 32);
  if (saved?.createdAt) merged.createdAt = Number(saved.createdAt) || Date.now();
  if (!saved || Number(saved.version) < CURRENT_SAVE_VERSION || JSON.stringify(saved) !== JSON.stringify(merged)) {
    await database.put('slots', merged, activeSlotId);
  }
  return merged;
}

export async function saveGame(state) {
  const database = await db();
  const activeSlotId = await database.get('appMeta', 'activeSlotId') || 'slot-1';
  // Read and write slot data in one transaction. The stored slot name is
  // authoritative so an older in-memory game state cannot undo a rename.
  const transaction = database.transaction('slots', 'readwrite');
  const store = transaction.store;
  const existing = await store.get(activeSlotId);
  await store.put({
    ...state,
    slotName: existing?.slotName || state.slotName || (activeSlotId === 'slot-1' ? 'Slot 1' : activeSlotId),
    createdAt: existing?.createdAt || state.createdAt || Date.now(),
    lastSeen: Date.now()
  }, activeSlotId);
  await transaction.done;
}

export async function resetDatabase() {
  const database = await db();
  const activeSlotId = await database.get('appMeta', 'activeSlotId') || 'slot-1';
  const current = await database.get('slots', activeSlotId);
  if (current) await database.add('backups', { slotId: activeSlotId, reason: 'before-reset', createdAt: Date.now(), save: structuredClone(current) });
  const tx = database.transaction(['slots', 'events'], 'readwrite');
  tx.objectStore('slots').put({
    ...structuredClone(DEFAULT_SAVE),
    slotName: current?.slotName || (activeSlotId === 'slot-1' ? 'Slot 1' : activeSlotId),
    createdAt: current?.createdAt || Date.now()
  }, activeSlotId);
  tx.objectStore('events').clear();
  await tx.done;
}
