import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const bootstrapHtml = read('../bootstrap/index.html');
const bootstrapJs = read('../bootstrap/bootstrap.js');
const bootstrapJs = read('../bootstrap/bootstrap.js');
const mainLauncher = read('../src/core/launcher.js');
const mainStyles = read('../src/styles.css');
const bootstrapStyles = read('../bootstrap/bootstrap.css');
const publishScript = read('../scripts/publish-web-bundle.mjs');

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
