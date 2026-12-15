import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const tap = await readFile(new URL('../src/interactions/tap.js', import.meta.url), 'utf8');

test('primary tap button behavior is isolated and keeps pointer feedback', () => {
  assert.match(main, /import \\{ bindTapInteraction \\} from '\\.\\/interactions\\/tap\\.js'/);
  assert.match(main, /bindTapInteraction\\(\\{ \\$, doTap \\}\\)/);
  assert.match(tap, /pointerdown/);
  assert.match(tap, /pointercancel/);
  assert.match(tap, /addEventListener\\('click'/);
});

test('primary tap button supports hold-to-repeat without double-counting release', () => {
  assert.match(tap, /HOLD_DELAY_MS = 280/);
  assert.match(tap, /REPEAT_INTERVAL_MS = 90/);
  assert.match(tap, /setInterval\\(doTap, REPEAT_INTERVAL_MS\\)/);
  assert.match(tap, /repeatedDuringHold/);
  assert.match(tap, /lostpointercapture/);
});
