import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const seasonal = await readFile(new URL('../src/ui/seasonal-experience.js', import.meta.url), 'utf8');
const styles = await readFile(new URL('../src/styles/25-newyear-fireworks.css', import.meta.url), 'utf8');
const manifest = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');

test('New Year seasonal layer renders a denser, staggered fireworks display', () => {
  assert.ok(seasonal.includes("const particleCount = theme === 'winter' ? 38 : theme === 'newyear' ? 18"));
  assert.match(seasonal, /const burstCount = 10/);
  assert.match(seasonal, /seasonal-firework--' \+ \(i % 5\)/);
  assert.match(seasonal, /burst\.style\.animationDelay = \(\-\(i \* \.57\)\) \+ 's'/);
});

test('New Year fireworks use varied colors and expanded radial sparks', () => {
  for (const color of ['#b99aff', '#ffcf72', '#ff91c8', '#76e5d1', '#83caff']) {
    assert.ok(styles.includes(color), 'missing firework palette ' + color);
  }
  assert.match(styles, /firework-burst-newyear/);
  assert.match(styles, /-30px 0 0 -1px/);
  assert.match(styles, /30px 0 0 -1px/);
});

test('New Year effects remain reduced-motion and background aware', () => {
  assert.match(seasonal, /layer\.classList\.toggle\('hidden', theme === 'none' \|\| reducedMotion\)/);
  assert.match(styles, /prefers-reduced-motion:reduce/);
  assert.match(styles, /body\.app-backgrounded\[data-season=newyear\] \.seasonal-firework\{animation-play-state:paused\}/);
  assert.ok(manifest.includes('./styles/25-newyear-fireworks.css'));
});
