import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addNotification, canDeliverNotification, claimAllNotificationRewards, claimNotificationRewards, dismissNotification, getNotifications,
  hasUnreadEventContent, markEventContentRead, normalizeNotificationPreferences,
  snoozeNotification, markNotificationRead, markClaimedEventNotificationsRead, normalizeNotificationState
} from '../src/core/notifications.js';

const fresh = () => ({ notifications: [], notificationHistory: [], eventReadState: {} });

test('notification preferences normalize safely and support quiet hours', () => {
  assert.deepEqual(normalizeNotificationPreferences({ maxPerDay: 99, quietHours: { enabled: true, start: 'bad' } }), {
    enabled: true, reminders: true, nudges: true, androidEnabled: false, windowsEnabled: false,
    quietHours: { enabled: true, start: '22:00', end: '08:00' }, maxPerDay: 10,
    preferredTimeEnabled: false, preferredTime: '18:00', categoryCooldownMinutes: 240, suppressWhileActive: true
  });
  assert.equal(normalizeNotificationPreferences({ androidEnabled: true }).androidEnabled, true);
  assert.equal(normalizeNotificationPreferences({ androidEnabled: 'yes' }).androidEnabled, false);
  assert.equal(canDeliverNotification(fresh(), 'reminder', { quietHours: { enabled: true, start: '00:00', end: '23:59' } }, new Date(2026, 0, 1, 12).getTime()), false);
});

test('notifications can be created, listed, read, dismissed and snoozed', () => {
  const save = fresh(), now = 1000000;
  const created = addNotification(save, { type: 'reminder', title: 'Daily reward', body: 'A reward is ready.', dedupeKey: 'daily:1' }, { now });
  assert.equal(created.ok, true);
  assert.equal(getNotifications(save, { includeRead: false, now }).length, 1);
  assert.equal(markNotificationRead(save, created.notification.id, now + 1), true);
  assert.equal(getNotifications(save, { includeRead: false, now }).length, 0);
  assert.equal(snoozeNotification(save, created.notification.id, 60000, now), true);
  assert.equal(getNotifications(save, { now }).length, 0);
  assert.equal(dismissNotification(save, created.notification.id, now + 2), true);
  assert.equal(getNotifications(save, { now: now + 70000 }).length, 0);
});

test('duplicate reminders and daily frequency caps are enforced', () => {
  const save = fresh(), now = 2000000, prefs = { maxPerDay: 1 };
  assert.equal(addNotification(save, { type: 'nudge', title: 'Try a run', body: 'Play a quick round.', dedupeKey: 'arcade' }, { preferences: prefs, now }).ok, true);
  assert.equal(addNotification(save, { type: 'nudge', title: 'Try a run', body: 'Play a quick round.', dedupeKey: 'arcade' }, { preferences: prefs, now: now + 1 }).reason, 'suppressed');
  assert.equal(canDeliverNotification(save, 'reminder', prefs, now + 2), false);
});

test('event content remains unread until its current content version is acknowledged', () => {
  const save = fresh(), event = { id: 'winter-2026', contentVersion: '2' };
  assert.equal(hasUnreadEventContent(save, [event]), true);
  markEventContentRead(save, event.id, event.contentVersion, 1234);
  assert.equal(hasUnreadEventContent(save, [event]), false);
  assert.equal(hasUnreadEventContent(save, [{ ...event, contentVersion: '3' }]), true);
});

test('legacy achievement IDs are not re-awarded during schema migration', async () => {
  const { normalizeSaveData } = await import('../src/core/database.js');
  const migrated = normalizeSaveData({ version: 4, achievements: ['first-tap', 'first-machine'] });
  assert.equal(migrated.version, 18);
  assert.equal(migrated.achievementStates['first-tap'].status, 'claimed');
  assert.equal(migrated.achievementStates['first-tap'].legacy, true);
  assert.equal(migrated.saveRank.rank, 1);
  assert.equal(migrated.saveRank.exp, 0);
  assert.equal(migrated.saveRank.lifetimeExp, 0);
  assert.deepEqual(migrated.saveRank.dailyAwards, { day: '', totals: {} });
  assert.deepEqual(migrated.eventReadState, {});
});

