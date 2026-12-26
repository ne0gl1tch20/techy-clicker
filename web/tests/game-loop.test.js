import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const loop = await readFile(new URL('../src/core/game-loop.js', import.meta.url), 'utf8');

test('incremental ticking and lifecycle persistence are isolated from the main controller', () => {
  assert.match(main, /import \{ startGameLoop \} from '\.\/core\/game-loop\.js'/);
  assert.match(main, /startGameLoop\(\{/);
  assert.doesNotMatch(main, /eventPlaytimeRemainder|lastEventRender|window\.addEventListener\('pageshow'/);
  assert.match(loop, /const runTick = \(\) => \{/);
  assert.match(loop, /const noteActivity = \(\) => \{ lastInteraction = performance\.now\(\); \}/);
  assert.doesNotMatch(loop, /const noteActivity = \(\) => \{[^}]*clearTimeout\(gameTimer\)/);
  assert.match(loop, /setTimeout\(runTick,now-lastInteraction<12000\?250:1000\)/);
  assert.match(loop, /tick\(state, delta, getSeasonalProductionMultiplier\(\)\)/);
  assert.match(loop, /recordEventPlaytime\(seconds\)/);
  assert.match(loop, /syncContextualNotifications\?\.\(\)/);
  assert.match(loop, /window\.addEventListener\('pagehide', persist\)/);
  assert.match(loop, /document\.addEventListener\('visibilitychange'/);
});


test('idle game loop reduces tick cadence and live DOM refreshes', async () => {
  const loop = await readFile(new URL('../src/core/game-loop.js', import.meta.url), 'utf8');
  assert.ok(loop.includes('now-lastInteraction<12000?250:1000'));
  assert.ok(loop.includes("getPerformanceProfile()?.tier==='economy'?900:getPerformanceProfile()?.tier==='balanced'?500:250"));
  assert.ok(loop.includes('now-lastLiveRender>=1000'));
});
