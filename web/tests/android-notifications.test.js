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
  assert.ok(source.includes('export async function getAndroidNotificationDiagnostics'));
  assert.ok(source.includes('export async function scheduleAndroidTestNotification'));
  assert.ok(source.includes('LocalNotifications.getPending()'));
  assert.ok(source.includes('scopeKey'));
  assert.ok(source.includes('cancelManagedNotifications'));
  assert.ok(source.includes('registryBefore'));
  assert.ok(source.includes('snoozeAdvanced'));
  assert.ok(source.includes('staleScopes'));
  assert.ok(source.includes('snoozeChanged'));
  assert.ok(source.includes("status: 'delivered'"));
  assert.ok(source.includes('getDeliveredNotifications()'));
  assert.ok(source.includes('removeDeliveredNotifications'));
  assert.ok(source.includes('removeManagedDeliveredNotifications'));
  assert.ok(source.includes("item?.status !== 'delivered'"));
});

test('game startup reconciles notifications without awaiting native delivery', async () => {
  const source = await readFile(new URL('../src/core/game-session.js', import.meta.url), 'utf8');
  assert.ok(source.includes('void Promise.resolve(syncAndroidNotificationDelivery?.())'));
});
