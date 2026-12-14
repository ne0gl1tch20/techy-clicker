import test from 'node:test';
import assert from 'node:assert/strict';
import { getMinigameMistakeCount } from '../src/core/minigames.js';

test('medal mistake counting includes legacy minigame errors', () => {
  assert.equal(getMinigameMistakeCount({ mistakes: 3 }), 3);
  assert.equal(getMinigameMistakeCount({ mistakes: 0, engine: { mistakes: 2 } }), 2);
  assert.equal(getMinigameMistakeCount({ mistakes: 4, engine: { mistakes: 2 } }), 4);
});

test('medal mistake counting safely handles missing and malformed counters', () => {
  assert.equal(getMinigameMistakeCount(null), 0);
  assert.equal(getMinigameMistakeCount({ mistakes: -5, engine: { mistakes: 'bad' } }), 0);
  assert.equal(getMinigameMistakeCount({ mistakes: 2.9 }), 2);
});
