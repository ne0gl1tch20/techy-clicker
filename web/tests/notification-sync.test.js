import test from 'node:test';
import assert from 'node:assert/strict';
import { createNotificationSync } from '../src/core/notification-sync.js';

function localDayKey(date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

test('Android reconciliation includes the next daily check-in reminder and scopes it to the active save slot', async () => {
  const now = new Date();
  const state = { notifications: [], lastDailyDay: localDayKey(now) };
  const settings = { notificationPreferences: {
    enabled: true, androidEnabled: true, reminders: true, nudges: true,
    quietHours: { enabled: false, start: '22:00', end: '08:00' }
  } };
  let captured;
  const sync = createNotificationSync({
    getState: () => state,
    getSettings: () => settings,
    getEventView: () => ({ enabled: false, tasks: [] }),
    getActiveSaveSlotId: () => 'slot-2',
    normalizeNotificationPreferences: value => value,
    markClaimedEventNotificationsRead: () => false,
    addNotification: () => ({ ok: false }),
    persist: () => {},
    supportsAndroidNotifications: () => true,
    syncAndroidNotifications: async (items, options) => {
      captured = { items, options };
      return { ok: true, scheduled: 1, cancelled: 0, retained: 0, failed: 0 };
    },
    getAndroidNotificationPermission: async () => ({ supported: true, display: 'granted' }),
    saveSettings: async () => {},
    disableAndroidNotifications: async () => {},
    getNotifications: () => [],
    $: () => null,
    toast: () => {},
    translate: value => value
  });
  const result = await sync.syncAndroidNotificationDelivery();
  assert.equal(result.scheduled, 1);
  assert.equal(captured.options.saveSlotId, 'slot-2');
  assert.equal(captured.items.length, 1);
  assert.equal(captured.items[0].type, 'reminder');
  assert.equal(captured.items[0].action.page, 'objectives');
  assert.ok(captured.items[0].deliverAt > Date.now());
});

test('concurrent notification reconciliation requests share one in-flight delivery pass', async () => {
  const state = { notifications: [] };
  const settings = { notificationPreferences: { enabled: false, androidEnabled: false } };
  let calls = 0;
  const sync = createNotificationSync({
    getState: () => state, getSettings: () => settings,
    getEventView: () => ({ enabled: false, tasks: [] }),
    normalizeNotificationPreferences: value => value,
    markClaimedEventNotificationsRead: () => false, addNotification: () => ({ ok: false }),
    persist: () => {}, supportsAndroidNotifications: () => false,
    syncAndroidNotifications: async () => { calls++; return { ok: true }; },
    getAndroidNotificationPermission: async () => ({ display: 'granted' }),
    saveSettings: async () => {}, disableAndroidNotifications: async () => {},
    getNotifications: () => [], $: () => null, toast: () => {}
  });
  const [first, second] = await Promise.all([
    sync.syncAndroidNotificationDelivery(), sync.syncAndroidNotificationDelivery()
  ]);
  assert.deepEqual(first, second);
  assert.equal(calls, 0);
});

test('new contextual event notices trigger native reconciliation', async () => {
  const state = { notifications: [] };
  const settings = { notificationPreferences: { enabled: true, androidEnabled: true, reminders: true, nudges: true } };
  let nativeCalls = 0;
  const sync = createNotificationSync({
    getState: () => state, getSettings: () => settings,
    getEventView: () => ({ enabled: true, tasks: [{ id: 'event-1', title: 'Milestone', complete: true, claimed: false }] }),
    normalizeNotificationPreferences: value => value,
    markClaimedEventNotificationsRead: () => false,
    addNotification: (save, candidate) => { save.notifications.push({ id: candidate.dedupeKey, ...candidate, createdAt: Date.now() }); return { ok: true }; },
    persist: () => {}, supportsAndroidNotifications: () => true,
    syncAndroidNotifications: async () => { nativeCalls++; return { ok: true }; },
    getAndroidNotificationPermission: async () => ({ display: 'granted' }),
    saveSettings: async () => {}, disableAndroidNotifications: async () => {},
    getActiveSaveSlotId: () => 'slot-1', getNotifications: () => [], $: () => null, toast: () => {}
  });
  sync.syncContextualNotifications();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(nativeCalls, 1);
  assert.equal(state.notifications.length, 1);
});
