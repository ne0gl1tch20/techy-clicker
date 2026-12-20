import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateNotificationRules } from '../src/core/notification-rules.js';
test('event reward rules create candidates only for completed unclaimed tasks', () => {
  const candidates = evaluateNotificationRules({ eventView: { enabled: true, tasks: [
    { id: 'a', title: 'Tap 100 times', complete: true, claimed: false },
    { id: 'b', title: 'Tap 200 times', complete: true, claimed: true },
    { id: 'c', title: 'Tap 300 times', complete: false, claimed: false }
  ] } });
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].dedupeKey, 'beta-reward:a');
  assert.equal(candidates[0].action.page, 'events');
  assert.equal(candidates[0].priority, 'high');
});
test('event rule copy uses the injected localization function', () => {
  const calls = [];
  evaluateNotificationRules({ eventView: { enabled: true, tasks: [{ id: 'a', title: 'Task', complete: true, claimed: false }] },
    translate: (source, values = {}) => { calls.push(source); return source.replace('{task}', values.task || ''); } });
  assert.ok(calls.includes('Event reward ready'));
  assert.ok(calls.some(source => source.includes('{task}')));
});
test('daily check-in schedules one reminder for the next local midnight after today is claimed', () => {
  const now = new Date(2026, 11, 20, 16, 30).getTime();
  const candidates = evaluateNotificationRules({ state: { lastDailyDay: '2026-12-20' }, now });
  const daily = candidates.find(item => item.type === 'reminder');
  assert.ok(daily);
  assert.equal(new Date(daily.deliverAt).getDate(), 21);
  assert.equal(daily.action.page, 'objectives');
  assert.equal(daily.expiresAt, daily.deliverAt + 24 * 60 * 60_000);
});
test('daily reminder is absent until the current day reward has been claimed', () => {
  const now = new Date(2026, 11, 20, 16, 30).getTime();
  assert.deepEqual(evaluateNotificationRules({ state: { lastDailyDay: '2026-12-19' }, now }), []);
});
test('disabled event systems produce no event candidates', () => {
  assert.deepEqual(evaluateNotificationRules({ eventView: { enabled: false, tasks: [{ id: 'a', complete: true }] } }), []);
});
