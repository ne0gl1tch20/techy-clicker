import { openDB } from 'idb';
import { DEFAULT_SAVE, DEFAULT_SETTINGS, GENERATORS } from '../data/game-data.js';

const DB_NAME = 'techy-clicker-local';
const DB_VERSION = 2;
const GENERATORS_COUNT = GENERATORS.length;
let database;

export async function db() {
  if (!database) database = openDB(DB_NAME, DB_VERSION, {
    upgrade(database) {
      if (!database.objectStoreNames.contains('state')) database.createObjectStore('state');
      if (!database.objectStoreNames.contains('settings')) database.createObjectStore('settings');
      if (!database.objectStoreNames.contains('events')) database.createObjectStore('events', { keyPath: 'id', autoIncrement: true });
    }
  });
  return database;
}

export async function loadSave() {
  const database = await db();
  const saved = await database.get('state', 'current');
  const merged = { ...structuredClone(DEFAULT_SAVE), ...(saved || {}) };
  merged.version = DEFAULT_SAVE.version;
  merged.generatorCounts = Array.from({ length: GENERATORS_COUNT }, (_, i) => Math.max(0, Number(merged.generatorCounts?.[i]) || 0));
  merged.achievements = Array.isArray(merged.achievements) ? merged.achievements : [];
  merged.permanentClickLevel = Math.max(0, Number(merged.permanentClickLevel) || 0);
  merged.permanentIncomeLevel = Math.max(0, Number(merged.permanentIncomeLevel) || 0);
  merged.permanentDiscountLevel = Math.max(0, Number(merged.permanentDiscountLevel) || 0);
  return merged;
}
export async function saveGame(state) {
  const database = await db();
  await database.put('state', { ...state, lastSeen: Date.now() }, 'current');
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
  const tx = database.transaction(['state', 'events'], 'readwrite');
  await Promise.all([tx.objectStore('state').clear(), tx.objectStore('events').clear(), tx.done]);
}
