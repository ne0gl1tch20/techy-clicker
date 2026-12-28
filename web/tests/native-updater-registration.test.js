import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const source = path => readFileSync(resolve(path), 'utf8');
const java = source('native/android/BundleUpdaterPlugin.java');
const mainActivity = source('native/android/MainActivity.java');
const sharedAudio = source('native/android/SharedAudioPlugin.java');
const nativeInstaller = source('scripts/install-native-updater.mjs');
const webMain = source('src/main.js');
const resourceUpdates = source('src/core/resource-update-manager.js');
const resourceCleanup = source('src/core/resource-cleanup.js');
const shell = source('src/interactions/shell.js');
const config = source('capacitor.config.ts');
const css = source('src/styles/01-foundation.css') + source('src/styles/09-cinematics-world.css');
const packageJson = JSON.parse(source('package.json'));

test('annual holiday greetings wait until the first normal launch after setup', () => {
  assert.match(webMain, /if \(firstLaunchConfirmed\) showPendingOfflineSummary\?\.\(\);\s*else void showAnnualGreeting\(\);/);
  const greetingCall = webMain.indexOf('else void showAnnualGreeting();');
  const greetingDefinition = webMain.indexOf('const showAnnualGreeting = async () =>');
  assert.ok(greetingCall > greetingDefinition, 'the greeting is defined before its guarded startup invocation');
  assert.doesNotMatch(webMain, /\n\s*void showAnnualGreeting\(\);/, 'the greeting must not also run unconditionally');
});

