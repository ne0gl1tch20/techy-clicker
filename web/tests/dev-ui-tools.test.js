import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const indexHtml = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const developerTools = await readFile(new URL('../src/core/developer-tools.js', import.meta.url), 'utf8');
const gameplay = await readFile(new URL('../src/interactions/gameplay.js', import.meta.url), 'utf8');
const developerConsole = await readFile(new URL('../src/core/developer-console.js', import.meta.url), 'utf8');
const developerCss = await readFile(new URL('../src/styles/10-developer-tools.css', import.meta.url), 'utf8');
const uiLab = await readFile(new URL('../src/core/ui-test-lab.js', import.meta.url), 'utf8');
const fileExplorer = await readFile(new URL('../src/core/dev-file-explorer.js', import.meta.url), 'utf8');
const animationLab = await readFile(new URL('../src/core/animation-lab.js', import.meta.url), 'utf8');
const minigames = await readFile(new URL('../src/core/minigames.js', import.meta.url), 'utf8');
const wishCinematicSource = await readFile(new URL('../src/ui/wish-cinematic.js', import.meta.url), 'utf8');

test('testui exposes direct UI previews and animation aliases', () => {
  assert.match(developerTools, /name === 'testui'/);
  assert.match(developerTools, /popup_confirm/);
  assert.match(developerTools, /popup_initial/);
  assert.match(developerTools, /popup_typedialog/);
  assert.match(developerTools, /popup_messages/);
  assert.match(developerTools, /ANIMATION_CATALOG\.map/);
  assert.match(developerTools, /createAnimationPreview/);
  assert.match(developerTools, /skipCost:true,skipRankAward:true/);
  assert.match(main, /startWishReveal = \(results, count, options\)/);
  assert.match(wishCinematicSource, /options\.worldId \|\| getWorldId/);
  assert.doesNotMatch(developerTools, /createAnimationLab\(/);
});

test('first-launch UI preview opens as an isolated scrollable popup', () => {
  assert.match(uiLab, /ui-test-preview-backdrop/);
  assert.match(uiLab, /cloneNode\(true\)/);
  assert.match(uiLab, /event\.preventDefault\(\)/);
  assert.match(uiLab, /No profile was created and no save data was changed/);
  assert.doesNotMatch(uiLab, /updateLauncherProfile|createSaveSlot|setActiveSaveSlot/);
});

test('narrative event handlers receive all injected event services', () => {
  assert.match(main, /claimBetaReward, advanceNarrativeEvent, claimNarrativeEventReward, buyNarrativeEventItem, addNotification, renderEventsPage/);
  assert.match(gameplay, /claimBetaReward, advanceNarrativeEvent, claimNarrativeEventReward, buyNarrativeEventItem, addNotification, renderEventsPage/);
  assert.match(gameplay, /advanceNarrativeEvent\?\./);
  assert.match(gameplay, /claimNarrativeEventReward\?\./);
  assert.match(gameplay, /buyNarrativeEventItem\?\./);
});

test('runtime JavaScript failures show a dev-only toast and the explorer covers the viewport', () => {
  assert.match(developerConsole, /notifyRuntimeError/);
  assert.match(developerConsole, /It threw an error\. Check Dev menu/);
  assert.match(developerConsole, /isDebug\(\)/);
  assert.match(main, /isDebug: \(\) => isDebugBuild\(\) \|\| isLauncherDebugEnabled\(\)/);
  assert.match(fileExplorer, /dev-file-explorer-backdrop/);
  assert.match(developerCss, /dev-file-explorer-backdrop\{position:fixed;inset:0;left:0;right:0;width:100vw/);
  assert.match(developerCss, /\.dev-file-explorer\{width:100vw;max-width:100vw;height:100dvh/);
  assert.match(developerConsole, /window\.addEventListener\('unhandledrejection'/);
});

test('developer Files opens the custom in-app explorer and HTML editor', () => {
  assert.match(developerConsole, /createDevFileSystem/);
  assert.match(developerConsole, /createDevFileExplorer/);
  assert.match(main, /openDevFileExplorer/);
  assert.match(fileExplorer, /Preferences/);
  assert.match(fileExplorer, /Profiles/);
  assert.match(fileExplorer, /Saves/);
  assert.match(fileExplorer, /Backups/);
  assert.match(fileExplorer, /dev-file-textarea/);
  assert.match(fileExplorer, /Save-slot edits create a backup first/);
});

test('minigame list does not render a redundant stage button when only stage one is unlocked', () => {
  assert.match(minigames, /unlocked>1\?/);
  assert.match(minigames, /mini-stage-list/);
});

test('developer world unlock command is available without typing suggestions', () => {
  assert.match(developerTools, /unlockworld <world-id>/);
  assert.match(developerTools, /WORLDS\\.map\\(world => world\\.id\\)/);
  assert.match(developerTools, /unlockworld <home\|candy\|cosmic>/);
  assert.match(developerTools, /state\.worldState\.unlocked = \[\.\.\.new Set/);
  assert.doesNotMatch(indexHtml, /Suggestions appear as you type|Enter a developer command/);
  assert.doesNotMatch(indexHtml, /dev-command-suggestions|list="dev-command-suggestions"/);
});
