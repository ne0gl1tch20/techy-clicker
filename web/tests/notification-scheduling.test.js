import test from 'node:test';
import assert from 'node:assert/strict';
import { deferUntilQuietHoursEnd, getNativeNotificationId, getNotificationScopeKey, isWithinQuietHours, resolveNotificationDeliveryTime, selectNotificationCandidates } from '../src/core/notification-scheduling.js';
test('quiet hours defer a reminder to the configured local end time', () => {
  const now = new Date(2026, 11, 20, 23, 15).getTime();
  const deferred = deferUntilQuietHoursEnd(now, { enabled: true, start: '22:00', end: '08:00' });
  assert.equal(new Date(deferred).getHours(), 8);
  assert.equal(new Date(deferred).getDate(), 21);
});
test('daytime and cross-midnight quiet windows are evaluated correctly', () => {
  const now = new Date(2026, 11, 20, 13, 0).getTime();
  assert.equal(isWithinQuietHours(now, { enabled: true, start: '12:00', end: '14:00' }), true);
  assert.equal(isWithinQuietHours(now, { enabled: true, start: '22:00', end: '08:00' }), false);
});
test('a full-day quiet window suppresses scheduling', () => {
  const now = new Date(2026, 11, 20, 12, 0).getTime();
  assert.equal(deferUntilQuietHoursEnd(now, { enabled: true, start: '08:00', end: '08:00' }), null);
});
test('snoozed notifications are scheduled no earlier than their snooze time', () => {
  const now = 1_000_000, snooze = now + 2 * 60 * 60_000;
  assert.equal(resolveNotificationDeliveryTime({ id: 'a', createdAt: now, snoozedUntil: snooze }, { now }), snooze);
});
test('expired and over-age notifications are never scheduled', () => {
  const now = 10_000_000;
  assert.equal(resolveNotificationDeliveryTime({ id: 'old', createdAt: now - 25 * 60 * 60_000 }, { now }), null);
  assert.equal(resolveNotificationDeliveryTime({ id: 'expired', createdAt: now, expiresAt: now - 1 }, { now }), null);
});
test('custom quiet-hour times are parsed instead of silently falling back to defaults', () => {
  const now = new Date(2026, 11, 20, 13, 0).getTime();
  assert.equal(isWithinQuietHours(now, { enabled: true, start: '12:30', end: '14:30' }), true);
});
test('native notification identifiers are stable and isolated by save slot', () => {
  const first = getNotificationScopeKey('slot-1', 'daily'), second = getNotificationScopeKey('slot-2', 'daily');
  assert.notEqual(first, second);
  assert.notEqual(getNativeNotificationId(first), getNativeNotificationId(second));
  assert.equal(getNativeNotificationId(first), getNativeNotificationId(first));
});
test('quiet-hours deferral cannot push a notice beyond its expiry', () => {
  const now = new Date(2026, 11, 20, 23, 30).getTime();
  const expiresAt = new Date(2026, 11, 21, 7, 59).getTime();
  assert.equal(resolveNotificationDeliveryTime({ id: 'expires-before-wake', createdAt: now, expiresAt }, {
    now, quietHours: { enabled: true, start: '22:00', end: '08:00' }
  }), null);
});
test('quiet-hours deferral cannot revive a notice beyond its maximum age', () => {
  const now = new Date(2026, 11, 20, 23, 30).getTime();
  const createdAt = now - 23 * 60 * 60_000;
  assert.equal(resolveNotificationDeliveryTime({ id: 'too-old-after-deferral', createdAt }, {
    now, quietHours: { enabled: true, start: '22:00', end: '08:00' }, maxAgeMs: 24 * 60 * 60_000
  }), null);
});
test('a notice remains schedulable when quiet-hours deferral stays within expiry and age limits', () => {
  const now = new Date(2026, 11, 20, 23, 30).getTime();
  const expiresAt = new Date(2026, 11, 21, 9, 0).getTime();
  const result = resolveNotificationDeliveryTime({ id: 'valid-after-quiet-hours', createdAt: now, expiresAt }, {
    now, quietHours: { enabled: true, start: '22:00', end: '08:00' }
  });
  assert.equal(new Date(result).getHours(), 8);
  assert.ok(result < expiresAt);
});

test('daily delivery selection prioritizes high-value notices and keeps stable ties', () => {
  const candidates = [
    { scopeKey: 'low', deliveryAt: 100, item: { priority: 'low' } },
    { scopeKey: 'normal-late', deliveryAt: 300, item: { priority: 'normal' } },
    { scopeKey: 'high', deliveryAt: 500, item: { priority: 'high' } },
    { scopeKey: 'normal-early', deliveryAt: 200, item: { priority: 'normal' } }
  ];
  assert.deepEqual(selectNotificationCandidates(candidates, 2).map(item => item.scopeKey), ['high', 'normal-early']);
});
test('daily delivery selection handles zero limits and does not mutate its input', () => {
  const candidates = [{ id: 'b', priority: 'normal' }, { id: 'a', priority: 'high' }];
  assert.deepEqual(selectNotificationCandidates(candidates, 0), []);
  assert.deepEqual(candidates.map(item => item.id), ['b', 'a']);
});
