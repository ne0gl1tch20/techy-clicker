import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createSaveRankController } from '../src/ui/save-rank-controller.js';

function makeElement() {
  const classes = new Set();
  const listeners = {};
  const attributes = {};
  return {
    textContent: '', innerHTML: '', style: {}, dataset: {}, disabled: false, offsetWidth: 1,
    get childElementCount() { return this.innerHTML ? 1 : 0; },
    attributes,
    classList: {
      add: value => classes.add(value),
      remove: value => classes.delete(value),
      contains: value => classes.has(value),
      toggle: (value, force) => force === undefined ? (classes.has(value) ? classes.delete(value) : classes.add(value)) : (force ? classes.add(value) : classes.delete(value))
    },
    addEventListener: (name, callback) => { listeners[name] = callback; },
    dispatch: async name => listeners[name]?.(),
    getAttribute: name => Object.prototype.hasOwnProperty.call(attributes, name) ? attributes[name] : null,
    setAttribute: (name, value) => { attributes[name] = value; },
    querySelector: () => makeElement()
  };
}

function harness(state, persist = async () => {}) {
  const elements = new Map();
  let modalMarkup = '';
  const $ = selector => elements.get(selector) || null;
  const document = { body: { insertAdjacentHTML: markup => {
    modalMarkup = markup;
    for (const selector of ['#save-rank-up-modal','#rank-up-continue','#rank-up-counter','#rank-up-unlocks','#rank-up-queue']) {
      if (!elements.has(selector)) elements.set(selector, makeElement());
    }
    elements.get('#save-rank-up-modal').classList.add('hidden');
  } } };
  for (const selector of ['#save-rank-level','#save-rank-progress-fill','#save-rank-exp','#save-rank-next','#save-rank-lifetime','#open-worlds','#save-rank-unlocks']) {
    elements.set(selector, makeElement());
  }
  const controller = createSaveRankController({
    $, document, getState: () => state, getSettings: () => ({ reducedMotion: true }),
    format: value => String(value), translate: (value, args) => value.replace('{rank}', args?.rank ?? '').replace('{current}', args?.current ?? '').replace('{target}', args?.target ?? '').replace('{level}', args?.level ?? '').replace('{count}', args?.count ?? '').replace('{amount}', args?.amount ?? '').replace('{name}', args?.name ?? ''),
    persist
  });
  return { controller, elements, get modalMarkup() { return modalMarkup; } };
}
const flush = () => new Promise(resolve => setTimeout(resolve, 0));

test('live Save Rank controller summarizes every queued rank and consumes the range on Continue', async () => {
  const state = { saveRank: { rank: 5, exp: 0, lifetimeExp: 500 }, pendingSaveRankReveals: [3, 4, 5] };
  const writes = [];
  const { controller, elements, modalMarkup } = harness(state, async () => writes.push([...state.pendingSaveRankReveals]));
  controller.renderSaveRank();
  await flush();
  assert.equal(elements.get('#rank-up-counter').textContent, 'SR 5');
  assert.doesNotMatch(modalMarkup, /rank-up-value|rank-up-description/);
  assert.match(elements.get('#rank-up-unlocks').innerHTML, /Idle Optimizer/);
  assert.deepEqual(state.pendingSaveRankReveals, [3, 4, 5]);

  await elements.get('#rank-up-continue').dispatch('click');
  assert.deepEqual(state.pendingSaveRankReveals, []);
  assert.deepEqual(writes[0], []);
  assert.equal(elements.get('#save-rank-up-modal').classList.contains('hidden'), true);
});

test('Save Rank summaries do not claim to unlock worlds', async () => {
  const state = { saveRank: { rank: 20, exp: 0, lifetimeExp: 5000 }, pendingSaveRankReveals: Array.from({ length: 14 }, (_, index) => index + 7) };
  const { controller, elements } = harness(state);
  controller.renderSaveRank();
  await flush();
  assert.equal(elements.get('#rank-up-counter').textContent, 'SR 20');
  assert.doesNotMatch(elements.get('#rank-up-unlocks').innerHTML, /Worlds|Candy World|Cosmic World/);
  await elements.get('#rank-up-continue').dispatch('click');
  assert.deepEqual(state.pendingSaveRankReveals, []);
});

test('multi-rank summaries also work above all defined Save Rank milestones', async () => {
  const state = { saveRank: { rank: 27, exp: 0, lifetimeExp: 9000 }, pendingSaveRankReveals: [24, 25, 26, 27] };
  const { controller, elements } = harness(state);
  controller.renderSaveRank();
  await flush();

  assert.equal(elements.get('#rank-up-counter').textContent, 'SR 27');
  assert.match(elements.get('#rank-up-unlocks').innerHTML, /No new rank rewards/);
  await elements.get('#rank-up-continue').dispatch('click');
  assert.deepEqual(state.pendingSaveRankReveals, []);
});

