import { openDB } from 'idb';
import { DEFAULT_SAVE, DEFAULT_SETTINGS } from '../data/game-data.js';

const DB_NAME = 'techy-clicker-local';
const DB_VERSION = 1;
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
  return { ...structuredClone(DEFAULT_SAVE), ...(saved || {}) };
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
