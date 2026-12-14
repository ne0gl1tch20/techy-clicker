import test from 'node:test';
import assert from 'node:assert/strict';
import { createUIAnimations } from '../src/ui/animations.js';

test('Tech Point counter retargets smoothly upward and downward without stale frames', () => {
  const original = {
    requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame,
    performance: Object.getOwnPropertyDescriptor(globalThis, 'performance')
  };
  let now = 0;
  let nextFrameId = 1;
  const frames = new Map();
  globalThis.requestAnimationFrame = callback => {
    const id = nextFrameId++;
    frames.set(id, callback);
    return id;
  };
  globalThis.cancelAnimationFrame = id => frames.delete(id);
  Object.defineProperty(globalThis, 'performance', {
    configurable: true,
    value: { now: () => now }
  });

  try {
    const points = { textContent: '' };
    let reducedMotion = false;
    const animations = createUIAnimations({
      $: selector => selector === '#points' ? points : null,
      format: value => String(Math.round(value)),
      getSettings: () => ({ reducedMotion })
    });
    const frame = milliseconds => {
      now += milliseconds;
      const pending = [...frames.values()];
      frames.clear();
      for (const callback of pending) callback(now);
    };

    // Loading a save establishes the baseline without animating from zero.
    animations.animateTPCount(100);
    assert.equal(points.textContent, '100');

    // Gains count upward from the displayed value.
    animations.animateTPCount(200);
    frame(160);
    const midway = Number(points.textContent);
    assert.ok(midway > 100 && midway < 200, `expected an intermediate value, got ${midway}`);

    // Spending during an active gain retargets from the current displayed value.
    animations.animateTPCount(50);
    frame(1000);
    assert.equal(points.textContent, '50');
    assert.equal(animations.isTPCounterAnimating(), false);
    assert.equal(frames.size, 0);

    // Multiple rapid updates keep only the latest target.
    animations.animateTPCount(250);
    frame(100);
    animations.animateTPCount(300);
    animations.animateTPCount(75);
    frame(1000);
    assert.equal(points.textContent, '75');
    assert.equal(animations.isTPCounterAnimating(), false);

    // Reduced motion settles immediately in either direction.
    reducedMotion = true;
    animations.animateTPCount(125);
    assert.equal(points.textContent, '125');
    assert.equal(animations.isTPCounterAnimating(), false);
    assert.equal(frames.size, 0);
  } finally {
    if (original.requestAnimationFrame === undefined) delete globalThis.requestAnimationFrame;
    else globalThis.requestAnimationFrame = original.requestAnimationFrame;
    if (original.cancelAnimationFrame === undefined) delete globalThis.cancelAnimationFrame;
    else globalThis.cancelAnimationFrame = original.cancelAnimationFrame;
    if (original.performance) Object.defineProperty(globalThis, 'performance', original.performance);
    else delete globalThis.performance;
  }
});
