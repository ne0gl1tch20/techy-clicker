import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const bootstrapHtml = read('../bootstrap/index.html');
const bootstrapJs = read('../bootstrap/bootstrap.js');
const mainLauncher = read('../src/core/launcher.js');
const publishScript = read('../scripts/publish-web-bundle.mjs');

test('bootstrap is download-only and does not create profiles or save slots', () => {
  assert.match(bootstrapHtml, /id="confirm-download"/);
  assert.match(bootstrapHtml, /id="estimated-size"/);
  assert.match(bootstrapHtml, /id="status-steps"/);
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