test('save migration is idempotent and preserves gameplay progress', async () => {
  const { normalizeSaveData } = await import('../src/core/database.js');
  const old = { version: 4, points: 12345, gems: 12, totalClicks: 42, generatorCounts: [2, 1] };
  const once = normalizeSaveData(old), twice = normalizeSaveData(once);
  assert.equal(twice.points, 12345);
  assert.equal(twice.gems, 12);
  assert.equal(twice.totalClicks, 42);
  assert.deepEqual(twice.generatorCounts.slice(0, 2), [2, 1]);
  assert.deepEqual(twice.saveRank, once.saveRank);
  assert.deepEqual(twice.achievementStates, once.achievementStates);
});


test('mail attachments can be claimed once individually or in bulk', () => {
  const save = fresh(), now = 3000000;
  const first = addNotification(save, {
    type: 'reward', title: 'Daily delivery', body: 'A small reward.', rewards: { gems: 25, saveRankExp: 3 }
  }, { preferences: { maxPerDay: 10 }, now });
  const second = addNotification(save, {
    type: 'event', title: 'Event delivery', body: 'A larger reward.', rewards: { gems: 75, saveRankExp: 7 }
  }, { preferences: { maxPerDay: 10 }, now: now + 1 });
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  assert.deepEqual(claimNotificationRewards(save, first.notification.id, now + 2), {
    ok: true, rewards: { gems: 25, saveRankExp: 3 }
  });
  assert.equal(claimNotificationRewards(save, first.notification.id, now + 3).ok, false);
  assert.deepEqual(claimAllNotificationRewards(save, now + 4), {
    count: 1, rewards: { gems: 75, saveRankExp: 7 }
  });
  assert.deepEqual(claimAllNotificationRewards(save, now + 5), {
    count: 0, rewards: { gems: 0, saveRankExp: 0 }
  });
  assert.equal(getNotifications(save).find(item => item.id === second.notification.id).claimedAt, now + 4);
});


test('guaranteed reward mail bypasses reminder limits and quiet hours', () => {
  const save = fresh(), now = new Date(2026, 0, 1, 23).getTime();
  const result = addNotification(save, {
    type: 'reward', title: 'Daily reward', body: 'Your reward is ready.',
    rewards: { gems: 10, saveRankExp: 2 }, dedupeKey: 'daily:2026-01-01'
  }, {
    force: true,
    preferences: { enabled: false, maxPerDay: 0, quietHours: { enabled: true, start: '22:00', end: '08:00' } },
    now
  });
  assert.equal(result.ok, true);
  assert.deepEqual(result.notification.rewards, { gems: 10, saveRankExp: 2 });
});

test('claimed event rewards clear their stale event-ready notification', () => {
  const save = fresh(), now = 4000000;
  const notice = addNotification(save, {
    type: 'event', title: 'Event reward ready', body: 'A beta milestone is complete.',
    dedupeKey: 'beta-reward:beta-taps'
  }, { now });
  assert.equal(notice.ok, true);
  assert.equal(getNotifications(save, { includeRead: false }).length, 1);
  assert.equal(markClaimedEventNotificationsRead(save, ['beta-taps'], now + 1), true);
  assert.equal(getNotifications(save, { includeRead: false }).length, 0);
  assert.equal(markClaimedEventNotificationsRead(save, ['beta-taps'], now + 2), false);
});


test('notification normalization keeps only the latest fifty entries', () => {
  const input = Array.from({ length: 80 }, (_, index) => ({ id: 'notice-' + index, createdAt: index }));
  const normalized = normalizeNotificationState(input);
  assert.equal(normalized.length, 50);
  assert.equal(normalized[0].id, 'notice-30');
  assert.equal(normalized.at(-1).id, 'notice-79');
});

test('notification normalization rejects malformed records and control-character IDs', () => {
  const normalized = normalizeNotificationState([
    null,
    [],
    { id: '', title: 'empty' },
    { id: 'bad\u0000id', title: 'control' },
    { id: 'valid', title: 'kept' }
  ]);
  assert.deepEqual(normalized.map(item => item.id), ['valid']);
});

test('notification IDs are capped at 128 characters', () => {
  const normalized = normalizeNotificationState([{ id: 'n'.repeat(200) }]);
  assert.equal(normalized[0].id.length, 128);
});

