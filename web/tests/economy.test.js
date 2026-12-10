import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SAVE } from '../src/data/game-data.js';
import { buyGenerator, buyTapUpgrade, click, generatorCost, prestige, recalculateRate, tick, applyOfflineProgress } from '../src/core/economy.js';
const fresh = () => structuredClone(DEFAULT_SAVE);

test('manual tap increments points, lifetime and tap count', () => {
  const state = fresh(); assert.equal(click(state), 1);
  assert.equal(state.points, 1); assert.equal(state.lifetimePoints, 1); assert.equal(state.totalClicks, 1);
});
test('generator purchase uses geometric cost and adds passive production', () => {
  const state = fresh(); state.points = 25;
  assert.equal(generatorCost(0, 0), 25); assert.equal(buyGenerator(state, 0), true);
  assert.equal(state.points, 0); assert.equal(state.generatorCounts[0], 1); assert.equal(state.perSecond, 0.5);
});
test('passive income preserves fractional progress', () => {
  const state = fresh(); state.perSecond = 2.5;
  tick(state, 1); tick(state, 1); assert.equal(state.points, 5); assert.equal(state.passiveProgress, 0);
});
test('tap upgrade doubles tap power and scales its next cost', () => {
  const state = fresh(); state.points = 10;
  assert.equal(buyTapUpgrade(state), true); assert.equal(state.perClick, 2); assert.equal(state.upgradeCost, 23);
});
test('prestige resets run progress but keeps lifetime and permanent upgrades', () => {
  const state = fresh(); state.points = 1_000_000; state.lifetimePoints = 1_500_000; state.permanentClickLevel = 2;
  assert.equal(prestige(state), true); assert.equal(state.points, 0); assert.equal(state.prestige, 1);
  assert.equal(state.cores, 1); assert.equal(state.lifetimePoints, 1_500_000);
  assert.equal(state.permanentClickLevel, 2); assert.equal(state.prestigeMultiplier, 1.25);
});
test('offline earnings are capped at eight hours', () => {
  const state = fresh(); state.perSecond = 1; state.lastSeen = 1;
  const result = applyOfflineProgress(state, 20 * 60 * 60 * 1000);
  assert.equal(result.earned, 28_800); assert.equal(state.points, 28_800);
});
test('rate recalculation applies prestige and permanent income bonuses', () => {
  const state = fresh(); state.generatorCounts[1] = 2; state.prestigeMultiplier = 1.5; state.permanentIncomeLevel = 1;
  assert.ok(Math.abs(recalculateRate(state) - 14.4) < 1e-9);
});