test('a restored controller resumes the pending reveal without consuming it during initialization', async () => {
  const state = { saveRank: { rank: 8, exp: 0, lifetimeExp: 900 }, pendingSaveRankReveals: [7, 8] };
  const first = harness(state);
  first.controller.renderSaveRank();
  await flush();
  assert.equal(first.elements.get('#rank-up-counter').textContent, 'SR 8');
  assert.deepEqual(state.pendingSaveRankReveals, [7, 8]);

  const restored = harness(state);
  restored.controller.renderSaveRank();
  await flush();
  assert.equal(restored.elements.get('#rank-up-counter').textContent, 'SR 8');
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
  await elements.get('#rank-up-continue').dispatch('click');
  assert.deepEqual(state.pendingSaveRankReveals, [3]);
  assert.equal(elements.get('#rank-up-queue').textContent, 'SAVE FAILED · TAP CONTINUE TO RETRY');
  fail = false;
  await elements.get('#rank-up-continue').dispatch('click');
  assert.deepEqual(state.pendingSaveRankReveals, []);
});




test('Worlds destination remains available below SR 10', () => {
  const state = { saveRank: { rank: 1, exp: 0, lifetimeExp: 0 }, pendingSaveRankReveals: [], worldState: { unlocked: ['home'] } };
  const { controller, elements } = harness(state);
  elements.get('#open-worlds').classList.add('hidden');
  controller.renderSaveRank();
  assert.equal(elements.get('#open-worlds').classList.contains('hidden'), false);
  assert.match(elements.get('#save-rank-unlocks').innerHTML, /data-save-rank-node="10"/);
  assert.match(elements.get('#save-rank-unlocks').innerHTML, /Worlds access/);
  assert.doesNotMatch(elements.get('#save-rank-unlocks').innerHTML, /Candy World|Cosmic World/);
});


test('live HUD refreshes do not replace an unchanged Save Rank roadmap', () => {
  const state = { saveRank: { rank: 1, exp: 0, lifetimeExp: 0 }, pendingSaveRankReveals: [], worldState: { unlocked: ['home'] } };
  const { controller, elements } = harness(state);
  const roadmap = elements.get('#save-rank-unlocks');
  let html = '';
  let writes = 0;
  Object.defineProperty(roadmap, 'innerHTML', {
    configurable: true,
    get: () => html,
    set: value => { html = value; writes += 1; }
  });

  controller.renderSaveRank();
  const initialMarkup = html;
  controller.renderSaveRank();
  assert.equal(writes, 1, 'unchanged live refresh must preserve existing roadmap nodes');
  assert.equal(html, initialMarkup);

  state.saveRank.rank = 2;
  controller.renderSaveRank();
  assert.equal(writes, 2, 'a real rank change must refresh roadmap status');
  assert.match(html, /SR 2/);
});


test('Save Rank 5 milestone visibly previews the Wish and Teams navigation unlock', async () => {
  const state = { saveRank: { rank: 4, exp: 0, lifetimeExp: 400 }, pendingSaveRankReveals: [] };
  const { controller, elements } = harness(state);
  controller.renderSaveRank();
  assert.match(elements.get('#save-rank-unlocks').innerHTML, /Wish, Teams, Events &amp; Worlds Access|Wish, Teams, Events & Worlds Access/);
  assert.match(elements.get('#save-rank-unlocks').innerHTML, /is-feature/);
});

test('SR 5 reward sequence includes all four feature destinations and the animated counter', async () => {
  const state = { saveRank: { rank: 5, exp: 0, lifetimeExp: 500 }, pendingSaveRankReveals: [5] };
  const { controller, elements } = harness(state);
  controller.renderSaveRank();
  await flush();
  assert.equal(elements.get('#rank-up-counter').textContent, 'SR 5');
  const rewards = elements.get('#rank-up-unlocks').innerHTML;
  for (const feature of ['Wish', 'Teams', 'Events', 'Worlds']) assert.ok(rewards.includes(feature));
  assert.match(rewards, /data-unlock-rank="5"/);
  assert.match(rewards, /rank-reward-locked/);
});

test('Save Rank 20 shows no milestone reward', () => {
  const state = { saveRank: { rank: 19, exp: 0, lifetimeExp: 1900 }, pendingSaveRankReveals: [] };
  const { controller, elements } = harness(state);
  controller.renderSaveRank();
  const roadmap = elements.get('#save-rank-unlocks').innerHTML;
  const rank20Start = roadmap.indexOf('data-save-rank-node="20"');
  const rank20End = roadmap.indexOf('</button>', rank20Start);
  const rank20 = rank20Start >= 0 && rank20End >= 0 ? roadmap.slice(roadmap.lastIndexOf('<button', rank20Start), rank20End + 9) : '';
  assert.ok(rank20, 'SR20 roadmap node should exist');
  assert.doesNotMatch(rank20, /Rank milestone|Worlds access|Candy World|Cosmic World/);
});


test('Save Rank reward list scrolls inside a viewport-bounded card with Continue outside the scroll area', async () => {
  const styles = await readFile(new URL('../src/styles/06-content-progression.css', import.meta.url), 'utf8');
  assert.ok(styles.includes('max-height:calc(100dvh - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px) - 24px)'));
  assert.ok(styles.includes('overflow-y:auto'));
  assert.ok(styles.includes('max-height:min(44dvh,360px)'));
  assert.ok(styles.includes('grid-template-rows:auto auto auto auto minmax(0,1fr) auto auto'));
  assert.ok(styles.includes('.rank-up-card #rank-up-continue{width:100%;min-height:44px}'));
  assert.ok(styles.includes('@media(max-height:560px)'));
});