test('Android app uses the custom unsigned bundle updater, not Capgo', () => {
  assert.match(mainActivity, /registerPlugin\(BundleUpdaterPlugin\.class\)/);
  assert.match(mainActivity, /recoverInterruptedUpdate/);
  assert.match(mainActivity, /configureSystemBars\(\)/);
  assert.match(mainActivity, /setNavigationBarColor/);
  assert.match(mainActivity, /isUsableBundle\(String path\)/);
  assert.match(mainActivity, /Pattern\.compile/);
  assert.match(mainActivity, /setNavigationBarContrastEnforced\(false\)/);
  assert.match(mainActivity, /The installed game bundle is missing its entry point/);
  assert.match(mainActivity, /Rolled back a game bundle after an unsuccessful startup/);
  assert.match(mainActivity, /Intent.ACTION_SEND_MULTIPLE/);
  assert.match(mainActivity, /copySharedAudio/);
  assert.match(mainActivity, /registerPlugin\(SharedAudioPlugin\.class\)/);
  assert.doesNotMatch(mainActivity, /AppPreferencesPlugin/);
  assert.doesNotMatch(nativeInstaller, /AppPreferencesPlugin/);
  assert.doesNotMatch(webMain, /registerPlugin\('AppPreferences'\)/);
  assert.doesNotMatch(webMain, /AppPreferences\.(?:getString|setString)/);
  assert.match(webMain, /event\.id === 'christmas' \? 'christmasGreeting-' \+ year/);
  assert.match(webMain, /settings\[key\] = 'shown'/);
  assert.match(webMain, /await saveSettings\(settings\)/);
  assert.match(webMain, /techy-clicker-christmas-greeting-/);
  assert.match(webMain, /annualGreeting-' \+ event\.id \+ '-' \+ year/);
  assert.match(webMain, /t\(event\.message\)/);
  assert.match(webMain, /localStorage\.removeItem\(legacyKey\)/);
  assert.match(sharedAudio, /@CapacitorPlugin\(name = "SharedAudio"\)/);
  assert.match(sharedAudio, /AudioFocusRequest\.Builder/);
  assert.match(sharedAudio, /requestAudioFocus\(PluginCall call\)/);
  assert.match(sharedAudio, /abandonAudioFocus\(PluginCall call\)/);
  assert.match(sharedAudio, /getLauncherProfile\(PluginCall call\)/);
  assert.match(sharedAudio, /setLauncherProfile\(PluginCall call\)/);
  assert.match(sharedAudio, /getUserFilesFolder\(PluginCall call\)/);
  assert.match(sharedAudio, /writeUserFile\(PluginCall call\)/);
  assert.match(sharedAudio, /DocumentsContract\.createDocument/);
  assert.match(sharedAudio, /takePersistableUriPermission/);
  assert.match(sharedAudio, /putString\("launcherProfile"/);
  assert.match(sharedAudio, /notifyListeners\("audioFocusChanged"/);
  assert.match(sharedAudio, /AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK/);
  assert.match(nativeInstaller, /android.intent.action.SEND_MULTIPLE/);
  assert.match(nativeInstaller, /SharedAudioPlugin.java/);
  assert.match(java, /@CapacitorPlugin\(name = "BundleUpdater"\)/);
  assert.match(java, /public void getAppInfo\(PluginCall call\)/);
  assert.match(java, /ApplicationInfo\.FLAG_DEBUGGABLE/);
  assert.match(java, /notifyListeners\("downloadProgress"/);
  assert.match(java, /bytesPerSecond/);
  assert.match(resourceUpdates, /BundleUpdater\.addListener\('downloadProgress'/);
  assert.match(resourceUpdates, /resource-update-progress/);
  assert.match(resourceUpdates, /UPDATE AVAILABLE/);
  assert.match(resourceUpdates, /resource-update-live/);
  assert.match(resourceUpdates, /is-indeterminate/);
  assert.match(resourceUpdates, /startup-cover/);
  assert.equal(Object.keys(packageJson.dependencies || {}).some(name => name.includes('capgo')), false);
  assert.doesNotMatch(config, /CapacitorUpdater|publicKey/);
  assert.match(webMain, /registerPlugin\('BundleUpdater'\)/);
  assert.match(resourceUpdates, /BundleUpdater\.getManifest\(\)/);
  assert.match(resourceUpdates, /BundleUpdater\.install/);
  assert.match(resourceUpdates, /Loading main.html/);
  assert.match(resourceUpdates, /location\.reload\(\)/);
  assert.match(resourceUpdates, /releases\/download\/debug-latest\/techy-clicker-resources\.zip/);
  assert.match(java, /techy-clicker-android-v/);
  assert.match(shell, /check-resource-update/);
});

test('Native bundle installation is single-flight and failed archives are cleaned', () => {
  assert.match(java, /AtomicBoolean INSTALL_IN_PROGRESS/);
  assert.match(java, /INSTALL_IN_PROGRESS\.compareAndSet\(false, true\)/);
  assert.match(java, /Another game resource installation is already running/);
  assert.match(java, /finally\s*\{\s*INSTALL_IN_PROGRESS\.set\(false\)/);
  assert.match(java, /if \(archive != null && archive\.exists\(\)\) archive\.delete\(\)/);
});

test('Native installer validates HTTPS host, SHA-256 and archive paths', () => {
  assert.match(java, /MessageDigest\.getInstance\("SHA-256"\)/);
  assert.match(java, /public void getManifest\(PluginCall call\)/);
  assert.ok(java.includes('/releases/download/debug-latest/manifest.json'));
  assert.match(java, /approvedBundleUrl\(url\)/);
  assert.match(java, /URLDecoder\.decode\(candidate\.getPath\(\), "UTF-8"\)/);
  assert.match(java, /candidate\.getUserInfo\(\) == null/);
  assert.match(java, /ne0gl1tch20\.github\.io/);
  assert.match(java, /legacyPagesAsset/);
  assert.match(java, /release-assets\.githubusercontent\.com/);
  assert.match(java, /checksum mismatch/i);
  assert.match(java, /getCanonicalPath/);
  assert.match(java, /MAX_ARCHIVE_BYTES/);
  assert.match(java, /index\.html/);
  assert.match(java, /validateBundleAssets\(staging, index\)/);
  assert.match(java, /Game bundle is missing a required local asset/);
  assert.match(java, /setServerBasePath/);
  assert.match(java, /SHA-256/);
});

test('Generated Android installer copies native plugin before Capacitor sync', () => {
  const workflow = source('../.github/workflows/capacitor-android.yml');
  assert.ok(workflow.indexOf('install-native-updater.mjs') < workflow.indexOf('npx cap sync android'));
  assert.ok(workflow.includes('set -o pipefail'));
  assert.ok(workflow.includes('test -s app/build/outputs/apk/debug/app-debug.apk'));
  assert.ok(workflow.indexOf('npx cap sync android') < workflow.indexOf('ensure-android-notification-permission.mjs'));
  assert.doesNotMatch(workflow, /android-emulator-runner|emulator-5554/i);
});

test('Android status bar overlays the themed, safe-area-aware game top bar', () => {
  assert.match(config, /overlaysWebView:\s*true/);
  assert.match(config, /backgroundColor:\s*'#00000000'/);
  assert.match(mainActivity, /setStatusBarColor\(Color\.TRANSPARENT\)/);
  assert.match(mainActivity, /SYSTEM_UI_FLAG_LAYOUT_STABLE/);
  assert.match(mainActivity, /SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN/);
  assert.match(css, /\.topbar\{[^}]*min-height:calc\(62px \+ env\(safe-area-inset-top,0px\)\)/);
  assert.match(css, /padding:calc\(7px \+ env\(safe-area-inset-top,0px\)\) 14px 7px/);
  assert.match(css, /background:color-mix\(in srgb,var\(--bg\) 96%,transparent\)/);
  assert.match(css, /:root\[data-world="candy"\]\{--bg:/);
  assert.match(css, /:root\[data-world="cosmic"\]\{--bg:/);
  assert.doesNotMatch(css, /#app\{[^}]*padding-top:env\(safe-area-inset-top/);
});

const apkPath = process.env.ANDROID_UPDATER_APK;
if (apkPath) {
  test('built APK contains the custom BundleUpdater native plugin', () => {
    const apk = resolve(apkPath);
    assert.ok(existsSync(apk), 'APK does not exist: ' + apk);
    const dex = execFileSync('unzip', ['-Z1', apk], { encoding: 'utf8' })
      .split(/\r?\n/).filter(name => /^classes(?:\d+)?\.dex$/.test(name));
    assert.ok(dex.length > 0, 'APK must contain compiled DEX files');
    const text = dex.map(entry => execFileSync('unzip', ['-p', apk, entry], {
      encoding: 'latin1', maxBuffer: 64 * 1024 * 1024
    })).join('');
    assert.ok(text.includes('com/ne0gl1tch/techyclicker/BundleUpdaterPlugin'),
      'Custom BundleUpdaterPlugin class is missing from APK DEX');
    assert.ok(text.includes('com/ne0gl1tch/techyclicker/SharedAudioPlugin'),
      'Custom SharedAudioPlugin class is missing from APK DEX');
  });
}


test('native resource storage inspection and safe old-bundle cleanup are packaged', () => {
  assert.match(java, /public void clearResources\(PluginCall call\)/);
  assert.match(java, /deleteTreeStrict\(root\)/);
  assert.match(java, /finishAndRemoveTask\(\)/);
  assert.match(java, /CAP_SERVER_PATH\)\.commit\(\)/);
  assert.match(java, /public void getResourceStorage\(PluginCall call\)/);
  assert.match(java, /public void deletePastResources\(PluginCall call\)/);
  assert.match(java, /name\.equals\(active\) \|\| name\.equals\(previous\) \|\| name\.equals\(newestPastVersion\)/);
  assert.match(java, /findNewestPastVersion\(File\[\] entries, String activeVersion\)/);
  assert.match(java, /Newest past version · kept as a safety copy/);
  assert.match(resourceCleanup, /await BundleUpdater\.deletePastResources\(\)/);
});


test('native updater keeps the active bundle untouched until verified resources are activated', () => {
  const installStart = java.indexOf('public void install(PluginCall call)');
  const activateStart = java.indexOf('public void activate(PluginCall call)');
  assert.ok(installStart >= 0 && activateStart > installStart);
  const staging = java.slice(installStart, activateStart);
  assert.match(staging, /sha256\(archive\)/);
  assert.match(staging, /STAGED_VERSION/);
  assert.match(staging, /result\.put\("staged", true\)/);
  assert.doesNotMatch(staging, /setServerBasePath/);
  const activation = java.slice(activateStart, java.indexOf('public void prepareLaunch', activateStart));
  assert.match(activation, /Only the verified staged bundle can be activated/);
  assert.match(activation, /setServerBasePath/);
  assert.doesNotMatch(resourceUpdates, /prepareStagedGameEngine|tc-engine-preparation/);
  assert.match(resourceUpdates, /BundleUpdater\.install/);
  assert.match(resourceUpdates, /BundleUpdater\.activate/);
});

test('native resource deletion cleanup remains independent of the browser confirmation flow', () => {
  assert.match(java, /public void clearResources\(PluginCall call\)/);
  assert.match(java, /public void deletePastResources\(PluginCall call\)/);
  assert.match(resourceCleanup, /window\.confirm\(/);
  assert.doesNotMatch(resourceCleanup, /BundleUpdater\.confirmResourceDeletion/);
});


test('Releases resource manifest downloads the verified archive instead of Pages file URLs', () => {
  const publisher = source('scripts/publish-web-bundle.mjs');
  const webPlaySync = source('src/core/web-play-sync.js');
  assert.match(publisher, /const \{ files: _pagesFiles, fileBaseUrl: _pagesFileBaseUrl, \.\.\.releaseArchiveManifest \} = manifest/);
  assert.match(publisher, /releases\/download\/debug-latest\/' \+ archiveName/);
  assert.match(webPlaySync, /releases\/download\/debug-latest\/manifest\.json/);
  assert.match(webPlaySync, /installed v' \+ installed/);
  assert.match(resourceUpdates, /status\.version && status\.version !== 'builtin'[\s\S]*bundledResourceVersion/);
  assert.match(java, /connection\.setConnectTimeout\(3500\)/);
  assert.match(java, /connection\.setReadTimeout\(6000\)/);
});

test('Android native manifest lookup tries GitHub Releases before GitHub Pages', () => {
  const releaseIndex = java.indexOf('releases/download/debug-latest/manifest.json');
  const pagesIndex = java.indexOf('updates/manifest.json');
  assert.ok(releaseIndex >= 0 && pagesIndex > releaseIndex);
  assert.match(java, /readManifest\([\s\S]*?true[\s\S]*?\);[\s\S]*?readManifest\([\s\S]*?false/);
  assert.match(java, /GitHub Releases or GitHub Pages/);
  assert.match(java, /Manifest resource URL does not match its publishing source/);
  assert.match(java, /approvedBundleUrl\(bundleUrl\)/);
});

test('Debug APK updater downloads verified APKs with real progress and Android installer consent', () => {
  assert.match(java, /releases\/tags\/debug-latest/);
  assert.match(java, /public void checkAppUpdate\(PluginCall call\)/);
  assert.match(java, /final String apkFileName = fileName/);
  assert.match(java, /final String apkDigest = digest/);
  assert.match(java, /final long apkApiSize = apiSize/);
  assert.match(java, /public void downloadApk\(PluginCall call\)/);
  assert.match(java, /public void cancelApkDownload\(PluginCall call\)/);
  assert.match(java, /public void installApk\(PluginCall call\)/);
  assert.match(java, /notifyListeners\("apkDownloadProgress"/);
  assert.match(java, /downloadedBytes/);
  assert.match(java, /bytesPerSecond/);
  assert.match(java, /getContentLengthLong\(\)/);
  assert.match(java, /sha256\(target\)/);
  assert.match(java, /Settings\.ACTION_MANAGE_UNKNOWN_APP_SOURCES/);
  assert.match(java, /canRequestPackageInstalls\(\)/);
  assert.match(java, /FileProvider\.getUriForFile/);
  assert.match(java, /Intent\.ACTION_INSTALL_PACKAGE/);
  assert.match(java, /release-assets\.githubusercontent\.com/);
  assert.doesNotMatch(java.slice(java.indexOf('public void checkAppUpdate'), java.indexOf('public void getManifest')), /stable-latest|release channel/);
  assert.match(nativeInstaller, /REQUEST_INSTALL_PACKAGES/);
  assert.match(nativeInstaller, /ACCESS_NETWORK_STATE/);
  assert.match(nativeInstaller, /techy_clicker_file_paths/);
  assert.match(nativeInstaller, /applicationId.*fileprovider/);
  assert.ok(nativeInstaller.includes('apk-downloads/'));
});


test('file-level resource updater validates manifest entries and reuses unchanged bundle files', () => {
  assert.ok(java.includes('public void installFiles(PluginCall call)'));
  assert.ok(java.includes('Os.link('));
  assert.ok(java.includes('sha256(current).equalsIgnoreCase(digest)'));
  assert.ok(java.includes('approvedFileBaseUrl(baseUrlValue)'));
  assert.ok(java.includes('"/techy-clicker/game/".equals(url.getPath())'));
  assert.ok(java.includes('resourceUrl.getPath().startsWith("/techy-clicker/game/")'));
  assert.ok(java.includes('finalUrl.getPath().startsWith("/techy-clicker/game/")'));
  assert.ok(java.includes('Resource SHA-256 mismatch'));
  assert.ok(java.includes('File update is missing root index.html'));
  assert.ok(java.includes('directoryReclaimableSize'));
  assert.ok(resourceUpdates.includes('BundleUpdater.installFiles({ manifest })'));
  assert.ok(resourceUpdates.includes('retrying with the verified full bundle'));
  assert.ok(resourceUpdates.includes('BundleUpdater.install({ url: manifest.url, version: manifest.version, sha256: manifest.sha256 })'));
  assert.ok(resourceUpdates.includes('Array.isArray(manifest.files)'));
});


test('resource cleanup cannot race an install and only counts reclaimable hard-linked bytes', () => {
  assert.match(java, /public void deletePastResources\(PluginCall call\) \{\s*if \(!INSTALL_IN_PROGRESS\.compareAndSet\(false, true\)\)/);
  assert.match(java, /Resource cleanup is unavailable while a game update is running/);
  assert.match(java, /finally \{\s*INSTALL_IN_PROGRESS\.set\(false\)/);
  assert.match(java, /result\.put\("cleanupBusy", cleanupBusy\)/);
  assert.match(java, /directoryReclaimableSize\(removableEntries\)/);
  assert.match(java, /usage\[2\] >= usage\[1\]/);
  assert.match(java, /StructStat stat = Os\.stat/);
  assert.match(resourceCleanup, /storage\.cleanupBusy === true/);
  assert.match(resourceCleanup, /Cleanup paused while an update is running/);
  assert.match(resourceCleanup, /cleanupBusy \|\| removableBytes <= 0/);
});


test('main.html launch removes temporary downloaded APK updates without blocking startup', () => {
  assert.match(java, /public void cleanupTemporaryApkDownloads\(PluginCall call\)/);
  const cleanupStart = java.indexOf('public void cleanupTemporaryApkDownloads');
  const cleanupEnd = java.indexOf('private static String readStream', cleanupStart);
  const cleanup = java.slice(cleanupStart, cleanupEnd);
  assert.match(cleanup, /APK_DOWNLOAD_IN_PROGRESS\.compareAndSet\(false, true\)/);
  assert.match(cleanup, /new File\(getContext\(\)\.getFilesDir\(\), "apk-downloads"\)/);
  assert.match(cleanup, /deleteTreeStrict\(root\)/);
  assert.match(cleanup, /remove\("downloadedApkPath"\)\.commit\(\)/);
  assert.match(cleanup, /DOWNLOADED_APK = null/);
  assert.match(webMain, /const canCleanupTemporaryApkDownloads = Capacitor\.isNativePlatform\(\)[\s\S]*?Capacitor\.getPlatform\?\.\(\) === 'android'[\s\S]*?Capacitor\.isPluginAvailable\('BundleUpdater'\)[\s\S]*?typeof BundleUpdater\.cleanupTemporaryApkDownloads === 'function'/);
  assert.match(webMain, /if \(canCleanupTemporaryApkDownloads\) \{[\s\S]*?BundleUpdater\.cleanupTemporaryApkDownloads\(\)/);
  const boot = webMain.slice(webMain.indexOf('async function boot()'));
  assert.ok(boot.indexOf('cleanupTemporaryApkDownloads') < boot.indexOf('initializeGameSession'));
  assert.match(boot, /startupDiagnostics\.capture\('apk\.cleanup'/);
});

test('APK installer FileProvider declaration is normalized to the downloaded APK directory', () => {
  assert.match(nativeInstaller, /<files-path name="apk_downloads" path="apk-downloads\/" \/>/);
  assert.match(nativeInstaller, /Replace any generated FileProvider declaration/);
  assert.ok(nativeInstaller.includes(String.raw`android:authorities="\${applicationId}.fileprovider"`));
  assert.match(nativeInstaller, /android:resource="@xml\/techy_clicker_file_paths"/);
  assert.match(java, /getCanonicalFile\(\)/);
  assert.match(java, /apk-downloads/);
  assert.match(java, /Intent\.ACTION_INSTALL_PACKAGE/);
});

test('main game exposes APK update actions through the React About panel', () => {
  assert.match(resourceUpdates, /return \{[\s\S]*checkApkUpdate,[\s\S]*downloadApkUpdate,[\s\S]*installApkUpdate,/);
  assert.ok(webMain.includes('createElement(AboutAppUpdateView'));
  assert.ok(webMain.includes('onCheck: () => checkApkUpdate()'));
  assert.ok(webMain.includes('onDownload: () => downloadApkUpdate()'));
  assert.ok(webMain.includes('onInstall: () => installApkUpdate()'));
});

test('resource download UI stays clean while file paths and per-file stages remain diagnostic-only', () => {
  const listenerStart = resourceUpdates.indexOf("BundleUpdater.addListener('downloadProgress'");
  const listenerEnd = resourceUpdates.indexOf("let installTimeout", listenerStart);
  const listener = resourceUpdates.slice(listenerStart, listenerEnd);
  assert.match(listener, /const rate = .*MB\/s/);
  assert.match(listener, /const downloadSummary = rate \+ .*knownPercent/);
  assert.match(listener, /emitLauncherLog\('DEBUG', 'Resource updater/);
  assert.match(listener, /diagnosticParts\.push\('path=' \+ detail\.file\)/);
  assert.match(listener, /updateResourceProgress\(phase, phase === 'downloading'/);
  assert.doesNotMatch(listener, /progress\(diagnosticLine\)/);
  assert.doesNotMatch(listener, /detail\.file \? '.*' \+ detail\.file/);
  assert.match(listener, /preparing: 'Preparing downloaded resources/);
  assert.match(listener, /verifying: 'Verifying downloaded resources/);
});
