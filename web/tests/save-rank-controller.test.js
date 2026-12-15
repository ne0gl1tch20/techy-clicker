import test from 'node:test';
import assert from 'node:assert/strict';
import { createSaveRankController } from '../src/ui/save-rank-controller.js';

function makeElement() {
  const classes = new Set();
  const listeners = {};
  const attributes = {};
  return {
    textContent: '', innerHTML: '', style: {}, disabled: false, offsetWidth: 1,
    attributes,
    classList: {
      add: value => classes.add(value),
      remove: value => classes.delete(value),
      contains: value => classes.has(value),
      toggle: (value, force) => force === undefined ? (classes.has(value) ? classes.delete(value) : classes.add(value)) : (force ? classes.add(value) : classes.delete(value))
    },
    addEventListener: (name, callback) => { listeners[name] = callback; },
    dispatch: async name => listeners[name]?.(),
    setAttribute: (name, value) => { attributes[name] = value; },
    querySelector: () => makeElement()
  };
}

function harness(state, persist = async () => {}) {
  const elements = new Map();
  const $ = selector => elements.get(selector) || null;
  const document = { body: { insertAdjacentHTML: () => {
    for (const selector of ['#progression-up-modal','#progression-up-continue','#rank-up-value','#rank-up-description','#rank-up-unlocks','#rank-up-queue','#progression-up-modal','#progression-up-continue','#progression-rank-section','#progression-slot-section','#progression-up-queue','#slot-level-up-value','#slot-level-up-description','#slot-level-up-perks','#slot-level-up-queue','#slot-level-up-kicker','#slot-level-up-title','#slot-level-up-close-label']) {
      if (!elements.has(selector)) elements.set(selector, makeElement());
    }
    elements.get('#progression-up-modal').classList.add('hidden');
  } } };
  for (const selector of ['#save-rank-level','#save-rank-progress-fill','#save-rank-exp','#save-rank-next','#save-rank-lifetime','#open-worlds','#save-rank-unlocks','#slot-level','#slot-level-progress-fill','#slot-level-exp','#slot-level-next','#slot-level-lifetime','#slot-level-perks']) {
    elements.set(selector, makeElement());
  }
  const controller = createSaveRankController({
    $, document, getState: () => state, getSettings: () => ({ reducedMotion: true }),
    format: value => String(value), translate: (value, args) => value.replace('{rank}', args?.rank ?? '').replace('{current}', args?.current ?? '').replace('{target}', args?.target ?? '').replace('{level}', args?.level ?? '').replace('{count}', args?.count ?? '').replace('{amount}', args?.amount ?? '').replace('{name}', args?.name ?? ''),
    persist
  });
  return { controller, elements };
}
const flush = () => new Promise(resolve => setTimeout(resolve, 0));

test('live Save Rank controller summarizes every queued rank and consumes the range on Continue', async () => {
  const state = { saveRank: { rank: 5, exp: 0, lifetimeExp: 500 }, pendingSaveRankReveals: [3, 4, 5] };
  const writes = [];
  const { controller, elements } = harness(state, async () => writes.push([...state.pendingSaveRankReveals]));
  controller.renderSaveRank();
  await flush();
  assert.equal(elements.get('#rank-up-value').textContent, 'SAVE RANK 2 → 5');
  assert.match(elements.get('#rank-up-description').textContent, /3 Save Ranks/);
  assert.match(elements.get('#rank-up-unlocks').innerHTML, /No new milestone unlocks/);
  assert.deepEqual(state.pendingSaveRankReveals, [3, 4, 5]);

  await elements.get('#progression-up-continue').dispatch('click');
  assert.deepEqual(state.pendingSaveRankReveals, []);
  assert.deepEqual(writes[0], []);
  assert.equal(elements.get('#progression-up-modal').classList.contains('hidden'), true);
});

test('multi-rank Save Rank summary lists every world milestone crossed', async () => {
  const state = { saveRank: { rank: 20, exp: 0, lifetimeExp: 5000 }, pendingSaveRankReveals: Array.from({ length: 14 }, (_, index) => index + 7) };
  const { controller, elements } = harness(state);
  controller.renderSaveRank();
  await flush();
  assert.equal(elements.get('#rank-up-value').textContent, 'SAVE RANK 6 → 20');
  assert.match(elements.get('#rank-up-unlocks').innerHTML, /SR 10 · Worlds \+ Candy World/);
  assert.match(elements.get('#rank-up-unlocks').innerHTML, /SR 20 · Cosmic World/);
  await elements.get('#progression-up-continue').dispatch('click');
  assert.deepEqual(state.pendingSaveRankReveals, []);
});

test('multi-rank summaries also work above all defined Save Rank milestones', async () => {
  const state = { saveRank: { rank: 27, exp: 0, lifetimeExp: 9000 }, pendingSaveRankReveals: [24, 25, 26, 27] };
  const { controller, elements } = harness(state);
  controller.renderSaveRank();
  await flush();

  assert.equal(elements.get('#rank-up-value').textContent, 'SAVE RANK 23 → 27');
  assert.match(elements.get('#rank-up-description').textContent, /4 Save Ranks/);
  assert.match(elements.get('#rank-up-unlocks').innerHTML, /No new milestone unlocks/);
  await elements.get('#progression-up-continue').dispatch('click');
  assert.deepEqual(state.pendingSaveRankReveals, []);
});

