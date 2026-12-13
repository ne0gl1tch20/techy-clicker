// Active-slot save loading, migration persistence and reset backups.
import { db } from './connection.js';
import { DEFAULT_SAVE } from '../data/game-data.js';
import { CURRENT_SAVE_VERSION, normalizeSaveData } from './save-normalization.js';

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
