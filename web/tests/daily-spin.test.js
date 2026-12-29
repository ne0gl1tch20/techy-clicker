import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SAVE } from '../src/data/game-data.js';
import { ensureDailySpins, getDailySpinSummary, getAdaptiveDailyGemReward, spinDailyReward, claimDailySpinReward } from '../src/core/daily-spin.js';

const fresh = () => structuredClone(DEFAULT_SAVE);
const local = (y, m, d, hour = 12) => new Date(y, m - 1, d, hour).getTime();

test('each spin type is independently available once per local day', () => {
  const state = fresh(), now = local(2026, 12, 29);
  const first = getDailySpinSummary(state, now);
  assert.deepEqual(first.spins.map(item => item.available), [true, false, false]);
  state.gems = 1000;
  assert.deepEqual(getDailySpinSummary(state, now).spins.map(item => item.available), [true, true, true]);
  const free = spinDailyReward(state, 'free', now);
  assert.equal(free.ok, true);
  assert.ok(BigInt(free.points) > 0n);
  assert.ok(free.gems > 0);
  assert.equal(BigInt(state.points), 0n);
  assert.equal(state.gems, 1000);
  assert.equal(spinDailyReward(state, 'regular', now).reason, 'claim-pending');
  const collected = claimDailySpinReward(state, 'free', now);
  assert.equal(collected.ok, true);
  assert.equal(BigInt(state.points), BigInt(free.points));
  assert.equal(state.gems, 1000 + free.gems);
  assert.equal(spinDailyReward(state, 'free', now).reason, 'already-used');
  assert.equal(spinDailyReward(state, 'regular', now).ok, true);
  assert.equal(claimDailySpinReward(state, 'regular', now).ok, true);
  assert.equal(spinDailyReward(state, 'gold', now).ok, true);
  assert.equal(claimDailySpinReward(state, 'gold', now).ok, true);
  assert.equal(spinDailyReward(state, 'gold', now).reason, 'already-used');
});

test('regular and gold spins deduct exact BigInt-safe costs', () => {
  const state = fresh(), now = local(2026, 12, 29);
  state.gems = '1000';
  const result = spinDailyReward(state, 'regular', now);
  assert.equal(result.ok, true);
  assert.equal(state.gems, 1000 - 240);
  assert.equal(state.lifetimeGemsEarned, 0);
  const collected = claimDailySpinReward(state, 'regular', now);
  assert.equal(collected.ok, true);
  assert.equal(state.gems, 1000 - 240 + result.gems);
  assert.equal(state.lifetimeGemsEarned, result.gems);
  assert.equal(spinDailyReward(state, 'gold', now).ok, true);
});

test('insufficient balance and invalid spin never consume an attempt', () => {
  const state = fresh(), now = local(2026, 12, 29);
  assert.equal(spinDailyReward(state, 'regular', now).reason, 'insufficient-gems');
  assert.equal(spinDailyReward(state, 'gold', now).reason, 'insufficient-gems');
  assert.equal(spinDailyReward(state, 'nope', now).reason, 'invalid-spin');
  assert.equal(getDailySpinSummary(state, now).spins[1].used, false);
});

test('spins reset at local midnight and legacy saves normalize safely', () => {
  const state = fresh(), first = local(2026, 12, 29, 23);
  assert.equal(spinDailyReward(state, 'free', first).ok, true);
  const nextDay = local(2026, 12, 30, 0);
  assert.equal(ensureDailySpins(state, nextDay).changed, true);
  assert.equal(getDailySpinSummary(state, nextDay).spins[0].used, false);
  assert.equal(getDailySpinSummary(state, nextDay).pending.type, 'free');
  assert.equal(claimDailySpinReward(state, 'free', nextDay).ok, true);
  assert.equal(getDailySpinSummary(state, nextDay).spins[0].used, true);
  state.dailySpins = { dayKey: '2026-12-30', used: { free: 'yes', regular: true, gold: true } };
  assert.deepEqual(ensureDailySpins(state, nextDay).spins.used, { free: false, regular: true, gold: true });
});

test('adaptive free Gem reward scales with current wallet bands', () => {
  assert.equal(getAdaptiveDailyGemReward(0), 10);
  assert.equal(getAdaptiveDailyGemReward(500), 15);
  assert.equal(getAdaptiveDailyGemReward(550), 25);
  assert.equal(getAdaptiveDailyGemReward('1000000'), 100);
});