test('notification timestamps reject negative and non-finite values while preserving nulls', () => {
  const [item] = normalizeNotificationState([{
    id: 'notice',
    createdAt: Infinity,
    readAt: null,
    dismissedAt: -1,
    snoozedUntil: NaN,
    claimedAt: null
  }]);
  assert.equal(item.createdAt, 0);
  assert.equal(item.readAt, null);
  assert.equal(item.dismissedAt, null);
  assert.equal(item.snoozedUntil, null);
  assert.equal(item.claimedAt, null);
});

test('notification rewards clamp non-finite and unsafe values', () => {
  const [item] = normalizeNotificationState([{
    id: 'notice',
    rewards: { gems: Infinity, saveRankExp: Number.MAX_SAFE_INTEGER + 1 }
  }]);
  assert.deepEqual(item.rewards, { gems: 0, saveRankExp: 0 });
});

test('notification rewards preserve safe non-negative integer values', () => {
  const [item] = normalizeNotificationState([{
    id: 'notice',
    rewards: { gems: 10, saveRankExp: 25 }
  }]);
  assert.deepEqual(item.rewards, { gems: 10, saveRankExp: 25 });
});

test('notification actions retain only supported navigation pages', () => {
  const [valid, invalid] = normalizeNotificationState([
    { id: 'valid', action: { page: 'events', javascript: 'ignored' } },
    { id: 'invalid', action: { page: 'settings', url: 'javascript:alert(1)' } }
  ]);
  assert.deepEqual(valid.action, { page: 'events' });
  assert.equal(invalid.action, null);
});

test('notification text and dedupe keys remain bounded', () => {
  const [item] = normalizeNotificationState([{
    id: 'notice',
    title: 'T'.repeat(150),
    body: 'B'.repeat(500),
    dedupeKey: 'D'.repeat(200)
  }]);
  assert.equal(item.title.length, 100);
  assert.equal(item.body.length, 360);
  assert.equal(item.dedupeKey.length, 120);
});

test('unknown notification types and priorities normalize to safe defaults', () => {
  const [item] = normalizeNotificationState([{ id: 'notice', type: 'arbitrary', priority: 'urgent' }]);
  assert.equal(item.type, 'system');
  assert.equal(item.priority, 'normal');
});

test('non-array notification storage normalizes to an empty list', () => {
  assert.deepEqual(normalizeNotificationState({ id: 'notice' }), []);
});


test('duplicate notification IDs keep only the newest record', () => {
  const normalized = normalizeNotificationState([
    { id: 'same', title: 'Old', createdAt: 10 },
    { id: 'other', title: 'Other', createdAt: 15 },
    { id: 'same', title: 'New', createdAt: 20 }
  ]);
  assert.deepEqual(normalized.map(item => item.id), ['other', 'same']);
  assert.equal(normalized.at(-1).title, 'New');
  assert.equal(normalized.at(-1).createdAt, 20);
});

test('notification IDs that collide after truncation are deduplicated safely', () => {
  const prefix = 'x'.repeat(128);
  const normalized = normalizeNotificationState([
    { id: prefix + '-old', title: 'Old' },
    { id: prefix + '-new', title: 'New' }
  ]);
  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].title, 'New');
});

test('mailbox attachments and claim-all totals preserve arbitrary-size Gem values', () => {
  const save = fresh(), huge = '90071992547409931234567890';
  const first = addNotification(save, {
    type: 'reward', title: 'Large delivery', body: 'Exact large Gem attachment.', rewards: { gems: huge, saveRankExp: 1 }
  }, { force: true, now: 5000000 });
  const second = addNotification(save, {
    type: 'reward', title: 'Second delivery', body: 'Another exact attachment.', rewards: { gems: '10', saveRankExp: 2 }
  }, { force: true, now: 5000001 });
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  const claimed = claimAllNotificationRewards(save, 5000002);
  assert.equal(claimed.count, 2);
  assert.equal(claimed.rewards.gems, '90071992547409931234567900');
  assert.equal(claimed.rewards.saveRankExp, 3);
});

test('adaptive notification preferences normalize preferred time, cooldown and active suppression', () => {
  const prefs = normalizeNotificationPreferences({
    preferredTimeEnabled: true, preferredTime: 'bad', categoryCooldownMinutes: 5000, suppressWhileActive: false
  });
  assert.equal(prefs.preferredTimeEnabled, true);
  assert.equal(prefs.preferredTime, '18:00');
  assert.equal(prefs.categoryCooldownMinutes, 1440);
  assert.equal(prefs.suppressWhileActive, false);
});
