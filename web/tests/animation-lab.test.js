import test from 'node:test';
import assert from 'node:assert/strict';
import { ANIMATION_CATALOG, getAnimationPreview } from '../src/core/animation-lab.js';

test('animation catalogue covers the required preview domains', () => {
  assert.ok(ANIMATION_CATALOG.length >= 18);
  assert.equal(new Set(ANIMATION_CATALOG.map(item => item.id)).size, ANIMATION_CATALOG.length);
  for (const category of ['Progression','Rewards','Collection','Gameplay','Navigation','System','Minigames','Events','States']) {
    assert.ok(ANIMATION_CATALOG.some(item => item.category === category), 'missing category: ' + category);
  }
});

test('preview descriptors are deterministic and never represent gameplay rewards', () => {
  const first = getAnimationPreview('slot-level-up');
  const second = getAnimationPreview('slot-level-up');
  assert.deepEqual(first, second);
  assert.equal(first.testOnly, true);
  assert.equal(first.durationMs, 720);
});

test('reduced motion disables preview animation timing', () => {
  const preview = getAnimationPreview('wish-pull', { reducedMotion: true });
  assert.equal(preview.reducedMotion, true);
  assert.equal(preview.durationMs, 0);
});

test('unknown animation identifiers are rejected', () => {
  assert.equal(getAnimationPreview('not-a-real-animation'), null);
});
