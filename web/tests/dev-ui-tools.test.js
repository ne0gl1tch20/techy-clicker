import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const uiLab = await readFile(new URL('../src/core/ui-test-lab.js', import.meta.url), 'utf8');
const animationLab = await readFile(new URL('../src/core/animation-lab.js', import.meta.url), 'utf8');
const minigames = await readFile(new URL('../src/core/minigames.js', import.meta.url), 'utf8');

test('testui opens the unified animation and experience test lab', () => {
  assert.match(main, /name === 'testui'/);
  assert.match(main, /createAnimationLab\(/);
  assert.match(main, /createUiTestLab\(\)/);
  assert.doesNotMatch(main, /name === 'testanimation'/);
  assert.match(animationLab, /data-lab-launch="wish"/);
  assert.match(animationLab, /data-lab-launch="arcade"/);
  assert.match(animationLab, /data-lab-launch="setup"/);
});

test('first-launch UI preview opens as an isolated scrollable popup', () => {
  assert.match(uiLab, /ui-test-preview-backdrop/);
  assert.match(uiLab, /cloneNode\(true\)/);
  assert.match(uiLab, /event\.preventDefault\(\)/);
  assert.match(uiLab, /No profile was created and no save data was changed/);
  assert.doesNotMatch(uiLab, /updateLauncherProfile|createSaveSlot|setActiveSaveSlot/);
});

test('developer Files section exports saves and profile pictures through the Android document provider', () => {
  assert.match(main, /chooseDevFilesFolder/);
  assert.match(main, /exportDevFiles/);
  assert.match(main, /listSaveSlots\(\{ createDefault: false \}\)/);
  assert.match(main, /getLauncherProfilePicture\(\)/);
  assert.match(main, /SharedAudio\.writeUserFile/);
  const html = main.replace(/\\s+/g, ' ');
  assert.match(html, /name === 'testui'/);
});

test('minigame list does not render a redundant stage button when only stage one is unlocked', () => {
  assert.match(minigames, /unlocked>1\?/);
  assert.match(minigames, /mini-stage-list/);
});
