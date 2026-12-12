import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePendingSaveRankReveals, enqueueSaveRankReveals, consumeNextSaveRankReveal } from '../src/core/save-rank-reveals.js';

test('rank-up queue captures every crossed rank in order', () => {
  assert.deepEqual(enqueueSaveRankReveals([], 3, 6), [4, 5, 6]);
});

test('rank-up queue is unique, sorted and safe to restore after interruption', () => {
  const restored = normalizePendingSaveRankReveals([5, 4, 5, '6', 1, -2, 'bad', 2.5]);
  assert.deepEqual(restored, [2, 4, 5, 6]);
  assert.deepEqual(enqueueSaveRankReveals(restored, 6, 7), [2, 4, 5, 6, 7]);
});

test('only explicit continuation consumes the next queued reveal', () => {
  const result = consumeNextSaveRankReveal([4, 5, 6]);
  assert.equal(result.rank, 4);
  assert.deepEqual(result.remaining, [5, 6]);
});

test('lower or unchanged ranks never create new reveals', () => {
  assert.deepEqual(enqueueSaveRankReveals([4], 6, 5), [4]);
  assert.deepEqual(enqueueSaveRankReveals([4], 6, 6), [4]);
});
