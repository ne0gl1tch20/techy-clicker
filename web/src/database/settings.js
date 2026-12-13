// User preferences are stored separately from gameplay saves so slot switching cannot overwrite them.
import { db } from './connection.js';
import { DEFAULT_SETTINGS } from '../data/game-data.js';

export async function loadSettings() {
  const database = await db();
  return { ...DEFAULT_SETTINGS, ...((await database.get('settings', 'current')) || {}) };
}
export async function saveSettings(settings) {
  const database = await db();
  await database.put('settings', settings, 'current');
}
