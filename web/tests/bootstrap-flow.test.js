import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readStyles } from './helpers/styles.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const bootstrapHtml = read('../bootstrap/index.html');
const bootstrapJs = read('../bootstrap/bootstrap.js');
const mainLauncher = read('../src/core/launcher.js');
const mainHtml = read('../index.html');
const mainStyles = readStyles();
const bootstrapStyles = read('../bootstrap/bootstrap.css');
const publishScript = read('../scripts/publish-web-bundle.mjs');
const mainRuntime = read('../src/main.js');
const resourceUpdater = read('../src/core/resource-update-manager.js');
const engineBridge = read('../src/core/engine-preparation-bridge.js');
const ambientWorld = read('../src/ui/ambient-world.js');
const defaults = read('../src/data/defaults.js');

test('bootstrap is download-only and does not create profiles or save slots', () => {
  assert.match(bootstrapHtml, /id="confirm-dialog"/);
  assert.match(bootstrapHtml, /id="confirm-download"/);
  assert.match(bootstrapHtml, /id="confirm-warning"/);
  assert.match(bootstrapHtml, /id="estimated-size"/);
  assert.match(bootstrapHtml, /id="download-progress"/);
  assert.match(bootstrapHtml, /id="progress-meta"/);
  assert.match(bootstrapHtml, /id="error-retry"/);
  assert.doesNotMatch(bootstrapHtml, /status-steps|LIVE BOOT LOGS|download-stats/);
  assert.doesNotMatch(bootstrapHtml, /id="launcher-profile-form"|id="display-name"|data-slot|data-avatar|data-banner/);
  assert.doesNotMatch(bootstrapJs, /SharedAudio|setLauncherProfile|getLauncherProfile|PROFILE_KEY|activeSlotId|setupComplete/);
  assert.match(bootstrapJs, /BundleUpdater\.install/);
  assert.match(bootstrapJs, /downloadProgress/);
  assert.match(bootstrapJs, /bytesPerSecond/);
});

test('main HTML owns profile, account ID and save-slot setup after bundle install', () => {
  assert.match(mainLauncher, /runFirstLaunchSetup/);
  assert.match(mainLauncher, /launcher-display-name/);
  assert.match(mainLauncher, /launcher-account-id/);
  assert.match(mainLauncher, /launcher-slot-list/);
  assert.match(mainLauncher, /launcher-slot-create/);
  assert.match(mainLauncher, /data-launcher-slot-select/);
  assert.match(mainLauncher, /setActiveSaveSlot\(selectedSlot\)/);
});

test('published resource manifest contains the exact ZIP size for the bootstrap estimate', () => {
  assert.match(publishScript, /statSync\(archive\)\.size/);
  assert.match(publishScript, /sizeBytes/);
});


test('bootstrap launcher shares the main game design tokens and responsive interaction language', () => {
  for (const token of ['--bg:#101418','--panel:#171e23','--panel-2:#1c252b','--line:#2a363d','--text:#edf4f2','--muted:#84959a','--mint:#74d8c6']) {
    assert.ok(mainStyles.includes(token), 'main stylesheet token: ' + token);
    assert.ok(bootstrapStyles.includes(token), 'bootstrap stylesheet token: ' + token);
  }
  assert.match(bootstrapStyles, /:focus-visible/);
  assert.match(bootstrapJs, /@fontsource-variable\/inter/);
  assert.match(bootstrapJs, /@fontsource-variable\/space-grotesk/);
  assert.match(bootstrapJs, /@fontsource-variable\/jetbrains-mono/);
  assert.match(bootstrapStyles, /@media\(max-width:360px\)/);
  assert.match(bootstrapHtml, /viewport-fit=cover/);
});


