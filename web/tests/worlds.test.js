import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { DEFAULT_SAVE, GENERATORS } from '../src/data/game-data.js';
import { getWorldPointsPackAmounts } from '../src/core/currency-store.js';
import { getWorldProductionMultiplier, getWorldUnlockProgress, getWorldPrestige, normalizeWorldState, setActiveWorld, WORLDS } from '../src/core/worlds.js';
import { normalizeSaveData } from '../src/database/save-normalization.js';
import { icon } from '../src/ui/icons.js';
import { recalculateRate, prestige, getPrestigeRequirement } from '../src/core/economy.js';

test('Prestige roadmap omits rewards when every world is already unlocked in save data', () => {
  const renderer = readFileSync(new URL('../src/ui/game-renderer.js', import.meta.url), 'utf8');
  assert.match(renderer, /const allWorldsUnlocked = WORLDS\.every\(item => unlockedWorldSet\.has\(item\.id\)\)/);
  assert.match(renderer, /const nextWorld = allWorldsUnlocked \? null/);
  assert.match(renderer, /const perksMarkup = allWorldsUnlocked \? ''/);
});

test('worlds unlock only after both Prestige and Save Rank requirements are met', () => {
  const migrated = normalizeSaveData({ ...structuredClone(DEFAULT_SAVE), saveRank: { rank: 99, exp: 0 } });
  assert.deepEqual(migrated.worldState.unlocked, ['home']);
  migrated.worldState.prestigeCounts.home = 15;
  migrated.worldState = normalizeWorldState(migrated.worldState, migrated.prestige, migrated.saveRank.rank);
  assert.deepEqual(migrated.worldState.unlocked, ['home', 'candy']);
  migrated.worldState.prestigeCounts.candy = 24;
  migrated.worldState = normalizeWorldState(migrated.worldState, migrated.prestige, migrated.saveRank.rank);
  assert.deepEqual(migrated.worldState.unlocked, ['home', 'candy']);
  migrated.worldState.prestigeCounts.candy = 25;
  migrated.worldState = normalizeWorldState(migrated.worldState, migrated.prestige, migrated.saveRank.rank);
  assert.deepEqual(migrated.worldState.unlocked, ['home', 'candy', 'cosmic']);
  assert.equal(getWorldUnlockProgress(migrated.worldState, WORLDS[1], migrated.saveRank.rank).current, 15);
  assert.equal(getWorldPrestige(migrated, 'candy'), 25);
  assert.equal(getWorldUnlockProgress(migrated.worldState, WORLDS[2], migrated.saveRank.rank).unlocked, true);
  assert.equal(migrated.worldState.activeWorldId, 'home');
  migrated.worldState.activeWorldId = 'cosmic';
  const afterPrestige = normalizeSaveData({ ...migrated, prestige: 4, points: 0 });
  assert.equal(afterPrestige.worldState.activeWorldId, 'cosmic');
  assert.deepEqual(afterPrestige.worldState.unlocked, ['home', 'candy', 'cosmic']);
});

test('world teleport rejects locked worlds and accepts permanently unlocked worlds', () => {
  const state = structuredClone(DEFAULT_SAVE);
  assert.equal(setActiveWorld(state, 'cosmic').reason, 'world-locked');
  state.worldState.unlocked.push('cosmic');
  state.worldState = normalizeWorldState(state.worldState, state.prestige);
  const result = setActiveWorld(state, 'cosmic');
  assert.equal(result.ok, true);
  assert.equal(result.world.name, 'Cosmic World');
  assert.equal(state.worldState.activeWorldId, 'cosmic');
});

