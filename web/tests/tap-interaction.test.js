import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const tap = await readFile(new URL('../src/interactions/tap.js', import.meta.url), 'utf8');

test('primary tap button behavior is isolated and keeps pointer feedback', () => {
  assert.match(main, /import \{ bindTapInteraction \} from '\.\/interactions\/tap\.js'/);
  assert.match(main, /bindTapInteraction\(\{ \$, doTap \}\)/);
  assert.match(tap, /pointerdown/);
  assert.match(tap, /pointercancel/);
  assert.match(tap, /addEventListener\('click', doTap\)/);
});
