import test from 'node:test';
import assert from 'node:assert/strict';
import { DAILY_GEM_REWARDS, dailyGemReward } from '../src/core/daily-rewards.js';

test('daily gem schedule pays the agreed seven-day cycle', () => {
  assert.deepEqual(DAILY_GEM_REWARDS, [10, 15, 20, 25, 30, 40, 100]);
  assert.equal(DAILY_GEM_REWARDS.reduce((sum, amount) => sum + amount, 0), 240);
});

test('daily gem reward clamps streak days to the valid range', () => {
  assert.equal(dailyGemReward(0), 10);
  assert.equal(dailyGemReward(1), 10);
  assert.equal(dailyGemReward(7), 100);
  assert.equal(dailyGemReward(8), 100);
});

import { readFileSync } from 'node:fs';

test('daily claim grants Gems directly without creating mailbox reward mail', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const start = main.indexOf('async function claimDailyReward()');
  const end = main.indexOf('\nfunction runDevCommand', start);
  const claim = main.slice(start, end);
  assert.match(claim, /state\.gems=\(Number\(state\.gems\)\|\|0\)\+reward/);
  assert.doesNotMatch(claim, /addNotification|renderNotificationCenter|Mailbox/);
  assert.match(claim, /animateGemsToWallet\(reward\)/);
});

test('daily reward dialog uses a compact seven-day layout', () => {
  const styles = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  assert.match(styles, /\.daily-reward-card\{width:min\(100%,340px\)/);
  assert.match(styles, /\.daily-reward-schedule\{grid-template-columns:repeat\(7,minmax\(0,1fr\)\)/);
});
