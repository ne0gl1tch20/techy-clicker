import test from 'node:test';
import assert from 'node:assert/strict';
import { createUIAnimations, fitCounterText } from '../src/ui/animations.js';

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

    // Prestige resets the balance instantly, cancelling any active tween.
    animations.animateTPCount(0);
    assert.equal(points.textContent, '0');
    assert.equal(animations.isTPCounterAnimating(), false);
    assert.equal(frames.size, 0);

    // Spending during a normal purchase still animates downward.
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


test('Gem rewards fly from the claim control into the top-right wallet', () => {
  const originalDocument = globalThis.document;
  const originalWindow = globalThis.window;
  const spawned = [];
  const wallet = {
    classList: { remove() {}, add() {} },
    getBoundingClientRect: () => ({ left: 300, top: 12, width: 54, height: 28 }),
    querySelector: () => ({ addEventListener() {} }),
    offsetWidth: 54
  };
  globalThis.document = {
    addEventListener() {},
    createElement() {
      return {
        style: {},
        animate() {
          return { finished: Promise.resolve() };
        },
        remove() {}
      };
    },
    body: { appendChild(node) { spawned.push(node); } }
  };
  globalThis.window = { matchMedia: () => ({ matches: false }) };

  try {
    const animations = createUIAnimations({
      $: selector => selector === '#gem-wallet' ? wallet : null,
      format: String,
      getSettings: () => ({ reducedMotion: false })
    });
    const claimButtonRect = { left: 18, top: 420, width: 112, height: 42 };
    animations.animateGemsToWallet(100, claimButtonRect);

    assert.equal(spawned.length, 5);
    assert.equal(spawned[0].className, 'gem-flight');
    assert.equal(spawned[0].style.left, '74px');
    assert.equal(spawned[0].style.top, '441px');
  } finally {
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  }
});

test('Gem reward collection respects the in-game reduced-motion setting', () => {
  const originalDocument = globalThis.document;
  const originalWindow = globalThis.window;
  const spawned = [];
  const wallet = {
    classList: { remove() {}, add() {} },
    getBoundingClientRect: () => ({ left: 300, top: 12, width: 54, height: 28 }),
    querySelector: () => ({ addEventListener() {} }),
    offsetWidth: 54
  };
  globalThis.document = {
    addEventListener() {},
    createElement() { return { style: {}, animate() {} }; },
    body: { appendChild(node) { spawned.push(node); } }
  };
  globalThis.window = { matchMedia: () => ({ matches: false }) };

  try {
    const animations = createUIAnimations({
      $: selector => selector === '#gem-wallet' ? wallet : null,
      format: String,
      getSettings: () => ({ reducedMotion: true })
    });
    animations.animateGemsToWallet(100, { left: 10, top: 10, width: 20, height: 20 });
    assert.equal(spawned.length, 0);
  } finally {
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  }
});


test('counter text fitting observes its container without resizing the observed element', () => {
  const originalObserver = globalThis.ResizeObserver;
  const originalFrame = globalThis.requestAnimationFrame;
  const observed = [];
  let resizeCallback;
  let queuedFrame;
  class MockResizeObserver {
    constructor(callback) { resizeCallback = callback; }
    observe(target) { observed.push(target); }
  }
  globalThis.ResizeObserver = MockResizeObserver;
  globalThis.requestAnimationFrame = callback => { queuedFrame = callback; return 1; };

  try {
    const container = {};
    const node = {
      isConnected: true,
      dataset: {},
      style: { fontSize: '' },
      parentElement: container,
      clientWidth: 50,
      get scrollWidth() {
        const size = Number.parseFloat(this.style.fontSize) || 20;
        return 100 * size / 20;
      },
      ownerDocument: {
        defaultView: {
          getComputedStyle: () => ({ fontSize: '20px' })
        }
      }
    };

    fitCounterText(node);
    assert.equal(node.style.fontSize, '14.399999999999999px');
    assert.deepEqual(observed, [container]);

    resizeCallback();
    assert.equal(typeof queuedFrame, 'function');
    queuedFrame();
    assert.equal(node.style.fontSize, '14.399999999999999px');
    assert.deepEqual(observed, [container]);
  } finally {
    if (originalObserver === undefined) delete globalThis.ResizeObserver;
    else globalThis.ResizeObserver = originalObserver;
    if (originalFrame === undefined) delete globalThis.requestAnimationFrame;
    else globalThis.requestAnimationFrame = originalFrame;
  }
});
