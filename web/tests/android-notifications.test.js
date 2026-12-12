import test from 'node:test';
import assert from 'node:assert/strict';
import { getAndroidNotificationPermission, supportsAndroidNotifications } from '../src/core/android-notifications.js';

test('Android notification delivery stays unavailable in a browser runtime', async () => {
  assert.equal(supportsAndroidNotifications(), false);
  assert.deepEqual(await getAndroidNotificationPermission(), { supported: false, display: 'unsupported' });
});
