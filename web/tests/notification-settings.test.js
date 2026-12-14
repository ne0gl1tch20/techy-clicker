import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const gameSession = await readFile(new URL('../src/core/game-session.js', import.meta.url), 'utf8');
const moduleSource = await readFile(new URL('../src/interactions/notification-settings.js', import.meta.url), 'utf8');

test('notification preferences are isolated from the main game controller', () => {
  assert.match(main, /import \{ setupNotificationPreferencesInteractions \} from '\.\/interactions\/notification-settings\.js'/);
  assert.match(gameSession, /setupNotificationPreferencesInteractions\(\{/);
  assert.doesNotMatch(main, /function setupNotificationPreferences\(\)/);
});

test('notification settings preserve permission checks, quiet hours and persistence', () => {
  assert.match(moduleSource, /notifications-quiet-hours/);
  assert.match(moduleSource, /notifications-android/);
  assert.match(moduleSource, /getAndroidNotificationPermission\(\)/);
  assert.match(moduleSource, /await saveSettings\(settings\)/);
  assert.match(moduleSource, /syncAndroidNotificationDelivery\(\)/);
  assert.match(moduleSource, /await disableAndroidNotifications\(\)/);
});

test('quiet hours expose editable start and end times and persist both values', () => {
  assert.match(moduleSource, /notifications-quiet-start/);
  assert.match(moduleSource, /notifications-quiet-end/);
  assert.match(moduleSource, /prefs\\.quietHours\\[key\\] = input\\.value/);
  assert.match(moduleSource, /await saveQuietHours\\(\\)/);
});
