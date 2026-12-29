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
const shellInteractions = read('../src/interactions/shell.js');
const resourceUpdater = read('../src/core/resource-update-manager.js');
const screenViews = read('../src/ui/react/screen-views.js');
const ambientWorld = read('../src/ui/ambient-world.js');
const androidUpdater = read('../native/android/BundleUpdaterPlugin.java');
const windowsBootstrap = read('../src-tauri/src/lib.rs');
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
  assert.match(bootstrapJs, /Manifest request or JSON parsing timed out after 32 seconds/);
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
  assert.match(publishScript, /resolve\(root, 'dist\/game'\)/);
  assert.match(publishScript, /techy-clicker\/game\//);
  assert.match(publishScript, /game-version\.json/);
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
  assert.match(publishWorkflow, /npm run site:package-game/);
  assert.match(publishWorkflow, /npm run site:stamp/);
  assert.match(publishWorkflow, /RESOURCE_VERSION="1\.0\.\$\{BUILD_NUMBER\}"/);
  assert.match(publishWorkflow, /UPDATE_VERSION="1\.0\.\$\{BUILD_NUMBER\}"/);
  assert.match(publishWorkflow, /site-version\.json/);
});


test('verified bundles activate directly without a separate game-engine preparation phase', () => {
  const bootstrapInstall = bootstrapJs.indexOf('BundleUpdater.install(');
  const bootstrapActivate = bootstrapJs.indexOf('BundleUpdater.activate(');
  assert.ok(bootstrapInstall >= 0 && bootstrapInstall < bootstrapActivate);
  assert.doesNotMatch(bootstrapJs, /prepareStagedGameEngine|Preparing game engine|tc-engine-preparation|tc-engine-token/);
  assert.match(bootstrapJs, /Download complete · Verifying files…/);
  assert.match(bootstrapJs, /Installed · restarting the game…/);
  const updateInstall = resourceUpdater.indexOf('BundleUpdater.install(');
  const updateActivate = resourceUpdater.indexOf('BundleUpdater.activate(');
  assert.ok(updateInstall >= 0 && updateInstall < updateActivate);
  assert.doesNotMatch(resourceUpdater, /prepareStagedGameEngine|Preparing game engine|tc-engine-preparation/);
  assert.match(resourceUpdater, /VERIFYING FILE INTEGRITY/);
  assert.match(resourceUpdater, /ACTIVATING RESOURCES/);
  assert.doesNotMatch(mainHtml, /tc-engine-prepare|tc-engine-token|tc-engine-preparation/);
  assert.doesNotMatch(mainRuntime, /tc-engine-prepare|tc-engine-token|tc-engine-preparation|prepareAmbientWorldShaders/);
  assert.match(mainRuntime, /boot\(\)\.catch\(error\s*=>/);
  assert.match(mainRuntime, /startupDiagnostics\.capture\('boot\.catch', error\)/);
  assert.match(mainRuntime, /showStartupFailure\(error\)/);
});


test('bootstrap prioritizes GitHub Releases and falls back to GitHub Pages', () => {
  assert.match(bootstrapJs, /BundleUpdater\.getManifest\(\)/);
  assert.match(bootstrapJs, /Native updater selected verified manifest/);
  assert.match(bootstrapJs, /GitHub Releases/);
  assert.match(bootstrapJs, /GitHub Pages fallback/);
  assert.match(bootstrapJs, /releases\/download\/debug-latest\/techy-clicker-resources\.zip/);
  assert.match(bootstrapJs, /updates\/techy-clicker-resources\.zip/);
  assert.match(bootstrapJs, /data\.sha256/);
  assert.match(bootstrapJs, /\[a-f0-9\]\{64\}/i);
});

test('bootstrap app updater is independent from resource downloads and uses shared preferences', () => {
  assert.match(bootstrapHtml, /id="bootstrap-settings-open"/);
  assert.match(bootstrapHtml, /id="open-apk-updater"/);
  assert.match(bootstrapHtml, /id="apk-update-dialog"/);
  assert.match(bootstrapHtml, /id="apk-update-close"/);
  assert.match(bootstrapHtml, /id="bootstrap-wifi-only"/);
  assert.match(bootstrapHtml, /id="bootstrap-auto-app-check"/);
  assert.match(bootstrapJs, /techy-clicker-update-preferences/);
  assert.match(bootstrapJs, /BundleUpdater\.checkAppUpdate\(\)/);
  assert.match(bootstrapJs, /windowsInvoke\('check_windows_app_update'\)/);
  assert.match(bootstrapJs, /windowsInvoke\('download_and_install_windows_app_update',/);
  assert.match(bootstrapJs, /Windows installer update available/);
  assert.match(bootstrapJs, /Windows standalone resource bootloader initialized/);
  assert.match(bootstrapJs, /BundleUpdater\.downloadApk/);
  assert.match(bootstrapJs, /BundleUpdater\.cancelApkDownload/);
  assert.match(bootstrapJs, /BundleUpdater\.installApk/);
  assert.match(bootstrapJs, /ensureWifiForDownload/);
  assert.match(bootstrapJs, /apkDownloadProgress/);
  assert.match(bootstrapJs, /CHECK & INSTALL/);
  assert.match(bootstrapJs, /closeApkDialog/);
  assert.match(mainHtml, /id="main-wifi-only"/);
  assert.match(mainHtml, /id="main-auto-app-check"/);
  assert.match(mainHtml, /id="about-bootstrap-wifi-only"/);
  assert.match(mainHtml, /id="about-bootstrap-auto-app-check"/);
  assert.match(shellInteractions, /about-bootstrap-wifi-only/);
  assert.match(shellInteractions, /about-bootstrap-auto-app-check/);
  assert.match(shellInteractions, /syncUpdatePrefsControls/);
  assert.match(screenViews, /id: 'apk-update-download'/);
  assert.match(mainRuntime, /createElement\(AboutAppUpdateView/);
  assert.match(resourceUpdater, /techy-clicker-update-preferences/);
  assert.match(resourceUpdater, /check_windows_app_update/);
  assert.match(resourceUpdater, /download_and_install_windows_app_update/);
  assert.match(resourceUpdater, /runtimeEnvironment\.id === 'windows-debug'/);
  assert.match(resourceUpdater, /\['android-debug', 'windows-debug'\]\.includes\(runtimeEnvironment\.id\)/);
  assert.match(resourceUpdater, /Windows installer update available/);
  assert.match(resourceUpdater, /checkWindowsResourceUpdate/);
  assert.match(resourceUpdater, /get_resource_manifest/);
  assert.match(resourceUpdater, /install_resource_bundle/);
  assert.match(resourceUpdater, /runtimeEnvironment\.id === 'windows-debug'/);
  assert.match(resourceUpdater, /BundleUpdater\.getNetworkStatus/);
});


test('bootstrap displays measured transfer rates clearly and successful startup reclaims obsolete bundles', () => {
  assert.match(bootstrapJs, /return \(value \/ 1048576\)\.toFixed\(2\) \+ ' MB\/s'/);
  assert.match(bootstrapJs, /return \(value \/ 1024\)\.toFixed\(1\) \+ ' KB\/s'/);
  assert.match(resourceUpdater, /BundleUpdater\.deletePastResources\(\)/);
  assert.match(resourceUpdater, /Removed obsolete resource versions/);
});

test('tailored file downloads measure throughput only across active network transfer time', () => {
  const nativeUpdater = read('../native/android/BundleUpdaterPlugin.java');
  assert.ok(nativeUpdater.includes('completedTransferNanos'));
  assert.ok(nativeUpdater.includes('elapsedRealtimeNanos() - fileTransferStartedAt'));
  assert.ok(!nativeUpdater.includes('downloadedBytes - lastSpeedBytes'));
  assert.ok(resourceUpdater.includes("const rate = (Math.max(0, speed) / 1048576).toFixed(2) + ' MB/s'"));
  assert.ok(resourceUpdater.includes("const downloadSummary = rate + ' · '"));
  assert.ok(resourceUpdater.includes("mb(downloaded) + ' / '"));
  assert.ok(resourceUpdater.includes("emitLauncherLog('DEBUG', 'Resource updater"));
  assert.ok(!resourceUpdater.includes("progress(diagnosticLine)"));
});


test('Wi-Fi-only preference gates first-time resource downloads and automatic app checks respect the saved preference', () => {
  const downloadStart = bootstrapJs.indexOf('async function downloadResources()');
  const installStart = bootstrapJs.indexOf('BundleUpdater.install({', downloadStart);
  const wifiGate = bootstrapJs.indexOf('if (!(await ensureWifiForDownload()))', downloadStart);
  assert.ok(wifiGate > downloadStart && wifiGate < installStart);
  assert.match(bootstrapJs, /Wi-Fi-only download check failed closed/);
  assert.match(bootstrapJs, /readUpdatePrefs\(\)\.autoAppCheck/);
  assert.match(resourceUpdater, /function checkAutomaticApkUpdate\(\)/);
  assert.match(resourceUpdater, /readUpdaterPreferences\(\)\.autoAppCheck/);
  assert.match(resourceUpdater, /checkApkUpdate\(\{ quiet: true \}\)/);
  assert.match(resourceUpdater, /void checkAutomaticApkUpdate\(\)/);
});

test('Windows bootstrap status text follows the exact Android resource phase copy', () => {
  const phases = ['connecting', 'downloading', 'verifying', 'preparing', 'activating'];
  for (const phase of phases) {
    assert.match(androidUpdater, new RegExp('put\\("phase",\\s*"' + phase + '"\\)'));
    assert.ok(windowsBootstrap.includes('emit_progress(&window, "' + phase + '"'));
    assert.ok(bootstrapJs.includes(phase + ': ['));
  }
  for (const phrase of [
    'Connecting to resource server…',
    'Downloading',
    'Download complete · Verifying files…',
    'Installing update…',
    'Installed · restarting the game…'
  ]) assert.ok(bootstrapJs.includes(phrase), 'shared bootstrap status: ' + phrase);
  assert.match(bootstrapJs, /applyResourceProgress\(phase,/);
  assert.match(bootstrapJs, /setStatus\('Downloading'/);
  assert.match(bootstrapJs, /setStatus\('Ready to download'/);
  assert.match(bootstrapJs, /setStatus\('Installed · restarting the game…'/);
  assert.doesNotMatch(bootstrapJs, /setStatus\('Downloading resources…'/);
  assert.doesNotMatch(bootstrapJs, /setStatus\('Activating resources…'/);
  assert.doesNotMatch(bootstrapJs, /setStatus\('Loading main\.html…'/);
  assert.doesNotMatch(bootstrapJs, /setStatus\(value\.status/);
});

test('shared Android and Windows bootstrap status copy is translated in all 23 locales', () => {
  const locales = ['ar', 'bn', 'de', 'en', 'es', 'fil', 'fr', 'hi', 'id', 'it', 'ja', 'ko', 'ms', 'nl', 'pl', 'pt-BR', 'ru', 'th', 'tr', 'uk', 'vi', 'zh-CN', 'zh-TW'];
  const statusKeys = [
    'Connecting to resource server…',
    'Connecting to the resource server…',
    'Downloading',
    'Keep the app open while the game is downloaded and verified.',
    'Download complete · Verifying files…',
    'Installing update…',
    'Installed · restarting the game…',
    'Checking installed game resources…',
    'Ready to download',
    'DOWNLOAD NOT COMPLETED'
  ];
  for (const locale of locales) {
    const dictionary = JSON.parse(read('../src/locales/' + locale + '.json'));
    for (const key of statusKeys) {
      assert.equal(typeof dictionary[key], 'string', locale + ' missing ' + key);
      if (locale !== 'en') assert.notEqual(dictionary[key], key, locale + ' untranslated ' + key);
    }
  }
});
