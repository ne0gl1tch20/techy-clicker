import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const tutorial = await readFile(new URL('../src/ui/nimmy-tutorial.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const launcher = await readFile(new URL('../src/core/launcher.js', import.meta.url), 'utf8');
const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');

test('Nimmy starts enabled by default after first setup and never restarts on updates', () => {
  assert.match(launcher, /nimmy-tutorial-enabled/);
  assert.match(launcher, /setupComplete: true/);
  assert.match(main, /firstLaunchConfirmed && getNimmyTutorialPreference\(\)/);
  assert.doesNotMatch(tutorial, /appVersion|resourceVersion|BUILD_INFO/);
});

test('Nimmy tutorial has real target highlighting, pointer, dialogue and hands-on tap gate', () => {
  assert.match(tutorial, /nimmy-tutorial-target/);
  assert.match(tutorial, /nimmy-tutorial-arrow/);
  assert.match(tutorial, /nimmy-tutorial-dialog/);
  assert.match(tutorial, /waitingForTap = step.action === 'tap'/);
  assert.match(tutorial, /closest\?\.\('#tap-button'\)/);
});

test('Nimmy can be replayed from More and Settings without resetting setup state', () => {
  assert.match(html, /id="tutorials-start-nimmy"/);
  assert.match(html, /id="nimmy-tutorial-replay"/);
  assert.match(html, /id="nimmy-tutorial-enabled"/);
  assert.match(tutorial, /const replay = \(\) => start\(\)/);
  assert.match(tutorial, /PROGRESS_KEY/);
  assert.match(tutorial, /page: 'tutorials', target: '#encyclopedia-search'/);
  assert.match(tutorial, /OPEN ENCYCLOPEDIA/);
});

test('Nimmy is enabled by default for first launch unless the player explicitly disables it', () => {
  assert.ok(tutorial.includes("saved === null ? true : saved === 'true'"));
  assert.match(html, /id="launcher-nimmy-tutorial" type="checkbox" checked/);
});


test('Nimmy dialog stays horizontally centered when the shared entrance animation changes transform', async () => {
  const styles = await readFile(new URL('../src/styles/15-nimmy-tutorial.css', import.meta.url), 'utf8');
  assert.match(styles, /\.nimmy-tutorial-dialog\s*\{[^}]*left:\s*max\(12px,\s*env\(safe-area-inset-left,\s*0px\)\)/s);
  assert.match(styles, /\.nimmy-tutorial-dialog\s*\{[^}]*right:\s*max\(12px,\s*env\(safe-area-inset-right,\s*0px\)\)/s);
  assert.match(styles, /\.nimmy-tutorial-dialog\s*\{[^}]*margin-inline:\s*auto/s);
  assert.match(styles, /\.nimmy-tutorial-dialog\s*\{[^}]*width:\s*min\(470px,/s);
});


test('initial Nimmy walkthrough skips Teams until its Save Rank unlock', () => {
  assert.doesNotMatch(tutorial, /page: 'team'|#team-roster|Build your team/);
  assert.equal((tutorial.match(/\{ page:/g) || []).length, 4, 'the walkthrough contains four available steps');
  assert.match(tutorial, /total: steps\.length/);
});
