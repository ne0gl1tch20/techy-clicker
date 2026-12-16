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


test('all ten minigames have a dedicated Three.js visual theme', async () => {
  const fs = await import('node:fs/promises');
  const source = await fs.readFile(new URL('../src/javascripts/minigames/scene.js', import.meta.url), 'utf8');
  for (const id of ['gem-rush','number-sprint','reaction-strike','memory-grid','crystal-breaker','circuit-connect','factory-flow','signal-sequence','data-sort','core-keeper']) {
    assert.match(source, new RegExp("'" + id + "'\\s*:"));
  }
  assert.match(source, /WebGLRenderer/);
  assert.match(source, /forceContextLoss/);
});
