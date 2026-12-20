import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { getAndroidNotificationPermission, supportsAndroidNotifications } from '../src/core/android-notifications.js';
test('Android notification delivery stays unavailable in a browser runtime', async () => {
  assert.equal(supportsAndroidNotifications(), false);
  assert.deepEqual(await getAndroidNotificationPermission(), { supported: false, display: 'unsupported' });
});
test('native diagnostics, test delivery and scoped pending reconciliation are exposed', async () => {
  const source = await readFile(new URL('../src/core/android-notifications.js', import.meta.url), 'utf8');
  assert.match(source, /export async function getAndroidNotificationDiagnostics/);
  assert.match(source, /export async function scheduleAndroidTestNotification/);
  assert.match(source, /LocalNotifications\\.getPending\\(\\)/);
  assert.match(source, /scopeKey/);
  assert.match(source, /cancelManagedNotifications/);
});
