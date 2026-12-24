import test from 'node:test';
import assert from 'node:assert/strict';
import { ECONOMIC_STAGES, getEconomicProgress, getEconomicScale } from '../src/core/economy-progression.js';
import { DEFAULT_SAVE, GENERATORS } from '../src/data/game-data.js';
import { generatorCost, generatorUpgradeCost, recalculateRate, getTapUpgradeCost, buyTapUpgrade, getPrestigeRequirement, tick, applyOfflineProgress } from '../src/core/economy.js';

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
  assert.equal(state.lifetimePoints, 1000000002);
});

test('generator ladder has ten ordered tiers with rising prices, output and cost growth', () => {
  assert.equal(GENERATORS.length, 10);
  for (let index = 1; index < GENERATORS.length; index++) {
    assert.ok(GENERATORS[index].baseCost > GENERATORS[index - 1].baseCost);
    assert.ok(GENERATORS[index].baseRate > GENERATORS[index - 1].baseRate);
    assert.ok(GENERATORS[index].growth > GENERATORS[index - 1].growth);
  }
});

test('tap upgrade price scales with economic stage and recalculates production', () => {
  const state = fresh();
  state.lifetimePoints = '1000000000';
  state.points = 100;
  assert.equal(getTapUpgradeCost(state), 25n);
  assert.equal(buyTapUpgrade(state), true);
  assert.equal(state.perClick, 2);
  assert.equal(state.points, 75);
  assert.equal(state.upgradeCost, 56n);
});

test('prestige requirements compound per world without borrowing another world count', () => {
  const state = fresh();
  assert.equal(getPrestigeRequirement(state), '1000000');
  state.worldState.prestigeCounts = { home: 2, candy: 1, cosmic: 0 };
  assert.equal(getPrestigeRequirement(state), '9000000');
  state.worldState.activeWorldId = 'candy';
  assert.equal(getPrestigeRequirement(state), '3000000');
  state.worldState.activeWorldId = 'home';
  state.worldState.prestigeCounts.home = 25;
  assert.equal(getPrestigeRequirement(state), (1_000_000n * (3n ** 25n)).toString());
});

test('active and offline production follow the same economic scaling path', () => {
  const active = fresh();
  const offline = fresh();
  for (const state of [active, offline]) {
    state.lifetimePoints = 500;
    state.points = 500;
    state.generatorCounts[0] = 1;
    recalculateRate(state);
  }
  for (let second = 0; second < 10; second++) tick(active, 1);
  offline.lastSeen = 1_000;
  applyOfflineProgress(offline, 11_000);
  assert.equal(active.points, offline.points);
  assert.equal(active.lifetimePoints, offline.lifetimePoints);
  recalculateRate(active);
  assert.equal(active.productionRateScaled, offline.productionRateScaled);
  assert.equal(getEconomicScale(active), getEconomicScale(offline));
});

test('legacy six-generator saves expand without losing owned generators or upgrade levels', async () => {
  const state = fresh();
  state.generatorCounts = [1, 2, 3, 4, 5, 6];
  state.generatorUpgradeLevels = [6, 5, 4, 3, 2, 1];
  const { normalizeSaveData } = await import('../src/database/save-normalization.js');
  const migrated = normalizeSaveData(state);
  assert.equal(migrated.generatorCounts.length, GENERATORS.length);
  assert.deepEqual(migrated.generatorCounts.slice(0, 6), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(migrated.generatorCounts.slice(6), [0, 0, 0, 0]);
  assert.deepEqual(migrated.generatorUpgradeLevels.slice(0, 6), [6, 5, 4, 3, 2, 1]);
});

test('generator ladder keeps the next-tier baseline purchase window near one minute', () => {
  for (const lifetime of [0, 1_000_000_000, '1000000000000000000']) {
    const state = fresh();
    state.lifetimePoints = lifetime;
    const scale = getEconomicScale(state);
    let previousProduction = 0;
    for (let index = 0; index < GENERATORS.length; index++) {
      if (index > 0) {
        const cost = generatorCost(index, 0, state);
        const scaledPreviousProduction = previousProduction * scale;
        const secondsToNextTier = cost / scaledPreviousProduction;
        assert.ok(Math.abs(secondsToNextTier - 60) < 0.01, GENERATORS[index].name + ' pacing: ' + secondsToNextTier);
      }
      previousProduction += GENERATORS[index].baseRate;
    }
  }
});


test('Double Tap Strength and its price stay exact beyond the Number safe-integer boundary', async () => {
  const { click } = await import('../src/core/economy.js');
  const state = fresh();
  state.upgradeLevel = 54;
  state.perClick = '90071992547409931234567890';
  state.points = '999999999999999999999999999999999999999999';
  const cost = getTapUpgradeCost(state);
  assert.equal(typeof cost, 'bigint');
  assert.ok(cost > BigInt(Number.MAX_SAFE_INTEGER));
  assert.equal(buyTapUpgrade(state), true);
  assert.equal(state.perClick, '180143985094819862469135781780');
  assert.equal(typeof state.upgradeCost, 'bigint');
  const before = BigInt(state.points);
  const earned = click(state);
  assert.equal(typeof earned, 'string');
  assert.equal(BigInt(state.points), before + BigInt(earned));
});

test('legacy numeric tap strength upgrades cleanly and world-safe values remain decimal strings', async () => {
  const { click } = await import('../src/core/economy.js');
  const state = fresh();
  state.points = 100;
  state.perClick = 8;
  assert.equal(buyTapUpgrade(state), true);
  assert.equal(state.perClick, 16);
  state.perClick = '900719925474099312345';
  assert.equal(click(state), '900719925474099312345');
});
