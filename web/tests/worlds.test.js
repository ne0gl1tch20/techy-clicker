import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SAVE } from '../src/data/game-data.js';
import { getWorldProductionMultiplier, normalizeWorldState, setActiveWorld, WORLDS } from '../src/core/worlds.js';
import { normalizeSaveData } from '../src/database/save-normalization.js';
import { recalculateRate, prestige } from '../src/core/economy.js';

test('Save Rank unlocks worlds permanently and restores the saved active world', () => {
  const migrated = normalizeSaveData({ ...structuredClone(DEFAULT_SAVE), saveRank: { rank: 20, exp: 0 } });
  assert.deepEqual(migrated.worldState.unlocked, ['home', 'candy', 'cosmic']);
  assert.equal(migrated.worldState.activeWorldId, 'home');
  migrated.worldState.activeWorldId = 'cosmic';
  const afterPrestige = normalizeSaveData({ ...migrated, prestige: 4, points: 0 });
  assert.equal(afterPrestige.worldState.activeWorldId, 'cosmic');
  assert.deepEqual(afterPrestige.worldState.unlocked, ['home', 'candy', 'cosmic']);
});

test('world teleport rejects locked worlds and accepts permanently unlocked worlds', () => {
  const state = structuredClone(DEFAULT_SAVE);
  assert.equal(setActiveWorld(state, 'cosmic').reason, 'world-locked');
  state.saveRank.rank = 20;
  state.worldState = normalizeWorldState(state.worldState, state.saveRank.rank);
  const result = setActiveWorld(state, 'cosmic');
  assert.equal(result.ok, true);
  assert.equal(result.world.name, 'Cosmic World');
  assert.equal(state.worldState.activeWorldId, 'cosmic');
});

test('each prestige adds a global 50 percent production bonus for every world', () => {
  assert.equal(getWorldProductionMultiplier({ prestige: 0 }), 1);
  assert.equal(getWorldProductionMultiplier({ prestige: 1 }), 1.5);
  assert.equal(getWorldProductionMultiplier({ prestige: 3 }), 2.5);
  assert.equal(WORLDS.length, 3);
});

test('prestige retains the selected world and applies its multiplier to production', () => {
  const state = structuredClone(DEFAULT_SAVE);
  state.saveRank.rank = 20;
  state.worldState = normalizeWorldState(state.worldState, 20);
  setActiveWorld(state, 'cosmic');
  state.points = state.prestigeCost;
  state.generatorCounts[0] = 2;
  assert.equal(prestige(state), true);
  assert.equal(state.worldState.activeWorldId, 'cosmic');
  assert.deepEqual(state.worldState.unlocked, ['home', 'candy', 'cosmic']);
  state.generatorCounts[0] = 2;
  assert.equal(state.prestigeMultiplier, 1.5);
  assert.equal(recalculateRate(state), 3.3075);
});
