import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareStagedGameEngine } from '../src/core/engine-preparation-bridge.js';

class FakeTarget {
  constructor() { this.listeners = new Map(); }
  addEventListener(type, listener) {
    const list = this.listeners.get(type) || [];
    list.push(listener);
    this.listeners.set(type, list);
  }
  removeEventListener(type, listener) {
    this.listeners.set(type, (this.listeners.get(type) || []).filter(item => item !== listener));
  }
  dispatch(type, event = {}) {
    for (const listener of [...(this.listeners.get(type) || [])]) listener({ type, ...event });
  }
  listenerCount(type) { return (this.listeners.get(type) || []).length; }
}

function createHarness({ timeoutMs = 40000, previousReceiver } = {}) {
  const timers = new Map();
  let nextTimer = 1;
  const window = new FakeTarget();
  window.crypto = { getRandomValues(bytes) { bytes.fill(7); return bytes; } };
  window.setTimeout = callback => {
    const id = nextTimer++;
    timers.set(id, callback);
    return id;
  };
  window.clearTimeout = id => timers.delete(id);
  if (previousReceiver) window.__TC_ENGINE_PREPARATION_RECEIVE__ = previousReceiver;

  const frame = new FakeTarget();
  frame.style = {};
  frame.contentWindow = {
    __TC_STARTUP_GUARD__: {},
    document: {
      readyState: 'complete',
      scripts: [{ type: 'module', src: 'https://localhost/assets/index-test.js' }]
    }
  };
  frame.attributes = {};
  frame.setAttribute = (name, value) => { frame.attributes[name] = value; };
  frame.remove = () => { frame.removed = true; };
  const document = {
    createElement(tag) { assert.equal(tag, 'iframe'); return frame; },
    body: { append(node) { assert.equal(node, frame); frame.appended = true; } }
  };
  const Capacitor = { convertFileSrc(path) { return 'https://localhost/_capacitor_file_' + path; } };
  const progress = [];
  const promise = prepareStagedGameEngine({
    document, window, Capacitor, stagedPath: '/data/bundles/1.0.2695',
    timeoutMs, onProgress: (stage, detail) => progress.push({ stage, detail })
  });
  const token = new URL(frame.src).searchParams.get('tc-engine-token');
  const sendDirect = payload => window.__TC_ENGINE_PREPARATION_RECEIVE__?.(payload);
  const sendPostMessage = payload => window.dispatch('message', { data: payload });
  const fireTimeout = () => {
    const [id, callback] = [...timers.entries()][0] || [];
    assert.ok(callback, 'expected a pending timeout');
    timers.delete(id);
    callback();
  };
  return { window, frame, timers, progress, promise, token, sendDirect, sendPostMessage, fireTimeout };
}

test('same-origin parent callback completes preparation in an Android WebView-style iframe', async () => {
  const h = createHarness();
  assert.ok(h.frame.appended);
  h.frame.dispatch('load');
  const inspection = h.progress.find(item => item.stage === 'frame-inspect');
  assert.match(inspection.detail, /startupGuard=present/);
  assert.match(inspection.detail, /assets\/index-test\.js/);
  h.sendDirect({ type: 'tc-engine-preparation', token: h.token, stage: 'javascript-ready' });
  h.sendDirect({ type: 'tc-engine-preparation', token: h.token, stage: 'shaders-start' });
  h.sendDirect({ type: 'tc-engine-preparation', token: h.token, stage: 'shaders-ready', detail: 'Shaders compiled' });

  await assert.doesNotReject(h.promise);
  assert.deepEqual(h.progress.map(item => item.stage), ['iframe-start', 'frame-load', 'frame-inspect', 'javascript', 'shaders', 'shaders-ready']);
  assert.equal(h.frame.removed, true);
  assert.equal(h.window.__TC_ENGINE_PREPARATION_RECEIVE__, undefined);
  assert.equal(h.timers.size, 0);
});

test('postMessage fallback completes preparation when direct parent access is unavailable', async () => {
  const h = createHarness();
  h.frame.dispatch('load');
  h.sendPostMessage({ type: 'tc-engine-preparation', token: h.token, stage: 'shaders-skipped', detail: 'WebGL unavailable' });

  const result = await h.promise;
  assert.deepEqual(result, { shaders: 'unsupported', reason: 'WebGL unavailable' });
  assert.equal(h.frame.removed, true);
});

test('messages with a missing or incorrect handshake token cannot complete preparation', async () => {
  const h = createHarness();
  h.frame.dispatch('load');
  h.sendDirect({ type: 'tc-engine-preparation', stage: 'shaders-ready' });
  h.sendDirect({ type: 'tc-engine-preparation', token: 'wrong-token', stage: 'shaders-ready' });
  assert.ok(h.progress.some(item => item.stage === 'message-rejected'));
  assert.equal(h.timers.size, 1);
  h.sendDirect({ type: 'tc-engine-preparation', token: h.token, stage: 'shaders-ready' });
  await assert.doesNotReject(h.promise);
});

test('startup failure message rejects preparation and preserves the diagnostic detail', async () => {
  const h = createHarness();
  h.frame.dispatch('load');
  h.sendDirect({ type: 'tc-engine-preparation', token: h.token, stage: 'failed', detail: 'Startup guard · Loading game modules: module failed' });
  await assert.rejects(h.promise, /module failed/);
  assert.equal(h.frame.removed, true);
  assert.equal(h.timers.size, 0);
});

test('timeout reports the last observed stage and removes the staged iframe', async () => {
  const h = createHarness({ timeoutMs: 1200 });
  h.frame.dispatch('load');
  h.sendDirect({ type: 'tc-engine-preparation', token: h.token, stage: 'javascript-ready' });
  h.fireTimeout();
  await assert.rejects(h.promise, /Last stage: javascript/);
  assert.equal(h.frame.removed, true);
  assert.equal(h.window.__TC_ENGINE_PREPARATION_RECEIVE__, undefined);
});

test('cleanup restores a pre-existing parent receiver without overwriting it', async () => {
  const previousReceiver = () => {};
  const h = createHarness({ previousReceiver });
  h.frame.dispatch('load');
  h.sendDirect({ type: 'tc-engine-preparation', token: h.token, stage: 'shaders-ready' });
  await h.promise;
  assert.equal(h.window.__TC_ENGINE_PREPARATION_RECEIVE__, previousReceiver);
});

test('invalid staged paths fail before creating an iframe', async () => {
  const window = new FakeTarget();
  const document = { createElement() { assert.fail('iframe should not be created'); } };
  await assert.rejects(
    prepareStagedGameEngine({ document, window, Capacitor: {}, stagedPath: '/bundle' }),
    /cannot open the staged bundle/
  );
});
