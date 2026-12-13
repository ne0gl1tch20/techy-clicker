import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const uiLab = await readFile(new URL('../src/core/ui-test-lab.js', import.meta.url), 'utf8');
const animationLab = await readFile(new URL('../src/core/animation-lab.js', import.meta.url), 'utf8');
const minigames = await readFile(new URL('../src/core/minigames.js', import.meta.url), 'utf8');

test('testui opens a safe first-launch UI catalogue preview', () => {
  assert.match(main, /name === 'testui'/);
  assert.match(main, /createUiTestLab\(\)/);
  assert.match(main, /testui · testanimation/);
  assert.match(uiLab, /cloneNode\(true\)/);
  assert.match(uiLab, /event\.preventDefault\(\)/);
  assert.match(uiLab, /No profile was created and no save data was changed/);
  assert.doesNotMatch(uiLab, /updateLauncherProfile|createSaveSlot|setActiveSaveSlot/);
});

test('testanimation launches wish and arcade previews without changing the live save', () => {
  assert.match(animationLab, /data-lab-launch="wish"/);
  assert.match(animationLab, /data-lab-launch="arcade"/);
  assert.match(animationLab, /data-lab-launch="setup"/);
  assert.match(main, /const testState = structuredClone\(state\)/);
  assert.match(main, /performWishes\(testState, 10/);
  assert.match(main, /startWishReveal\(result\.results, 10\)/);
  assert.match(main, /createMinigameDevSuite/);
});

test('minigame list does not render a redundant stage button when only stage one is unlocked', () => {
  assert.match(minigames, /unlocked>1\?/);
  assert.match(minigames, /mini-stage-list/);
});
