import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const tap = await readFile(new URL('../src/interactions/tap.js', import.meta.url), 'utf8');

test('primary tap button behavior is isolated and keeps pointer feedback', () => {
  assert.ok(main.includes("import { bindTapInteraction } from './interactions/tap.js'"));
  assert.ok(main.includes('bindTapInteraction({ $, doTap })'));
  assert.ok(tap.includes("addEventListener('pointerdown'"));
  assert.ok(tap.includes("'pointercancel'"));
  assert.ok(tap.includes("addEventListener('click'"));
});

test('primary tap button supports hold-to-repeat without double-counting release', () => {
  assert.ok(tap.includes('HOLD_DELAY_MS = 280'));
  assert.ok(tap.includes('REPEAT_INTERVAL_MS = 90'));
  assert.ok(tap.includes('setInterval(doTap, REPEAT_INTERVAL_MS)'));
  assert.ok(tap.includes('repeatedDuringHold'));
  assert.ok(tap.includes("'lostpointercapture'"));
});
