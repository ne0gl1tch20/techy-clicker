import test from 'node:test';
import assert from 'node:assert/strict';
import { ECONOMIC_STAGES, getEconomicProgress, getEconomicScale } from '../src/core/economy-progression.js';
import { DEFAULT_SAVE, GENERATORS } from '../src/data/game-data.js';
import { generatorCost, generatorUpgradeCost, recalculateRate } from '../src/core/economy.js';

const fresh = () => structuredClone(DEFAULT_SAVE);

test('economic stages are selected from lifetime currency milestones', () => {
  assert.equal(getEconomicProgress(0).stage.id, 'startup');
  assert.equal(getEconomicProgress(999).stage.id, 'startup');
  assert.equal(getEconomicProgress(1_000).stage.id, 'growing');
  assert.equal(getEconomicProgress(1_000_000).stage.id, 'corporate');
  assert.equal(getEconomicProgress(1_000_000_000).stage.id, 'industrial');
  assert.equal(getEconomicProgress('1000000000000').stage.id, 'advanced');
});

test('economic scale interpolates smoothly and never decreases across milestones', () => {
  let previous = 0;
  for (const amount of [0, 250, 500, 750, 999, 1_000, 10_000, 100_000, 999_999, 1_000_000]) {
    const scale = getEconomicScale(amount);
    assert.ok(scale >= previous);
    previous = scale;
  }
  assert.equal(getEconomicScale(0), 1);
  assert.equal(getEconomicScale(1_000), 1.35);
  assert.equal(getEconomicScale(1_000_000), 1.8);
});

test('economic progression handles balances beyond Number.MAX_SAFE_INTEGER exactly', () => {
  const value = '900719925474099312345678901234567890';
  const result = getEconomicProgress(value);
  assert.equal(result.stage.id, 'cosmic');
  assert.equal(result.lifetimePoints, value);
  assert.equal(result.scale, ECONOMIC_STAGES.at(-1).scale);
});

test('economic scale follows lifetime earnings, not the current wallet', () => {
  const state = fresh();
  state.lifetimePoints = '1000000000';
  state.points = '1000000000';
  const before = getEconomicScale(state);
  state.points = 0;
  assert.equal(getEconomicScale(state), before);
  state.lifetimePoints = '0';
  assert.equal(getEconomicScale(state), 1);
});

test('generator purchase prices scale with lifetime progression', () => {
  const state = fresh();
  const base = generatorCost(0, 0, state);
  state.lifetimePoints = '1000000000';
  const scaled = generatorCost(0, 0, state);
  assert.ok(scaled > base);
  assert.equal(scaled, Math.floor(base * getEconomicScale(state)));
});

test('generator upgrade prices use the same lifetime progression scale', () => {
  const state = fresh();
  const base = generatorUpgradeCost(0, 0, state);
  state.lifetimePoints = '1000000000';
  const scaled = generatorUpgradeCost(0, 0, state);
  assert.ok(scaled > base);
  assert.equal(scaled, Math.floor(base * getEconomicScale(state)));
});

test('generator production scales with lifetime progression without changing generator counts', () => {
  const state = fresh();
  state.generatorCounts[0] = 10;
  recalculateRate(state);
  const baseRate = BigInt(state.productionRateScaled);
  state.lifetimePoints = '1000000000';
  recalculateRate(state);
  assert.equal(state.generatorCounts[0], 10);
  assert.equal(BigInt(state.productionRateScaled), baseRate * BigInt(Math.round(getEconomicScale(state) * 1_000_000_000)) / 1_000_000_000n);
});

test('generator catalog remains aligned with save arrays', () => {
  assert.equal(fresh().generatorCounts.length, GENERATORS.length);
});

test('manual taps receive the same lifetime-based economic scale', async () => {
  const { click } = await import('../src/core/economy.js');
  const state = fresh();
  state.lifetimePoints = '1000000000';
  assert.equal(click(state), 2);
  assert.equal(state.points, 2);
  assert.equal(state.lifetimePoints, '1000000002');
});
