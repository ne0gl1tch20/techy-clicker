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