test('Prestige only advances the active world counter and unlocks the next world at its own threshold', () => {
  const state = normalizeSaveData({
    ...structuredClone(DEFAULT_SAVE),
    saveRank: { rank: 20, exp: 0 },
    worldState: { unlocked: ['home'], activeWorldId: 'home', prestigeCounts: { home: 14, candy: 24, cosmic: 0 } }
  });
  state.points = getPrestigeRequirement(state);
  assert.equal(prestige(state), true);
  assert.equal(state.worldState.prestigeCounts.home, 15);
  assert.deepEqual(state.worldState.unlocked, ['home', 'candy']);
  assert.equal(state.worldState.prestigeCounts.candy, 24);
  assert.equal(setActiveWorld(state, 'candy').ok, true);
  state.points = getPrestigeRequirement(state);
  assert.equal(prestige(state), true);
  assert.equal(state.worldState.prestigeCounts.candy, 25);
  assert.deepEqual(state.worldState.unlocked, ['home', 'candy', 'cosmic']);
  assert.equal(state.worldState.prestigeCounts.home, 15);
});

test('world economies start independently and restore their own upgrades and generators', () => {
  const state = normalizeSaveData({
    ...structuredClone(DEFAULT_SAVE),
    saveRank: { rank: 99, exp: 0 },
    worldState: { unlocked: ['home'], activeWorldId: 'home', prestigeCounts: { home: 15, candy: 0, cosmic: 0 } },
    points: 1234,
    perClick: 8,
    upgradeCost: 640,
    upgradeLevel: 3,
    generatorCounts: [2, 1, 0, 0, 0, 0]
  });
  assert.equal(setActiveWorld(state, 'candy').ok, true);
  assert.equal(state.points, 0);
  assert.equal(state.perClick, 1);
  assert.equal(state.upgradeLevel, 0);
  assert.deepEqual(state.generatorCounts, Array(GENERATORS.length).fill(0));

  state.points = 555;
  state.perClick = 4;
  state.upgradeCost = 40;
  state.upgradeLevel = 2;
  state.generatorCounts[0] = 4;
  assert.equal(setActiveWorld(state, 'home').ok, true);
  assert.equal(state.points, 1234);
  assert.equal(state.perClick, 8);
  assert.equal(state.upgradeLevel, 3);
  assert.deepEqual(state.generatorCounts, [2, 1, ...Array(GENERATORS.length - 2).fill(0)]);

  assert.equal(setActiveWorld(state, 'candy').ok, true);
  assert.equal(state.points, 555);
  assert.equal(state.perClick, 4);
  assert.equal(state.upgradeLevel, 2);
  assert.deepEqual(state.generatorCounts, [4, ...Array(GENERATORS.length - 1).fill(0)]);
});

test('legacy shared balances migrate to Techy World and unlocked alternate worlds start at zero', () => {
  const state = normalizeSaveData({
    ...structuredClone(DEFAULT_SAVE),
    points: 987,
    perClick: 16,
    upgradeLevel: 4,
    generatorCounts: [3, 2, 1, 0, 0, 0],
    saveRank: { rank: 20, exp: 0 },
    worldState: { unlocked: ['home', 'candy'], activeWorldId: 'candy', prestigeCounts: { home: 10, candy: 0, cosmic: 0 } }
  });
  assert.equal(state.worldState.activeWorldId, 'candy');
  assert.equal(state.points, 0);
  assert.equal(state.perClick, 1);
  assert.deepEqual(state.generatorCounts, Array(GENERATORS.length).fill(0));
  assert.equal(setActiveWorld(state, 'home').ok, true);
  assert.equal(state.points, 987);
  assert.equal(state.perClick, 16);
  assert.equal(state.upgradeLevel, 4);
  assert.deepEqual(state.generatorCounts, [3, 2, 1, ...Array(GENERATORS.length - 3).fill(0)]);
});

test('each prestige adds a global 50 percent production bonus for every world', () => {
  assert.equal(getWorldProductionMultiplier({ prestige: 0 }), 1);
  assert.equal(getWorldProductionMultiplier({ prestige: 1 }), 1.5);
  assert.equal(getWorldProductionMultiplier({ prestige: 3 }), 2.5);
  assert.equal(WORLDS.length, 8);
});

