import test from 'node:test';
import assert from 'node:assert/strict';
import { createDeveloperTools } from '../src/core/developer-tools.js';

function makeTools(state, checkBundleUpdate) {
  const output = { textContent: '' };
  let renders = 0;
  let persists = 0;
  const tools = createDeveloperTools({
    $: selector => selector === '#dev-command-output' ? output : null,
    document: {},
    getState: () => state,
    setState: value => Object.assign(state, value),
    getSettings: () => ({}),
    format: value => String(value),
    awardSaveRankExp: () => ({ ok: false, awarded: 0, rankUps: [] }),
    saveRankThreshold: () => 100,
    render: () => { renders++; },
    persist: () => { persists++; },
    toast: () => {},
    addNotification: () => ({ ok: false }),
    renderNotificationCenter: () => {},
    renderAttentionIndicators: () => {},
    checkBundleUpdate,
    createAnimationLab: () => ({}),
    performWishes: () => ({ ok: false }),
    startWishReveal: () => {},
    createMinigameDevSuite: () => ({}),
    setMinigameDevLaunch: () => {},
    setPage: () => {},
    createUiTestLab: () => ({}),
    ARCADE_GAME_IDS: [],
    animateGemsToWallet: () => {},
    renderDailyPopup: () => {},
    GENERATORS: [],
    recalculateRate: () => {}
  });
  return { run: tools.runDevCommand, output, getCounts: () => ({ renders, persists }) };
}

test('cheat unlimited-gems grants an arbitrary-precision Gem balance without inflating lifetime earnings', () => {
  const state = { gems: 25, lifetimeGemsEarned: 80, points: 10, lifetimePoints: 20 };
  const tools = makeTools(state);
  tools.run('cheat unlimited-gems');
  assert.equal(state.gems, '1' + '0'.repeat(1000));
  assert.equal(state.lifetimeGemsEarned, 80);
  assert.equal(tools.output.textContent.includes('Unlimited Gems enabled'), true);
  assert.deepEqual(tools.getCounts(), { renders: 1, persists: 1 });
});

test('cheat all-world-points grants the balance to every world without changing unlocks or lifetime stats', () => {
  const state = {
    points: 42,
    lifetimePoints: 900,
    gems: 12,
    worldState: {
      unlocked: ['home'],
      activeWorldId: 'home',
      prestigeCounts: { home: 0, candy: 0, cosmic: 0 },
      economies: { home: { points: 42 }, candy: { points: 7 }, cosmic: { points: 3 } }
    }
  };
  const tools = makeTools(state);
  tools.run('cheat all-world-points');
  const unlimited = '1' + '0'.repeat(1000);
  assert.equal(state.points, unlimited);
  for (const id of ['home', 'candy', 'cosmic']) assert.equal(state.worldState.economies[id].points, unlimited);
  assert.deepEqual(state.worldState.unlocked, ['home']);
  assert.equal(state.lifetimePoints, 900);
  assert.equal(state.gems, 12);
  assert.equal(tools.output.textContent.includes('Techy World, Candy World and Cosmic World'), true);
  assert.deepEqual(tools.getCounts(), { renders: 1, persists: 1 });
});

test('unknown cheat codes are rejected without changing the save', () => {
  const state = { gems: 4, points: 5 };
  const tools = makeTools(state);
  tools.run('cheat everything');
  assert.equal(state.gems, 4);
  assert.equal(state.points, 5);
  assert.equal(tools.output.textContent, 'Usage: cheat <unlimited-gems|all-world-points>');
  assert.deepEqual(tools.getCounts(), { renders: 0, persists: 0 });
});


test('testui popup_resourceupdate delegates to the real resource updater', async () => {
  const state = { gems: 0, points: 0 };
  let calls = 0;
  let feedback = false;
  let progressMessage = '';
  const tools = makeTools(state, (showFeedback, onProgress) => {
    calls++;
    feedback = showFeedback;
    onProgress('Checking GitHub Releases…');
    progressMessage = 'Checking GitHub Releases…';
    return Promise.resolve(true);
  });
  tools.run('testui popup_resourceupdate');
  await Promise.resolve();
  assert.equal(calls, 1);
  assert.equal(feedback, true);
  assert.equal(progressMessage, 'Checking GitHub Releases…');
  assert.equal(tools.output.textContent, 'Checking GitHub Releases…');
});
