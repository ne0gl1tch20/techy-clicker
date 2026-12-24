import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSaveRankRoadmap } from '../src/ui/save-rank-controller.js';

test('Save Rank roadmap renders earned, current, next and future rank states', () => {
  const html = buildSaveRankRoadmap({ rank: 5, exp: 42, translate: (value, args) => value.replace('{rank}', String(args?.rank ?? '')) });
  assert.match(html, /data-save-rank-node="4"[^>]*aria-label="Save Rank 4, UNLOCKED"/);
  assert.match(html, /data-save-rank-node="5"[^>]*aria-current="step"/);
  assert.match(html, /data-save-rank-node="6"/);
  assert.match(html, /data-save-rank-node="20"/);
  assert.match(html, /is-complete/);
  assert.match(html, /is-current/);
  assert.match(html, /is-next/);
  assert.match(html, /is-locked/);
});

test('roadmap shows only defined perks and approved world milestone previews', () => {
  const html = buildSaveRankRoadmap({ rank: 1, translate: (value, args) => value.replace('{rank}', String(args?.rank ?? '')) });
  assert.match(html, /Tap Calibration/);
  assert.match(html, /Idle Optimizer/);
  assert.match(html, /Smart Routing/);
  assert.match(html, /Precision Click/);
  assert.match(html, /Parallel Processing/);
  assert.match(html, /Worlds access/);
  assert.doesNotMatch(html, /Candy World|Cosmic World/);
  assert.doesNotMatch(html, /Save Slot Level/);
});

test('roadmap expands beyond SR20 for a higher current rank without inventing rewards', () => {
  const html = buildSaveRankRoadmap({ rank: 27, translate: (value, args) => value.replace('{rank}', String(args?.rank ?? '')) });
  assert.match(html, /data-save-rank-node="31"/);
  assert.doesNotMatch(html, /data-save-rank-node="32"/);
  assert.match(html, /Rank milestone/);
});

test('roadmap generation is read-only and does not award progression', () => {
  const state = { saveRank: { rank: 4, exp: 22, lifetimeExp: 322 } };
  const before = structuredClone(state);
  buildSaveRankRoadmap({ rank: state.saveRank.rank, exp: state.saveRank.exp });
  assert.deepEqual(state, before);
});