test('prestige retains the selected world and applies its multiplier to production', () => {
  const state = structuredClone(DEFAULT_SAVE);
  state.saveRank.rank = 20;
  state.worldState = normalizeWorldState({ ...state.worldState, prestigeCounts: { home: 15, candy: 25, cosmic: 0 } }, state.prestige, state.saveRank.rank);
  setActiveWorld(state, 'cosmic');
  state.points = state.prestigeCost;
  state.generatorCounts[0] = 2;
  assert.equal(prestige(state), true);
  assert.equal(state.worldState.activeWorldId, 'cosmic');
  assert.equal(state.worldState.prestigeCounts.cosmic, 1);
  assert.deepEqual(state.worldState.unlocked, ['home', 'candy', 'cosmic']);
  state.generatorCounts[0] = 2;
  assert.equal(state.prestigeMultiplier, 1.5);
  assert.equal(recalculateRate(state), 3.3075);
});


test('world teams survive migration and switching independently', () => {
 const legacy=structuredClone(DEFAULT_SAVE);
 delete legacy.worldState.teams;
 legacy.team={slots:3,employees:['alex'],resting:[],levels:{alex:4}};
 const state=normalizeSaveData(legacy);
 state.worldState.unlocked=['home','candy'];
 assert.deepEqual(state.team.employees,['alex']);
 assert.equal(setActiveWorld(state,'candy').ok,true);
 assert.deepEqual(state.team.employees,[]);
 state.team.employees=['mira'];
 state.worldState.teams.candy=state.team;
 assert.equal(setActiveWorld(state,'home').ok,true);
 assert.deepEqual(state.team.employees,['alex']);
 assert.equal(setActiveWorld(state,'candy').ok,true);
 assert.deepEqual(state.team.employees,['mira']);
});

test('World Points packs scale from ten minutes of active-world production', () => {
  assert.deepEqual(getWorldPointsPackAmounts(0), { starter: '10000', value: '100000', mega: '1000000' });
  assert.deepEqual(getWorldPointsPackAmounts(25), { starter: '15000', value: '150000', mega: '1500000' });
});

test('World Points pack tiers retain 10x and 100x progression', () => {
  const packs = getWorldPointsPackAmounts(123.4);
  assert.equal(BigInt(packs.value), BigInt(packs.starter) * 10n);
  assert.equal(BigInt(packs.mega), BigInt(packs.starter) * 100n);
});

test('invalid production safely falls back to the starter floor', () => {
  assert.equal(getWorldPointsPackAmounts(Number.NaN).starter, '10000');
  assert.equal(getWorldPointsPackAmounts(-10).starter, '10000');
});


test('world switching preserves tap strength exactly above Number.MAX_SAFE_INTEGER', () => {
  const state = normalizeSaveData({
    ...structuredClone(DEFAULT_SAVE),
    worldState: { unlocked: ['home','candy'], activeWorldId: 'home', prestigeCounts: { home: 10, candy: 0, cosmic: 0 } },
    perClick: '900719925474099312345678901234567890'
  });
  assert.equal(setActiveWorld(state, 'candy').ok, true);
  assert.equal(setActiveWorld(state, 'home').ok, true);
  assert.equal(state.perClick, '900719925474099312345678901234567890');
});

test('Save Rank gates each world even when its Prestige requirement is already met', () => {
  const state = normalizeSaveData({
    ...structuredClone(DEFAULT_SAVE),
    saveRank: { rank: 9, exp: 0 },
    worldState: { unlocked: ['home'], activeWorldId: 'home', prestigeCounts: { home: 15, candy: 25, cosmic: 0 } }
  });
  assert.deepEqual(state.worldState.unlocked, ['home']);
  const candy = getWorldUnlockProgress(state.worldState, WORLDS[1], state.saveRank.rank);
  assert.equal(candy.prestigeUnlocked, true);
  assert.equal(candy.saveRankUnlocked, false);
  assert.equal(candy.requiredSaveRank, 10);
  assert.equal(candy.unlocked, false);
  assert.equal(setActiveWorld(state, 'candy').reason, 'world-locked');
  state.saveRank.rank = 10;
  state.worldState = normalizeWorldState(state.worldState, state.prestige, state.saveRank.rank);
  assert.deepEqual(state.worldState.unlocked, ['home', 'candy']);
  const cosmic = getWorldUnlockProgress(state.worldState, WORLDS[2], state.saveRank.rank);
  assert.equal(cosmic.prestigeUnlocked, true);
  assert.equal(cosmic.saveRankUnlocked, false);
  assert.equal(setActiveWorld(state, 'cosmic').reason, 'world-locked');
  state.saveRank.rank = 20;
  state.worldState = normalizeWorldState(state.worldState, state.prestige, state.saveRank.rank);
  assert.deepEqual(state.worldState.unlocked, ['home', 'candy', 'cosmic']);
});