test('bootstrap receives an independent production build and is included in the published Web Play site', async () => {
  const pkg = JSON.parse(read('../package.json'));
  const engineWorkflow = read('../../.github/workflows/web-engine.yml');
  const publishWorkflow = read('../../.github/workflows/web-play-publish.yml');
  assert.match(pkg.scripts['build:bootstrap:check'], /vite build bootstrap/);
  assert.match(pkg.scripts['build:bootstrap:check'], /dist-bootstrap/);
  assert.match(engineWorkflow, /npm run build:bootstrap:check/);
  assert.match(publishWorkflow, /npm run build:bootstrap:check/);
  assert.match(publishWorkflow, /mkdir -p dist\/bootstrap/);
  assert.match(publishWorkflow, /cp -a dist-bootstrap\/\. dist\/bootstrap\//);
});


test('verified bundles prepare JavaScript and GPU shaders before native activation', () => {
  const bootstrapInstall = bootstrapJs.indexOf('BundleUpdater.install(');
  const bootstrapPrepare = bootstrapJs.indexOf('prepareStagedGameEngine(');
  const bootstrapActivate = bootstrapJs.indexOf('BundleUpdater.activate(');
  assert.ok(bootstrapInstall >= 0 && bootstrapInstall < bootstrapPrepare && bootstrapPrepare < bootstrapActivate);
  assert.match(bootstrapJs, /Verifying file integrity/);
  assert.match(bootstrapJs, /Preparing game engine/);
  assert.match(bootstrapJs, /Activating resources/);
  const updateInstall = resourceUpdater.indexOf('BundleUpdater.install(');
  const updatePrepare = resourceUpdater.indexOf('prepareStagedGameEngine(');
  const updateActivate = resourceUpdater.indexOf('BundleUpdater.activate(');
  assert.ok(updateInstall >= 0 && updateInstall < updatePrepare && updatePrepare < updateActivate);
  assert.match(resourceUpdater, /VERIFYING FILE INTEGRITY/);
  assert.match(resourceUpdater, /PREPARING GAME ENGINE/);
  assert.match(resourceUpdater, /ACTIVATING RESOURCES/);
  assert.match(engineBridge, /javascript-ready/);
  assert.match(engineBridge, /shaders-start/);
  assert.match(engineBridge, /tc-engine-token/);
  assert.match(engineBridge, /event\.data\.token !== handshakeToken/);
  assert.doesNotMatch(engineBridge, /event\.source !== frame\.contentWindow/);
  assert.match(engineBridge, /window\.__TC_ENGINE_PREPARATION_RECEIVE__ = directReceiver/);
  assert.match(engineBridge, /window\.__TC_ENGINE_PREPARATION_RECEIVE__ === directReceiver/);
  assert.match(mainHtml, /window\.parent\.__TC_ENGINE_PREPARATION_RECEIVE__\?\.\(payload\)/);
  assert.match(mainRuntime, /window\.parent\.__TC_ENGINE_PREPARATION_RECEIVE__\?\.\(payload\)/);
  assert.match(mainHtml, /window\.parent\.postMessage\(payload, '\*'\)/);
  assert.match(mainRuntime, /window\.parent\.postMessage\(payload, '\*'\)/);
  assert.match(mainHtml, /preparationToken/);
  assert.match(mainHtml, /token: preparationToken/);
  assert.match(mainRuntime, /token: preparationToken/);
  assert.match(mainRuntime, /notify\('javascript-ready'/);
  assert.match(mainRuntime, /notify\('shaders-start'/);
  assert.match(mainRuntime, /prepareAmbientWorldShaders/);
});

test('ambient Three.js world follows phone time or manual time and live seasonal events', () => {
  assert.match(ambientWorld, /new THREE\.WebGLRenderer/);
  assert.match(ambientWorld, /ShaderMaterial/);
  assert.match(ambientWorld, /ambientTimeMode/);
  assert.match(ambientWorld, /getSeasonalEvent/);
  assert.match(ambientWorld, /reduced/);
  assert.match(defaults, /ambientEnabled: true/);
  assert.match(defaults, /ambientTimeMode: 'device'/);
  assert.match(mainHtml, /id="ambient-world-enabled"/);
  assert.match(mainStyles, /ambient-world-canvas/);
  assert.match(mainStyles, /ambient-world-vignette/);
  assert.match(mainStyles, /pointer-events:none/);
});
