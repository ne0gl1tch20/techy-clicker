import test from 'node:test';
import assert from 'node:assert/strict';
import {
  supportsWindowsNotifications,
  syncWindowsNotifications,
  disableWindowsNotifications,
  scheduleWindowsTestNotification
} from '../src/core/windows-notifications.js';
import { createNotificationSync } from '../src/core/notification-sync.js';

function withTauri(invoke, run) {
  const previous = globalThis.window;
  globalThis.window = { __TAURI_INTERNALS__: {}, __TAURI__: { core: { invoke } } };
  return Promise.resolve().then(run).finally(() => {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  });
}

test('Android never routes notification reconciliation through a present Tauri bridge', async () => {
  let calls = 0;
  const androidCapacitor = {
    isNativePlatform: () => true,
    getPlatform: () => 'android'
  };
  const androidWindow = {
    __TAURI_INTERNALS__: {},
    __TAURI__: { core: { invoke: () => { calls++; } } }
  };
  assert.equal(supportsWindowsNotifications({ Capacitor: androidCapacitor, window: androidWindow }), false);
  assert.equal(calls, 0);
});

test('a Tauri-shaped browser bridge without the Windows runtime identity is not sufficient', () => {
  const browserWindow = { __TAURI__: { core: { invoke: () => {} } } };
  assert.equal(supportsWindowsNotifications({
    Capacitor: { isNativePlatform: () => false },
    window: browserWindow
  }), false);
});

test('Windows notification bridge schedules eligible notices with shared timing preferences', async () => {
  const now = Date.now();
  const notice = { id: 'event-1', type: 'event', title: 'Reward ready', body: 'Claim your reward.', createdAt: now, deliverAt: now + 60 * 60_000 };
  await withTauri(async (command, args) => {
    assert.equal(command, 'sync_windows_notifications');
    assert.equal(args.enabled, true);
    assert.equal(args.suppressWhileActive, true);
    assert.equal(args.items.length, 1);
    assert.equal(args.items[0].id, 'event-1');
    assert.equal(args.items[0].saveSlotId, 'slot-1');
    assert.ok(Date.parse(args.items[0].deliverAt) > Date.now());
    return { ok: true, scheduled: 1 };
  }, async () => {
    assert.equal(supportsWindowsNotifications(), true);
    const result = await syncWindowsNotifications([notice], {
      enabled: true, saveSlotId: 'slot-1', quietHours: { enabled: false },
      maxPerDay: 3, categoryCooldownMinutes: 120, suppressWhileActive: true
    });
    assert.equal(result.scheduled, 1);
  });
});

test('Windows notification bridge cancels scheduled tasks when disabled', async () => {
  await withTauri(async (command, args) => {
    assert.equal(command, 'sync_windows_notifications');
    assert.deepEqual(args.items, []);
    assert.equal(args.enabled, false);
    return { ok: true, scheduled: 0, cancelled: 2 };
  }, async () => {
    const result = await disableWindowsNotifications();
    assert.equal(result.cancelled, 2);
  });
});

test('Windows developer test notification schedules a one-off toast', async () => {
  await withTauri(async (command, args) => {
    assert.equal(command, 'sync_windows_notifications');
    assert.equal(args.enabled, true);
    assert.equal(args.suppressWhileActive, false);
    assert.equal(args.items.length, 1);
    assert.equal(args.items[0].saveSlotId, 'developer-test');
    assert.ok(Date.parse(args.items[0].deliverAt) >= Date.now() + 9_000);
    return { ok: true, scheduled: 1 };
  }, async () => {
    const result = await scheduleWindowsTestNotification({ title: 'Test', body: 'Works' });
    assert.equal(result.ok, true);
    assert.equal(result.scheduled, 1);
  });
});

test('notification reconciliation routes Windows installs to the Windows scheduler', async () => {
  const now = Date.now();
  const state = {
    notifications: [{ id: 'event-2', type: 'event', title: 'Event reward', body: 'Ready', createdAt: now, deliverAt: now + 60 * 60_000 }],
    lastDailyDay: [new Date().getFullYear(), String(new Date().getMonth() + 1).padStart(2, '0'), String(new Date().getDate()).padStart(2, '0')].join('-')
  };
  const settings = { notificationPreferences: { enabled: true, windowsEnabled: true, reminders: true, nudges: true, maxPerDay: 3 } };
  let windowsCalls = 0, androidCalls = 0;
  const sync = createNotificationSync({
    getState: () => state, getSettings: () => settings,
    getEventView: () => ({ enabled: false, tasks: [] }),
    getActiveSaveSlotId: () => 'slot-win',
    normalizeNotificationPreferences: value => value,
    markClaimedEventNotificationsRead: () => false, addNotification: () => ({ ok: false }),
    persist: () => {}, supportsAndroidNotifications: () => true,
    syncAndroidNotifications: async () => { androidCalls++; return { ok: true }; },
    supportsWindowsNotifications: () => true,
    syncWindowsNotifications: async (items, options) => {
      windowsCalls++;
      assert.equal(options.enabled, true);
      assert.equal(options.saveSlotId, 'slot-win');
      assert.equal(items.some(item => item.id === 'event-2'), true);
      return { ok: true, scheduled: 1 };
    },
    getAndroidNotificationPermission: async () => ({ display: 'granted' }),
    saveSettings: async () => {}, disableAndroidNotifications: async () => {},
    getNotifications: () => [], $: () => null, toast: () => {}
  });
  const result = await sync.syncAndroidNotificationDelivery();
  assert.equal(result.scheduled, 1);
  assert.equal(windowsCalls, 1);
  assert.equal(androidCalls, 0);
});