test('Cosmic World requires both Techy and Candy Prestige independently', () => {
  const state = normalizeSaveData({
    ...structuredClone(DEFAULT_SAVE),
    saveRank: { rank: 20, exp: 0 },
    worldState: { unlocked: ['home'], activeWorldId: 'home', prestigeCounts: { home: 14, candy: 25, cosmic: 0 } }
  });
  const cosmic = getWorldUnlockProgress(state.worldState, WORLDS[2], state.saveRank.rank);
  assert.equal(cosmic.requirements.length, 2);
  assert.equal(cosmic.requirements[0].unlocked, false);
  assert.equal(cosmic.requirements[1].unlocked, true);
  assert.equal(cosmic.prestigeUnlocked, false);
  assert.deepEqual(state.worldState.unlocked, ['home']);
  state.worldState.prestigeCounts.home = 15;
  state.worldState = normalizeWorldState(state.worldState, state.prestige, state.saveRank.rank);
  assert.deepEqual(state.worldState.unlocked, ['home', 'candy', 'cosmic']);
});

test('world registry defines all eight worlds and data-driven sequential unlock requirements', () => {
  assert.deepEqual(WORLDS.map(world => world.id), ['home', 'candy', 'cosmic', 'ocean', 'nature', 'volcanic', 'ancient', 'sky']);
  assert.deepEqual(WORLDS.slice(3).map(world => [world.requiredInWorld, world.requiredPrestige]), [
    ['cosmic', 30], ['ocean', 40], ['nature', 50], ['volcanic', 60], ['ancient', 70]
  ]);
  assert.ok(WORLDS.every(world => Number.isFinite(world.mapPosition?.x) && Number.isFinite(world.mapPosition?.y)));
  assert.equal(new Set(WORLDS.map(world => world.currencyIcon)).size, WORLDS.length);
  const state = normalizeSaveData({
    ...structuredClone(DEFAULT_SAVE),
    saveRank: { rank: 120, exp: 0 },
    worldState: { unlocked: ['home'], activeWorldId: 'home', prestigeCounts: { home: 15, candy: 25, cosmic: 30, ocean: 40, nature: 50, volcanic: 60, ancient: 70 } }
  });
  assert.deepEqual(state.worldState.unlocked, WORLDS.map(world => world.id));
  for (const world of WORLDS.slice(1)) assert.equal(setActiveWorld(state, world.id).ok, true, world.name + ' should be enterable after its configured requirements are met');
});

test('each world exposes its own inline SVG resource wallet icon', () => {
  assert.deepEqual(WORLDS.map(world => world.currencyIcon), ['tech-points', 'candy-points', 'cosmic-points', 'aqua-points', 'nature-points', 'magma-points', 'relic-points', 'cloud-points']);
  assert.equal(new Set(WORLDS.map(world => world.currencyIcon)).size, WORLDS.length);
  assert.equal(new Set(WORLDS.map(world => icon(world.currencyIcon))).size, WORLDS.length);
  for (const world of WORLDS) {
    const svg = icon(world.currencyIcon, 20);
    assert.match(svg, /^<svg/);
    assert.match(svg, /viewBox="0 0 24 24"/);
  }
});