test('a restored controller resumes the pending reveal without consuming it during initialization', async () => {
  const state = { saveRank: { rank: 8, exp: 0, lifetimeExp: 900 }, pendingSaveRankReveals: [7, 8] };
  const first = harness(state);
  first.controller.renderSaveRank();
  await flush();
  assert.equal(first.elements.get('#rank-up-value').textContent, 'SAVE RANK 6 → 8');
  assert.deepEqual(state.pendingSaveRankReveals, [7, 8]);

  const restored = harness(state);
  restored.controller.renderSaveRank();
  await flush();
  assert.equal(restored.elements.get('#rank-up-value').textContent, 'SAVE RANK 6 → 8');
  assert.deepEqual(state.pendingSaveRankReveals, [7, 8]);
});

test('a failed Continue save keeps the same rank pending and allows retry', async () => {
  const state = { saveRank: { rank: 3, exp: 0, lifetimeExp: 200 }, pendingSaveRankReveals: [3] };
  let fail = true;
  const { controller, elements } = harness(state, async () => {
    if (fail) throw new Error('storage unavailable');
  });
  controller.renderSaveRank();
  await flush();
  await elements.get('#progression-up-continue').dispatch('click');
  assert.deepEqual(state.pendingSaveRankReveals, [3]);
  assert.equal(elements.get('#rank-up-description').textContent, 'Could not save this progression update. Please tap CONTINUE to retry.');
  fail = false;
  await elements.get('#progression-up-continue').dispatch('click');
  assert.deepEqual(state.pendingSaveRankReveals, []);
});


test('Save Rank and Save Slot gains appear together in one shared popup', async () => {
  const state = {
    saveRank: { rank: 12, exp: 0, lifetimeExp: 1200 },
    pendingSaveRankReveals: [10, 11, 12],
    slotProgression: { level: 9, exp: 0, lifetimeExp: 900, pendingReveals: [8, 9] }
  };
  const { controller, elements } = harness(state);
  controller.renderSaveRank();
  await flush();

  assert.equal(elements.get('#rank-up-value').textContent, 'SAVE RANK 9 → 12');
  assert.equal(elements.get('#slot-level-up-value').textContent, 'SAVE SLOT LEVEL 7 → 9');
  assert.equal(elements.get('#progression-rank-section').classList.contains('hidden'), false);
  assert.equal(elements.get('#progression-slot-section').classList.contains('hidden'), false);
  assert.equal(elements.get('#progression-up-modal').classList.contains('hidden'), false);

  await elements.get('#progression-up-continue').dispatch('click');
  assert.deepEqual(state.pendingSaveRankReveals, []);
  assert.deepEqual(state.slotProgression.pendingReveals, []);
  assert.equal(elements.get('#progression-up-modal').classList.contains('hidden'), true);
});

test('Save Slot reveal summarizes every level gained in one popup', async () => {
  const pending = Array.from({ length: 10 }, (_, index) => index + 6);
  const state = { saveRank: { rank: 1, exp: 0, lifetimeExp: 0 }, pendingSaveRankReveals: [], slotProgression: { level: 15, exp: 0, lifetimeExp: 1500, pendingReveals: pending } };
  const writes = [];
  const { controller, elements } = harness(state, async () => writes.push([...state.slotProgression.pendingReveals]));
  controller.renderSaveRank();
  await flush();
  assert.deepEqual(writes[0], pending);
  assert.equal(elements.get('#slot-level-up-value').textContent, 'Level 5 → Level 15');
  assert.match(elements.get('#slot-level-up-perks').innerHTML, /Level 8 · Precision Click/);
  assert.match(elements.get('#slot-level-up-perks').innerHTML, /Level 10 · Parallel Processing/);
  assert.doesNotMatch(elements.get('#slot-level-up-perks').innerHTML, /Level 2 ·/);
  assert.deepEqual(state.slotProgression.pendingReveals, pending);

  await elements.get('#progression-up-continue').dispatch('click');
  assert.deepEqual(state.slotProgression.pendingReveals, []);
  assert.deepEqual(writes[1], []);
  assert.equal(elements.get('#progression-up-modal').classList.contains('hidden'), true);
});

test('failed Save Slot reveal dismissal keeps the same level queued for retry', async () => {
  const state = { saveRank: { rank: 1, exp: 0, lifetimeExp: 0 }, pendingSaveRankReveals: [], slotProgression: { level: 2, exp: 0, lifetimeExp: 100, pendingReveals: [2] } };
  let fail = false;
  const { controller, elements } = harness(state, async () => {
    if (fail) throw new Error('storage unavailable');
  });
  controller.renderSaveRank();
  await flush();
  fail = true;
  await elements.get('#progression-up-continue').dispatch('click');
  assert.deepEqual(state.slotProgression.pendingReveals, [2]);
  assert.equal(elements.get('#slot-level-up-description').textContent, 'Could not save this progression update. Tap CONTINUE to retry.');
  fail = false;
  await elements.get('#progression-up-continue').dispatch('click');
  assert.deepEqual(state.slotProgression.pendingReveals, []);
});
