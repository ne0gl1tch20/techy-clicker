import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readStyles } from './helpers/styles.js';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const moreMenuView = await readFile(new URL('../src/ui/react/more-menu-view.js', import.meta.url), 'utf8');
const iconLibrary = await readFile(new URL('../src/ui/icons.js', import.meta.url), 'utf8');
const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const resourceUpdates = await readFile(new URL('../src/core/resource-update-manager.js', import.meta.url), 'utf8');
const optionalServices = await readFile(new URL('../src/core/optional-services.js', import.meta.url), 'utf8');
const gameSession = await readFile(new URL('../src/core/game-session.js', import.meta.url), 'utf8');
const resourceCleanup = await readFile(new URL('../src/core/resource-cleanup.js', import.meta.url), 'utf8');
const gameRenderer = await readFile(new URL('../src/ui/game-renderer.js', import.meta.url), 'utf8');
const developerConsole = await readFile(new URL('../src/core/developer-console.js', import.meta.url), 'utf8');
const animations = await readFile(new URL('../src/ui/animations.js', import.meta.url), 'utf8');
const navigation = await readFile(new URL('../src/navigation/controller.js', import.meta.url), 'utf8');
const gameplayInteractions = await readFile(new URL('../src/interactions/gameplay.js', import.meta.url), 'utf8');
const shellInteractions = await readFile(new URL('../src/interactions/shell.js', import.meta.url), 'utf8');
const settingsInteractions = await readFile(new URL('../src/interactions/settings.js', import.meta.url), 'utf8');
const extraManagers = await readFile(new URL('../src/core/extra-managers.js', import.meta.url), 'utf8');
const profileInteractions = await readFile(new URL('../src/interactions/profile.js', import.meta.url), 'utf8');
const launcher = await readFile(new URL('../src/core/launcher.js', import.meta.url), 'utf8');
const fileExplorer = await readFile(new URL('../src/core/dev-file-explorer.js', import.meta.url), 'utf8');
const bootstrap = await readFile(new URL('../bootstrap/bootstrap.js', import.meta.url), 'utf8');

test('first-launch save-slot setup shrink-wraps its content without a forced blank card area', () => {
  const styles = readStyles();
  assert.match(styles, /\.more-action\.is-locked:after,[^}]*#open-worlds\.is-locked:after/);
  assert.match(styles, /\.launcher-card\{min-height:0\}/);
  assert.match(styles, /#launcher-profile-form\{flex:0 0 auto\}/);
  assert.match(styles, /#launcher-profile-form>\.launcher-step\{flex:0 0 auto\}/);
  assert.match(styles, /\.launcher-slot-list\{flex:0 1 auto;max-height:min\(32dvh,280px\)\}/);
});

test('first-launch dialog and card stay within the safe visible viewport', () => {
  const styles = readStyles();
  assert.match(styles, /\.first-launch\{[\s\S]*?width:100vw[\s\S]*?min-height:100dvh[\s\S]*?box-sizing:border-box/);
  assert.match(styles, /\.launcher-card\{[\s\S]*?max-height:calc\(100dvh[\s\S]*?overflow-y:auto/);
  assert.match(styles, /#launcher-profile-form\{flex:0 0 auto/);
});

test('Wish and Teams navigation unlock together at Save Rank 5', async () => {
  const renderer = await readFile(new URL('../src/ui/game-renderer.js', import.meta.url), 'utf8');
  const navigation = await readFile(new URL('../src/navigation/controller.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(renderer, /export function syncWishNavigation/);
  assert.match(renderer, /selector: '#nav-wish', label: 'Wish'/);
  assert.match(renderer, /selector: '#nav-team', label: 'Teams'/);
  assert.match(renderer, /selector: '#open-events', label: 'Events'/);
  assert.match(renderer, /selector: '#open-worlds', label: 'Worlds'/);
  assert.match(renderer, /lockIndicator\.hidden = unlocked/);
  assert.match(renderer, /classList\.toggle\('is-locked', !unlocked\)/);
  assert.match(navigation, /saveRankFeature && saveRank < 5/);
  for (const feature of ['Wish', 'Teams', 'Events', 'Worlds']) assert.ok(navigation.includes(feature));
  assert.match(navigation, /saveRank < 5/);
  assert.match(html, /id="nav-team" data-page="team"/);
  assert.match(html, /id="nav-team"[\s\S]*?nav-lock-indicator/);
  const styles = readStyles();
  assert.match(styles, /\.nav-item\.is-locked \.nav-lock-indicator\{display:grid!important/);
  assert.match(styles, /\.nav-item\.is-locked \[data-icon\]\{display:none!important/);
  assert.match(styles, /\.nav-item\[aria-disabled="false"\] \.nav-lock-indicator,[\s\S]*?\.nav-item \.nav-lock-indicator\[hidden\]\{display:none!important/);
});

test('Wish page does not duplicate the Gem balance already visible in the topbar', async () => {
  assert.doesNotMatch(html, /id="wishes-balance"|class="wish-wallet"/);
  const renderer = await readFile(new URL('../src/ui/page-renderers.js', import.meta.url), 'utf8');
  assert.doesNotMatch(renderer, /#wishes-balance/);
});

test('first-launch bootstrap is bundled before the game interface', () => {
  assert.ok(html.indexOf('id="first-launch"') < html.indexOf('id="app"'));
  assert.match(html, /id="launcher-profile-form"/);
  assert.match(html, /id="launcher-display-name"/);
  assert.match(html, /data-banner="aurora"/);
  assert.match(html, /data-launcher-step="1"/);
  assert.match(html, /data-launcher-step="2"/);
  assert.match(html, /data-launcher-step="3"/);
  assert.match(html, />START!!!</);
  assert.match(html, /id="launcher-slot-create"/);
  assert.doesNotMatch(html.slice(html.indexOf('id="first-launch"'), html.indexOf('id="startup-cover"')), /id="full-app-reset"|id="reset-save"|data-nav="more"/);
  assert.doesNotMatch(html, /\\n/);
});

test('game boot releases the startup cover after first profile setup without a second initial download', () => {
  assert.match(gameSession, /await runFirstLaunchSetup\(\)/);
  assert.match(main, /initializeGameSession\([\s\S]*?hideStartupCover\(\);/);
  assert.match(resourceUpdates, /if \(initialDownloadConfirmed\)[\s\S]*?hideStartupCover\(\)/);
  assert.match(resourceUpdates, /Do not run a second auto-accept update check during profile creation/);
  assert.match(html, /id="launcher-resource-status"/);
  assert.match(launcher, /BundleUpdater\.getStatus\(\)/);
  assert.match(launcher, /GAME RESOURCES DOWNLOADED & VERIFIED/);
  assert.match(launcher, /setupComplete: true/);
  assert.match(launcher, /localStorage\.setItem\(STORAGE_KEY/);
});

test('restored profiles explicitly hide the main HTML first-launch overlay', () => {
  assert.match(launcher, /if \(isInitialSetupComplete\(\)\) \{[\s\S]*?overlay\.classList\.add\('is-hidden'\)[\s\S]*?overlay\.setAttribute\('aria-hidden', 'true'\)/);
});

test('launcher creates a stable local account identifier and supports debug logs', () => {
  assert.match(launcher, /crypto\.randomUUID/);
  assert.match(launcher, /techy-clicker-debug/);
  assert.match(launcher, /launcher-log/);
});

test('save slots use isolated IndexedDB records and preserve the legacy save', async () => {
  const connection = await readFile(new URL('../src/database/connection.js', import.meta.url), 'utf8');
  const slots = await readFile(new URL('../src/database/save-slots.js', import.meta.url), 'utf8');
  const saveState = await readFile(new URL('../src/database/save-state.js', import.meta.url), 'utf8');
  const runtime = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  const buildInfo = await readFile(new URL('../src/data/build-info.js', import.meta.url), 'utf8');
  const packageJson = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(packageJson.version, '0.3.0');
  assert.match(buildInfo, /database: 6/);
  assert.match(connection, /const DB_VERSION = 6/);
  assert.match(connection, /createObjectStore\('slots'\)/);
  assert.match(connection, /createObjectStore\('appMeta'\)/);
  assert.match(slots, /export async function setActiveSaveSlot/);
  assert.match(slots, /export async function duplicateSaveSlot/);
  assert.match(slots, /export async function exportSaveSlot/);
  assert.match(slots, /export async function importSaveSlot/);
  assert.match(saveState, /legacyState\.get\('current'\)/);
  assert.match(launcher, /await setActiveSaveSlot\(selectedSlot\)/);
});


test('save slot and music studio screens are reachable from More', async () => {
  const extra = await readFile(new URL('../src/core/extra-managers.js', import.meta.url), 'utf8');
  assert.match(html, /id="open-save-slots"/);
  assert.match(html, /id="save-slot-list"/);
  assert.match(html, /id="open-music-studio"/);
  assert.match(html, /id="music-import"/);
  for (const id of ['music-track-title', 'music-track-artist', 'music-current-time', 'music-duration', 'music-seek']) assert.match(html, new RegExp('id="' + id + '"'));
  assert.match(extra, /exportSaveSlot/);
  assert.match(extra, /importSaveSlot/);
  assert.match(extra, /SUPPORTED/);
  assert.match(extra, /music-background-mute/);
});

test('save slots support Base64 text export and import', async () => {
  const extra = await readFile(new URL('../src/core/extra-managers.js', import.meta.url), 'utf8');
  assert.match(extra, /function encodeSaveAsBase64\(text\)/);
  assert.match(extra, /new TextEncoder\(\)\.encode\(text\)/);
  assert.match(extra, /function decodeSaveFromBase64\(value\)/);
  assert.match(extra, /new TextDecoder\('utf-8', \{ fatal: true \}\)/);
  const views = await readFile(new URL('../src/ui/react/screen-views.js', import.meta.url), 'utf8');
  assert.match(views, /data-slot-export-text/);
  assert.match(views, /data-slot-import-text/);
  assert.match(extra, /navigator\.clipboard\.writeText\(encoded\)/);
  assert.match(extra, /function requestBase64SaveText\(\)/);
  assert.match(extra, /const pasted = await requestBase64SaveText\(\)/);
  assert.match(extra, /save-text-import-input/);
  assert.match(extra, /data-import-confirm/);
  assert.match(extra, /value === 'znaweaster_egg_wah'/);
  assert.match(extra, /pasted\?\.easterEgg/);
  assert.match(extra, /launchPingPongDemo\(\{ document, window \}\)/);
  assert.doesNotMatch(extra, /prompt\('Paste the Base64 save text/);
  assert.match(extra, /importSaveSlot\(id, decodeSaveFromBase64\(pasted\)\)/);
  const styles = readStyles();
  assert.match(styles, /save-text-import-backdrop/);
  assert.match(styles, /save-text-import-actions/);
});

test('imports and resets create recoverable save backups', async () => {
  const connection = await readFile(new URL('../src/database/connection.js', import.meta.url), 'utf8');
  const slots = await readFile(new URL('../src/database/save-slots.js', import.meta.url), 'utf8');
  const saveState = await readFile(new URL('../src/database/save-state.js', import.meta.url), 'utf8');
  assert.match(connection, /createObjectStore\('backups'/);
  assert.match(slots, /before-import/);
  assert.match(saveState, /before-reset/);
  assert.match(slots, /export async function listSaveBackups/);
});


test('Android build packages a bootstrap-only shell that downloads the game bundle', async () => {
  const bootstrap = await readFile(new URL('../bootstrap/bootstrap.js', import.meta.url), 'utf8');
  const bootstrapHtml = await readFile(new URL('../bootstrap/index.html', import.meta.url), 'utf8');
  const packageJson = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(packageJson.scripts['build:bootstrap'], 'vite build bootstrap --config vite.config.js --outDir ../dist --emptyOutDir');
  assert.match(bootstrap, /BundleUpdater\.install/);
  assert.match(bootstrap, /manifest\.sha256/);
  assert.match(bootstrapHtml, /DOWNLOAD RESOURCES/);
  assert.match(bootstrap, /manifest\.sizeBytes/);
  assert.match(bootstrap, /downloadProgress/);
  assert.doesNotMatch(bootstrap, /SharedAudio|techy-clicker-launcher-v1|activeSlotId|setupComplete/);
  assert.match(bootstrapHtml, /id="estimated-size"/);
  assert.match(bootstrapHtml, /id="confirm-dialog"/);
  assert.match(bootstrapHtml, /id="download-progress"/);
  assert.match(bootstrapHtml, /id="progress-meta"/);
  assert.doesNotMatch(bootstrapHtml, /status-steps|download-stats/);
  assert.doesNotMatch(bootstrapHtml, /IMPORT BACKGROUND MUSIC|music-blocked-dialog/);
  assert.doesNotMatch(bootstrap, /getPendingFiles|music-blocked-dialog|import-blocked/);
  assert.doesNotMatch(bootstrap, /from ['"]pixi\.js['"]/);
});

test('bootstrap is built before Android Capacitor assets are generated', async () => {
  const workflow = await readFile(new URL('../../.github/workflows/capacitor-android.yml', import.meta.url), 'utf8');
  assert.ok(workflow.indexOf('npm run build:bootstrap') < workflow.indexOf('npx cap add android'));
});


test('Objectives replaces the automatic daily Gem reward popup', () => {
  assert.doesNotMatch(main, /daily-reward-modal|renderDailyPopup|claimDailyReward/);
  assert.match(main, /ensureObjectives/);
  assert.match(main, /claimObjectiveReward/);
});

test('failed bootstrap downloads show a dedicated failure dialog with retry and exit actions', () => {
  assert.match(bootstrap, /function showFailure\(error, retryAction = 'download'\)/);
  assert.match(bootstrap, /setLocalizedText\(\$\('#failure-title'\), 'DOWNLOAD NOT COMPLETED'\)/);
  assert.match(bootstrap, /\$\('#failure-message'\)\.textContent/);
  assert.match(bootstrap, /\$\('#failure-dialog'\)\.classList\.remove\('hidden'\)/);
  assert.match(bootstrap, /\$\('#error-retry'\)\.addEventListener\('click',[\s\S]*?failureRetryAction === 'check'[\s\S]*?prepareDownload\(\)[\s\S]*?downloadResources\(\)/);
  assert.match(bootstrap, /\$\('#dismiss-failure'\)\.addEventListener\('click',[\s\S]*?Capacitor\.isNativePlatform\(\)[\s\S]*?App\.exitApp\(\)/);
  assert.match(bootstrap, /catch\s*\(error\)\s*\{\s*showFailure\(error, 'download'\);\s*\}/);
  assert.match(bootstrap, /showFailure\(error, 'check'\)/);
});

test('Android APK build uses the bootstrap entrypoint instead of the full game entrypoint', async () => {
  const workflow = await readFile(new URL('../../.github/workflows/capacitor-android.yml', import.meta.url), 'utf8');
  const packageJson = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.match(workflow, /npm run build:bootstrap/);
  assert.doesNotMatch(workflow, /npm run build\s*$/m);
  assert.match(packageJson.scripts['android:debug'], /build:bootstrap/);
});


test('unsupported-environment alert is toggleable and only blocks local HTML outside Capacitor', () => {
  assert.match(main, /const UNSUPPORTED_ENVIRONMENT_ALERT_ENABLED = true/);
  assert.match(main, /const isSupportedEnvironment = Capacitor\.isNativePlatform\(\)/);
  assert.match(main, /window\.location\.protocol === 'http:'/);
  assert.match(main, /window\.location\.protocol === 'https:'/);
  assert.match(main, /if \(UNSUPPORTED_ENVIRONMENT_ALERT_ENABLED && !isSupportedEnvironment\)/);
  assert.match(main, /Unsupported environment/);
  assert.match(main, /throw new Error\(message\)/);
  assert.ok(main.indexOf('if (UNSUPPORTED_ENVIRONMENT_ALERT_ENABLED && !isSupportedEnvironment)') < main.indexOf('async function boot()'));
});

test('main entrypoint imports registerPlugin before registering BundleUpdater', () => {
  assert.match(main, /import \{ Capacitor, registerPlugin \} from ['"]@capacitor\/core['"]/);
  assert.match(main, /const BundleUpdater = registerPlugin\('BundleUpdater'\)/);
});

test('native profile restore has a timeout so first-time setup cannot hang', () => {
  assert.match(launcher, /Promise\.race\(\[/);
  assert.match(launcher, /setTimeout\(\(\) => resolve\(null\), 1500\)/);
});

test('main HTML profile is persisted natively and restored before game setup', async () => {
  const native = await readFile(new URL('../native/android/SharedAudioPlugin.java', import.meta.url), 'utf8');
  assert.match(launcher, /const nativeRestore = restoreNativeLauncherProfile\(\)/);
  assert.doesNotMatch(launcher, /await restoreNativeLauncherProfile\(\)/);
  assert.match(launcher, /nativeRestore\.then\(\(\) =>/);
  assert.ok(launcher.indexOf("nameInput.addEventListener('input'") < launcher.indexOf('nativeRestore.then('));
  assert.match(launcher, /SharedAudio\.getLauncherProfile\(\)/);
  assert.match(launcher, /localStorage\.setItem\(STORAGE_KEY, serialized\)/);
  assert.match(launcher, /Promise\.resolve\(\)\.then\(\(\) => SharedAudio\.setLauncherProfile/);
  assert.doesNotMatch(launcher.slice(launcher.indexOf('const formSubmission')), /await SharedAudio\.setLauncherProfile/);
  assert.match(native, /putString\("launcherProfile"/);
  assert.match(native, /getString\("launcherProfile"/);
});


test('profile pictures are stored separately from localStorage and selection auto-saves', () => {
  assert.match(launcher, /const PROFILE_PICTURE_REF = 'indexeddb:profile-picture'/);
  assert.match(launcher, /indexedDB\.open\(PROFILE_IMAGE_DB, 1\)/);
  assert.match(launcher, /await writeProfileImage\(changes\.profilePicture\)/);
  assert.match(launcher, /Keep large binary data out of localStorage and Android SharedPreferences/);
  assert.match(profileInteractions, /getLauncherProfilePicture\(\)/);
  assert.match(profileInteractions, /Profile picture saved/);
  assert.match(profileInteractions, /profilePicture: dataUrl/);
});

test('developer Files button opens private app storage explorer instead of Android file sharing', async () => {
  const native = await readFile(new URL('../native/android/SharedAudioPlugin.java', import.meta.url), 'utf8');
  assert.match(html, /id="dev-files-section"/);
  assert.match(html, /id="dev-files-open"/);
  assert.doesNotMatch(html, /id="dev-files-export"/);
  assert.match(developerConsole, /createDevFileExplorer/);
  assert.match(fileExplorer, /Preferences\/settings\.json/);
  assert.match(fileExplorer, /Saves\//);
  assert.match(fileExplorer, /Backups\//);
  assert.match(fileExplorer, /Account identity and setup state are protected/);
  assert.doesNotMatch(native, /writeSharedFile\(PluginCall call\)/);
});

test('delegated gameplay actions install exactly one document click listener', () => {
  assert.equal((gameplayInteractions.match(/document\.addEventListener\('click'/g) || []).length, 1);
  assert.doesNotMatch(gameplayInteractions, /document\.addEventListener\('click',[\s\S]*?document\.addEventListener\('click'/);
});

test('native game layout applies the bottom system inset only once', async () => {
  const styles = readStyles();
  const bootstrapStyles = await readFile(new URL('../bootstrap/bootstrap.css', import.meta.url), 'utf8');
  const appRule = styles.match(/#app\{[^}]*\}/)?.[0] || '';
  const navRule = styles.match(/\.bottom-nav\{[^}]*\}/)?.[0] || '';
  assert.doesNotMatch(appRule, /padding-bottom:[^;}]*safe-area-inset-bottom/);
  assert.match(navRule, /height:calc\(68px \+ env\(safe-area-inset-bottom/);
  assert.match(navRule, /padding:[^;]*env\(safe-area-inset-bottom/);
  assert.match(bootstrapStyles, /env\(safe-area-inset-top/);
  assert.match(bootstrapStyles, /env\(safe-area-inset-bottom/);
});

test('game startup exposes the actual local engine error and a retry action', () => {
  assert.match(resourceUpdates, /function showStartupFailure\(error\)/);
  assert.match(resourceUpdates, /startup-error-detail/);
  assert.match(resourceUpdates, /startup-retry/);
  assert.match(main, /boot\(\)\.catch\(error\s*=>/);
  assert.match(main, /startupDiagnostics\.capture\('boot\.catch', error\)/);
  assert.match(main, /showStartupFailure\(error\)/);
});

test('settings controls are delegated to the dedicated settings interactions module', () => {
  assert.match(main, /setupSettingsInteractions\(/);
  assert.match(settingsInteractions, /languageSelect\.addEventListener\('change'/);
  assert.match(settingsInteractions, /data-reduced-motion|reduced-motion/);
  assert.match(settingsInteractions, /setupSettingsCategories\(document, t, setupResourceStorage, renderCategoryMenu\)/);
  assert.match(settingsInteractions, /getPixi\(\)\?\.ticker/);
});

test('profile editor behavior lives in its own interaction module', async () => {
  assert.match(main, /createProfileInteractions\(/);
  const profileView = await readFile(new URL('../src/ui/react/screen-views.js', import.meta.url), 'utf8');
  assert.match(profileView, /profile-picture-input/);
  assert.match(profileInteractions, /10 \* 1024 \* 1024/);
  assert.match(profileInteractions, /MAX_PROFILE_DATA_URL_CHARS/);
  assert.match(profileInteractions, /canvas.toDataURL\('image\/webp'/);
  assert.match(profileInteractions, /updateLauncherProfile\(/);
  assert.match(profileView, /data-profile-avatar/);
  assert.match(profileView, /data-profile-banner/);
});

test('core game controls initialize before optional services and graphics', () => {
  const boot = main.slice(main.indexOf('async function boot()'), main.indexOf('\nboot().catch'));
  assert.ok(boot.indexOf('bindGameplayInteractions({') < boot.indexOf('startOptionalServices({'));
  assert.ok(boot.indexOf('startGameLoop({') < boot.indexOf('startOptionalServices({'));
  assert.ok(boot.indexOf('bindShellInteractions({') < boot.indexOf('startOptionalServices({'));
  assert.match(shellInteractions, /\$\('#open-developer'\)/);
  assert.match(optionalServices, /setupStage\(\)\.catch/);
  assert.match(optionalServices, /setupWebPlaySync\(\)\.catch/);
  assert.match(optionalServices, /setupExtraManagers\(\{ persist, setPage, onSaveSlots, onMusicTracks \}\)\.catch/);
  assert.doesNotMatch(optionalServices, /await setupStage\(\)|await setupWebPlaySync\(\)|await setupExtraManagers\(/);

});

test('save reset actions live in Save Slots and use an in-app confirmation dialog', async () => {
  const extra = await readFile(new URL('../src/core/extra-managers.js', import.meta.url), 'utf8');
  const native = await readFile(new URL('../native/android/SharedAudioPlugin.java', import.meta.url), 'utf8');
  const settings = html.slice(html.indexOf('<section class="settings-screen'), html.indexOf('<section class="about-screen'));
  assert.match(html, /id="reset-save"/);
  assert.match(html, /id="full-app-reset"/);
  assert.doesNotMatch(settings, /id="reset-save"/);
  assert.match(extra, /confirm\(t\('Reset the active save slot\?/);
  assert.match(extra, /confirm\(t\('Reset everything\?/);
  assert.match(extra, /await resetDatabase\(\)/);
  assert.match(extra, /SharedAudio\.openAppInfo\(\)/);
  assert.match(native, /Settings\.ACTION_APPLICATION_DETAILS_SETTINGS/);
  assert.match(native, /package:\" \+ getContext\(\)\.getPackageName\(\)/);
  assert.doesNotMatch(main, /full-app-reset|confirm\('FULL APP RESET/);
});

test('OTA manifest timeouts cover response body parsing and abort stalled requests', () => {
  assert.match(resourceUpdates, /controller\.abort\(\)/);
  assert.match(resourceUpdates, /timed out after 32 seconds/);
  assert.match(resourceUpdates, /await response\.json\(\)/);
  assert.match(resourceUpdates, /error\?\.name === 'AbortError'/);
  assert.match(resourceUpdates, /installed game remains available/);
  assert.match(resourceUpdates, /Native updater status check timed out/);
});

test('first-launch bootstrap bounds native status and the complete manifest request', () => {
  assert.match(bootstrap, /withTimeout\(BundleUpdater\.getStatus\(\), 5000, 'Native updater status check'\)/);
  assert.match(bootstrap, /Manifest request or JSON parsing timed out after 32 seconds/);
  assert.match(bootstrap, /BundleUpdater\.getManifest\(\)/);
  assert.match(bootstrap, /data\.sha256/);
  assert.doesNotMatch(bootstrap, /fetch\(MANIFEST_URL/);
  assert.match(bootstrap, /showFailure\(error, 'check'\)/);
  assert.match(bootstrap, /failureRetryAction === 'check'/);
});


test('first-launch setup is a viewport-contained three-step profile, slot and start flow', async () => {
  const slots = await readFile(new URL('../src/database/save-slots.js', import.meta.url), 'utf8');
  const styles = readStyles();
  assert.match(launcher, /showStep\(1\)/);
  assert.match(launcher, /showStep\(2\)/);
  assert.match(launcher, /showStep\(3\)/);
  assert.match(launcher, /listSaveSlots\(\{ createDefault: false \}\)/);
  assert.match(launcher, /createSaveSlot\(name\)/);
  assert.match(launcher, /duplicateSaveSlot\(id, name\)/);
  assert.match(launcher, /exportSaveSlot\(id\)/);
  assert.match(launcher, /importSaveSlot\(id, await file\.text\(\)\)/);
  assert.match(launcher, /setActiveSaveSlot\(selectedSlot\)/);
  assert.match(slots, /listSaveSlots\(\{ createDefault = true \} = \{\}\)/);
  assert.match(styles, /\.first-launch\{[^}]*overflow-y:auto/);
  assert.match(styles, /\.launcher-slot-list\{[^}]*overflow-y:auto/);
});


test('first-launch setup has no live boot log panel and remains vertically scrollable', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const styles = readStyles();
  const setup = html.slice(html.indexOf('id="first-launch"'), html.indexOf('id="startup-cover"'));
  assert.doesNotMatch(setup, /launcher-debug-panel|launcher-live-logs|LIVE BOOT LOGS/);
  assert.match(styles, /\.first-launch\{[^}]*overflow-y:auto/);
  assert.match(styles, /\.launcher-card\{[^}]*max-height:none/);
});


test('More menu exposes an editable local player profile with bio and picture', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const styles = readStyles();
  assert.match(moreMenuView, /open-profile/);
  assert.match(html, /class="profile-screen hidden"/);
  assert.match(html, /id="profile-bio"/);
  assert.match(html, /id="profile-picture-input"/);
  assert.match(profileInteractions, /profilePicture: values.profilePicture || ''/);
  assert.match(launcher, /bio: String\(changes\.bio/);
  assert.match(launcher, /profilePicture = PROFILE_PICTURE_REF/);
  assert.match(launcher, /writeProfileImage\(changes\.profilePicture\)/);
  assert.match(styles, /\.profile-preview-card/);
});


test('Events entry is named Events, opens reliably and is enabled by default', async () => {
  const eventModule = await readFile(new URL('../src/core/events.js', import.meta.url), 'utf8');
  assert.ok(moreMenuView.includes('open-events'));
  assert.ok(moreMenuView.includes("'Events'"));
  assert.doesNotMatch(html, /<b>Seasonal Events<\/b>/);
  assert.ok(gameplayInteractions.includes("event.target.closest('#open-events')"));
  assert.ok(gameplayInteractions.includes("setPage('events')"));
  assert.ok(navigation.includes("const targetScreen = $('.' + next + '-screen')"));
  assert.ok(eventModule.includes("version: 2, enabled: true, seasonalEvent: 'auto', effectsEnabled: true"));
  assert.ok(eventModule.includes("if (raw && Number(raw.version || 1) < 2)"));
  assert.ok(eventModule.includes("stored.enabled = true"));
  assert.ok(eventModule.includes("effectsEnabled: typeof stored.effectsEnabled === 'boolean' ? stored.effectsEnabled : true"));
});


test('seasonal effects stay lightweight and My Profile leads the More menu', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const styles = readStyles();
  const seasonalExperience = await readFile(new URL('../src/ui/seasonal-experience.js', import.meta.url), 'utf8');
  const profileIndex = moreMenuView.indexOf('open-profile');
  const eventsIndex = moreMenuView.indexOf('open-events');
  assert.ok(profileIndex >= 0 && eventsIndex >= 0 && profileIndex < eventsIndex);
  assert.match(seasonalExperience, /const particleCount\s*=\s*theme\s*===\s*'winter'\s*\?\s*38/);
  assert.match(seasonalExperience, /document\.createDocumentFragment\(\)/);
  assert.match(seasonalExperience, /--snow-drift/);
  assert.match(seasonalExperience, /winter-snow-cap--corner/);
  assert.match(seasonalExperience, /const frostedSurfaces = '\.bottom-nav/);
  assert.doesNotMatch(seasonalExperience, /frostedSurfaces = '[^']*\.topbar/);
  assert.match(seasonalExperience, /team-slot-action/);
  assert.doesNotMatch(seasonalExperience, /frostedSurfaces = '[^']*\.more-action/);
  assert.match(seasonalExperience, /frostedSurfaces = '[^']*\.settings-group/);
  assert.match(styles, /body\[data-season=winter\] \.more-screen > \.settings-group \{\s*position: relative/);
  assert.match(styles, /\.seasonal-effects\{[^}]*contain:strict/);
  assert.match(styles, /body\[data-season=winter\] \.seasonal-effects \{\s*z-index: 6/);
  assert.match(styles, /\.winter-snow-cap--top/);
  assert.match(styles, /\.winter-snow-cap--corner/);
  assert.match(styles, /body\[data-season=winter\] \.winter-snow-cap--top/);
  assert.match(styles, /body\[data-season=winter\] \.winter-snow-cap--corner/);
  assert.match(styles, /body\[data-season=winter\] \.seasonal-particle \{\s*animation: none/);
  assert.match(styles, /\.seasonal-particle\{[^}]*animation:seasonal-fall 22s linear infinite/);
  assert.doesNotMatch(styles, /\.seasonal-particle\{[^}]*filter:/);
});


test('More menu actions use distinct icons from each other and the main navigation', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const icons = await readFile(new URL('../src/ui/icons.js', import.meta.url), 'utf8');
  const moreIcons = [...moreMenuView.matchAll(/^\s*(?:\['[^']+'|\[null), '([^']+)',/gm)].map(match => match[1]);
  const navStart = html.indexOf('<nav class="bottom-nav"');
  const navEnd = html.indexOf('</nav>', navStart);
  const nav = html.slice(navStart, navEnd);
  const navIcons = [...nav.matchAll(/data-icon="([^"]+)"/g)].map(match => match[1]);
  assert.equal(moreIcons.length, 15);
  assert.equal(new Set(moreIcons).size, moreIcons.length);
  assert.ok(moreIcons.every(name => !navIcons.includes(name)), 'More menu icons must remain distinct from primary navigation icons');
  for (const name of moreIcons) assert.ok(icons.includes("'" + name + "':") || icons.includes(name + ":"));
  for (const name of ['chart','calendar-days','folder-archive','audio-lines','info','terminal','scale','brain','history','bell']) assert.ok(icons.includes(name));
});


test('every Android APK and downloadable resource bundle embeds commit and build-number metadata', async () => {
  const apkWorkflow = await readFile(new URL('../../.github/workflows/capacitor-android.yml', import.meta.url), 'utf8');
  const webWorkflow = await readFile(new URL('../../.github/workflows/web-play-publish.yml', import.meta.url), 'utf8');
  const publisher = await readFile(new URL('../scripts/publish-web-bundle.mjs', import.meta.url), 'utf8');
  const nativeInstaller = await readFile(new URL('../scripts/install-native-updater.mjs', import.meta.url), 'utf8');
  assert.match(apkWorkflow, /"buildNumber":%s/);
  assert.match(apkWorkflow, /"commit":"%s"/);
  assert.match(apkWorkflow, /COMMIT_SHA:\s*\$\{\{ github\.sha \}\}/);
  assert.match(apkWorkflow, /dist\/build-meta\.json/);
  assert.ok(nativeInstaller.includes("const versionCode = Math.max(1, Number(process.env.GITHUB_RUN_NUMBER) || 1);"));
  assert.ok(nativeInstaller.includes("'versionCode ' + versionCode"));
  assert.match(apkWorkflow, /build-\$\{BUILD_NUMBER\}-\$\{SHORT_SHA\}/);
  assert.match(apkWorkflow, /Build number: \$\{BUILD_NUMBER\}\. Commit: \$\{COMMIT_SHA\}/);
  assert.ok(apkWorkflow.indexOf('dist/build-meta.json') < apkWorkflow.indexOf('npx cap sync android'));
  assert.match(webWorkflow, /"buildNumber":%s/);
  assert.match(webWorkflow, /"commit":"%s"/);
  assert.match(webWorkflow, /COMMIT_SHA:\s*\$\{\{ github\.sha \}\}/);
  assert.match(publisher, /buildMetaPath/);
  assert.match(publisher, /buildMeta\.buildNumber/);
  assert.match(publisher, /buildMeta\.commit/);
  assert.match(publisher, /  buildNumber,/);
  assert.match(publisher, /  commit,/);
});


test('settings can inspect and remove only outdated OTA bundles while protecting current and rollback resources', async () => {
  const native = await readFile(new URL('../native/android/BundleUpdaterPlugin.java', import.meta.url), 'utf8');
  const activity = await readFile(new URL('../native/android/MainActivity.java', import.meta.url), 'utf8');
  const connection = await readFile(new URL('../src/database/connection.js', import.meta.url), 'utf8');
  const settings = html.slice(html.indexOf('<section class="settings-screen'), html.indexOf('<section class="about-screen'));
  assert.match(settings, /id="resource-storage-summary"/);
  assert.match(settings, /id="resource-storage-list"/);
  assert.match(settings, /id="resource-storage-removable"/);
  assert.match(settings, /id="delete-game-resources"/);
  assert.match(settings, /id="reset-downloaded-resources"/);
  assert.match(settings, /Remove every downloaded game bundle and return to the built-in bootstrap/i);
  assert.match(settings, /id="reset-downloaded-resources">[\s\S]*?DELETE ALL<\/button>/);
  assert.match(settings, /current game version and its rollback safety copy are protected/i);
  assert.match(resourceCleanup, /const getResourceStorage = \(\) => isWindowsRuntime\(\) \? invokeWindows\('get_resource_storage'\) : BundleUpdater\.getResourceStorage\(\)/);
  assert.match(resourceCleanup, /supportsResourceStorage/);
  assert.match(resourceCleanup, /BundleUpdater\.clearResources\(\)/);
  assert.match(resourceCleanup, /reset-downloaded-resources/);
  assert.match(resourceCleanup, /This removes every downloaded game bundle and returns the app to its built-in bootstrap/);
  assert.match(resourceCleanup, /This removes every downloaded game bundle and returns the app to its built-in bootstrap/);
  assert.match(resourceCleanup, /await confirmResourceAction\(/);
  assert.match(resourceCleanup, /button\.textContent = t\('DELETE ALL'\)/);
  assert.match(resourceCleanup, /formatSize\(removableBytes\)/);
  assert.match(resourceCleanup, /setupResourceStorage/);
  assert.match(main, /setupResourceStorage/);
  assert.match(native, /public void getResourceStorage\(PluginCall call\)/);
  assert.match(native, /public void deletePastResources\(PluginCall call\)/);
  assert.match(native, /public void clearResources\(PluginCall call\)/);
  assert.match(native, /finishAndRemoveTask\(\)/);
  assert.match(native, /put\("nextLaunch", "bootstrap"\)/);
  assert.match(native, /name\.equals\(active\)/);
  assert.match(native, /name\.equals\(previous\)/);
  assert.match(native, /name\.equals\(active\) \|\| name\.equals\(previous\) \|\| name\.equals\(newestPastVersion\)/);
  assert.match(native, /findNewestPastVersion\(File\[\] entries, String activeVersion\)/);
  assert.match(native, /Newest past version · kept as a safety copy/);
  assert.match(native, /removableMegabytes/);
  assert.match(native, /deletedMegabytes/);
  assert.match(native, /directorySize\(entry\)/);
  assert.match(activity, /recoverInterruptedUpdate\(\)/);
  assert.match(connection, /createObjectStore\('slots'\)/);
  assert.match(connection, /createObjectStore\('appMeta'\)/);
  assert.equal(native.slice(native.indexOf('public void deletePastResources'), native.indexOf('public void clearResources')).includes('deleteDatabase('), false);
  assert.equal(native.slice(native.indexOf('public void deletePastResources'), native.indexOf('public void clearResources')).includes('launcherProfile'), false);
});

test('Android back uses a native page stack and confirms before exiting Home', () => {
  assert.match(main, /let currentPage = 'home'/);
  assert.match(main, /function setupAndroidBackNavigation\(\)/);
  assert.match(navigation, /const nativePageStack = \[getCurrentPage\(\)\]/);
  assert.match(navigation, /await App\.addListener\('backButton'/);
  assert.match(navigation, /nativePageStack\.pop\(\)/);
  assert.match(navigation, /history\.pushState\(pageState/);
  assert.match(navigation, /window\.addEventListener\('popstate'/);
  assert.match(navigation, /setPage\(target, \{ fromHistory: true \}\)/);
  assert.match(navigation, /window\.confirm\('Do you want to exit\?'\)/);
  assert.match(navigation, /await App\.exitApp\(\)/);
  assert.doesNotMatch(navigation, /history\.back\(\)/);
  assert.match(main, /setupAndroidBackNavigation\(\)/);
});

test('Tech Point compact formatting covers every supported magnitude and disables cleanly', async () => {
  const formatting = await readFile(new URL('../src/ui/formatting.js', import.meta.url), 'utf8');
  assert.match(formatting, /\[1e12, 'T'\]/);
  assert.match(formatting, /\[1e15, 'Qa'\]/);
  assert.match(formatting, /\[1e18, 'Qi'\]/);
  assert.match(formatting, /\[1e36, 'Ud'\]/);
  assert.match(formatting, /\[1e39, 'Dd'\]/);
  assert.match(formatting, /\[1e42, 'Td'\]/);
  assert.match(formatting, /\[1e45, 'Qad'\]/);
  assert.match(formatting, /\[1e48, 'Qid'\]/);
  assert.match(formatting, /\[1e51, 'Sxd'\]/);
  assert.match(formatting, /\[1e54, 'Spd'\]/);
  assert.match(formatting, /\[1e57, 'Ocd'\]/);
  assert.match(formatting, /\[1e60, 'Nod'\]/);
  assert.match(formatting, /\[1e63, 'Vgn'\]/);
  assert.match(formatting, /NUMBER_SUFFIXES\.find/);
  assert.match(formatting, /settings\?\.compact && n >= 1e3/);
  assert.match(animations, /isTPCounterAnimating: \(\) => tpCounterAnimating/);
  assert.match(gameRenderer, /animateTPCount\(state\.points\)/);
});

test('home Tech Point balance reserves flexible space and adapts long-number text instead of truncating', async () => {
  const styles = readStyles();
  assert.match(styles, /\.balance-card>div:first-child\{min-width:0;flex:1\}/);
  assert.match(styles, /\.balance-card h1\{[^}]*white-space:nowrap[^}]*overflow:visible[^}]*text-overflow:clip/);
  assert.match(styles, /\.balance-card h1\{[^}]*font-size:clamp\(20px,5\.2vw,28px\)/);
  assert.match(styles, /\.balance-card h1\{[^}]*letter-spacing:-\.8px/);
});


test('More menu opens a rendered Markdown changelog', async () => {
  const changelog = await readFile(new URL('../src/content/CHANGELOG.md', import.meta.url), 'utf8');
  const parser = await readFile(new URL('../src/core/markdown.js', import.meta.url), 'utf8');
  assert.match(moreMenuView, /open-changelog/);
  assert.match(moreMenuView, /'changelog'/);
  assert.match(html, /class="changelog-screen hidden"/);
  assert.match(navigation, /if \(next === 'changelog'\) renderChangelog\(\)/);
  assert.match(navigation, /\.changelog-screen/);
  assert.match(main, /CHANGELOG from '.\/content\/CHANGELOG\.md\?raw'/);
  assert.match(parser, /export function parseMarkdown/);
  assert.match(changelog, /## Build history/);
  assert.match(changelog, /Older entries are kept as a feature archive/);
  assert.ok(changelog.includes('You can view more in [the commits]'));
});


test('first-launch setup runs before optional WebView storage work', () => {
  const boot = main.slice(main.indexOf('async function boot()'), main.indexOf('boot().catch'));
  assert.match(gameSession, /await runFirstLaunchSetup\(\)/);
  assert.doesNotMatch(main, /clearStaleNativeServiceWorkers/);
  assert.doesNotMatch(boot, /serviceWorker|getRegistrations|caches\.keys/);
});


test('HTML startup guard reports module-load failures before the game module initializes', () => {
  assert.match(html, /window\.__TC_STARTUP_GUARD__/);
  assert.match(html, /addEventListener\('error'/);
  assert.match(html, /addEventListener\('unhandledrejection'/);
  assert.match(html, /18000/);
  assert.match(html, /launcher-startup-recovery/);
  assert.match(html, /COPY DIAGNOSTICS/);
  assert.match(html, /onerror="window\.__TC_STARTUP_GUARD__/);
});

test('launcher releases its startup guard only after first-launch controls are wired', () => {
  const showStep = launcher.indexOf("showStep(1);");
  const ready = launcher.indexOf("window.__TC_STARTUP_GUARD__?.ready();", showStep);
  const submit = launcher.indexOf("form.addEventListener('submit'");
  assert.ok(ready > showStep);
  assert.ok(ready < submit);
  assert.match(gameSession, /window\.__TC_STARTUP_GUARD__\?\.mark\('Initializing first-launch profile setup'\)/);
  assert.match(resourceUpdates, /window\.__TC_STARTUP_GUARD__\?\.fail\('Game initialization failed at '/);
  assert.match(resourceUpdates, /diagnostics\?\.currentStage/);
  assert.match(resourceUpdates, /diagnostics\?\.capture\('startup-failure-screen', error\)/);
});

test('bootstrap native metadata and resource installation cannot block the launcher forever', () => {
  assert.match(bootstrap, /withTimeout\(Promise\.resolve\(\)\.then\(\(\) => BundleUpdater\.getAppInfo\(\)\), 2500/);
  assert.match(bootstrap, /Download progress listener registration/);
  assert.match(bootstrap, /Game resource download and verification/);
  assert.match(bootstrap, /Progress listener cleanup/);
});


test('team screen shows purchased hiring slots and a separate capacity expansion control', async () => {
  const teamRenderer = await readFile(new URL('../src/ui/team-renderer.js', import.meta.url), 'utf8');
  const hired = html.indexOf('<h2>Hired employees</h2>');
  const roster = html.indexOf('id="team-roster"');
  const chill = html.indexOf('<h2>Chill slots</h2>');
  assert.ok(hired >= 0 && roster > hired && chill > roster);
  assert.match(teamRenderer, /Array\.from\(\{length:team\.slots\}/);
  assert.match(teamRenderer, /class="team-empty-slot"/);
  assert.match(teamRenderer, /class="team-empty-slot-plus"/);
  assert.match(teamRenderer, /data-team-empty-slot/);
  assert.match(teamRenderer, /getTeamSlotCapacityForRank/);
  assert.match(teamRenderer, /compareCurrency\(state\.gems,cost\)/);
  assert.match(html, /id="team-expand"/);
  assert.match(html, /id="team-capacity">0 \/ 4/);
  assert.doesNotMatch(html, /class="team-slot-action"/);
  assert.doesNotMatch(html, /id="starter-character-pack"/);
  assert.doesNotMatch(teamRenderer, /renderStarterPack/);
});

test('starter characters are granted to a new save automatically without replacing existing collection data', () => {
  assert.match(gameSession, /const loaded = loadSaveSession \? await loadSaveSession\(\)[\s\S]*?const state = loaded\.save;[\s\S]*?if \(!normalizeCollection\(state\.collection\)\.starterPackClaimed\)[\s\S]*?claimStarterCharacter\(state, 'nova'\)[\s\S]*?await persist\(\)/);
});

test('native profile restoration cannot overwrite a newer locally edited profile', () => {
  assert.match(launcher, /const nativeUpdatedAt = Number\(profile\.updatedAt \|\| profile\.createdAt \|\| 0\)/);
  assert.match(launcher, /const localUpdatedAt = Number\(localProfile\?\.updatedAt \|\| localProfile\?\.createdAt \|\| 0\)/);
  assert.match(launcher, /nativeUpdatedAt > localUpdatedAt/);
  assert.match(launcher, /Kept newer local player profile; skipped stale native restore/);
});

test('first-launch save-slot cards keep action buttons inside a responsive grid', async () => {
  const styles = readStyles();
  assert.match(styles, /\.launcher-slot-card \.save-slot-actions\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  assert.match(styles, /\.launcher-slot-card \.save-slot-actions button\{width:100%;min-width:0/);
  assert.match(styles, /overflow-wrap:anywhere/);
});

test('the IndexedDB active save slot remains authoritative after game restarts', async () => {
  const saveSlots = await readFile(new URL('../src/database/save-slots.js', import.meta.url), 'utf8');
  const saveState = await readFile(new URL('../src/database/save-state.js', import.meta.url), 'utf8');
  const runtime = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(saveSlots, /metadata\.put\(id, 'activeSlotId'\)/);
  assert.match(saveSlots, /transaction\(\['slots', 'appMeta'\], 'readwrite'\)/);
  assert.match(saveState, /metadata\.get\('activeSlotId'\)/);
  assert.match(saveState, /resolveActiveSaveSlotId\(storedActiveSlotId, slotIds\)/);
  assert.match(runtime, /initializeGameSession\(/);
  assert.match(await readFile(new URL('../src/core/game-session.js', import.meta.url), 'utf8'), /const loaded = loadSaveSession \? await loadSaveSession\(\)/);
  assert.doesNotMatch(runtime, /setActiveSaveSlot\(launcherProfile\.activeSlotId\)/);
  assert.doesNotMatch(runtime, /const launcherProfile = getLauncherProfile\(\)/);
});


test('seasonal surface ornaments use standalone SVG assets outside the seasonal controller', async () => {
  const seasonalExperience = await readFile(new URL('../src/ui/seasonal-experience.js', import.meta.url), 'utf8');
  const styles = readStyles();
  const assets = [
    'halloween.svg',
    'summer-splash.svg',
    'spring-bloom.svg',
    'autumn-harvest.svg'
  ];
  assert.match(seasonalExperience, /assets\/seasonal\//);
  assert.match(seasonalExperience, /baseUrl = '\.\/'/);
  assert.match(seasonalExperience, /seasonalAssetUrl\('halloween\.svg'\)/);
  assert.match(seasonalExperience, /seasonalAssetUrl\('summer-splash\.svg'\)/);
  assert.match(seasonalExperience, /seasonalAssetUrl\('spring-bloom\.svg'\)/);
  assert.match(seasonalExperience, /seasonalAssetUrl\('autumn-harvest\.svg'\)/);
  const shopRenderers = await readFile(new URL('../src/ui/shop-renderers.js', import.meta.url), 'utf8');
  assert.match(shopRenderers, /assets\/generators\//);
  assert.match(gameSession, /assets\/ui\/processor-core\.svg/);
  assert.match(seasonalExperience, /seasonal-surface-art/);
  assert.match(seasonalExperience, /surface\.append\(art\)/);
  assert.match(seasonalExperience, /has-seasonal-surface-art/);
  assert.match(styles, /\.has-seasonal-surface-art \{ position: relative; \}/);
  assert.match(seasonalExperience, /frostedSurfaces/);
  assert.doesNotMatch(seasonalExperience, /\.topbar/);
  assert.match(styles, /\.seasonal-surface-art\s*\{/);
  assert.match(styles, /pointer-events:\s*none/);
  for (const asset of assets) {
    const svg = await readFile(new URL('../public/assets/seasonal/' + asset, import.meta.url), 'utf8');
    assert.match(svg, /<svg[\s>]/);
    assert.match(svg, /viewBox=/);
  }
});


test('About, save slots and music studio live in Settings with matching navigation scale', async () => {
  const more = html.slice(html.indexOf('<section class="more-screen'), html.indexOf('</section>', html.indexOf('<section class="more-screen')));
  const settings = html.slice(html.indexOf('<section class="settings-screen'), html.indexOf('</section>', html.indexOf('<section class="settings-screen')));
  for (const id of ['open-about', 'open-save-slots', 'open-music-studio']) {
    assert.doesNotMatch(more, new RegExp('id="' + id + '"'));
    assert.match(settings, new RegExp('id="' + id + '"'));
  }
  assert.match(settings, /settings-navigation-group/);
  assert.match(settings, /<h3>APP MANAGEMENT<\/h3>/);
  assert.match(settings, /<h3>AUDIO<\/h3>/);
  assert.match(html, /class="about-screen hidden"[\s\S]*?data-nav="settings">‹ BACK TO SETTINGS/);
  assert.match(html, /class="slots-screen hidden"[\s\S]*?data-nav="settings">‹ BACK TO SETTINGS/);
  assert.match(html, /class="music-screen hidden"[\s\S]*?data-nav="settings">‹ BACK TO SETTINGS/);
});

test('developer menu is grouped under Settings and remains debug-build-only', async () => {
  const settings = html.slice(html.indexOf('<section class="settings-screen'), html.indexOf('</section>', html.indexOf('<section class="settings-screen')));
  const sync = await readFile(new URL('../src/core/web-play-sync.js', import.meta.url), 'utf8');
  assert.match(settings, /id="developer-settings-category"/);
  assert.match(settings, /id="open-developer"/);
  assert.match(sync, /\$\('#developer-settings-category'\)\?\.classList\.toggle\('hidden', !debug\)/);
});test('Settings keeps General visible and opens Notifications and Data & System as More-style pages', () => {
  assert.match(settingsInteractions, /setupSettingsCategories\(document, t, setupResourceStorage, renderCategoryMenu\)/);
  assert.match(settingsInteractions, /settings-category-menu/);
  assert.match(settingsInteractions, /t\('MORE SETTINGS'\)/);
  assert.match(settingsInteractions, /t\('Manage in-game alerts, reminders and quiet hours\.'\)/);
  assert.match(settingsInteractions, /t\('Review local storage, downloaded resources and system information\.'\)/);
  assert.match(settingsInteractions, /renderCategoryMenu/);
  assert.match(settingsInteractions, /import \{ mountIcons \} from '..\/ui\/icons\.js'/);
  assert.match(settingsInteractions, /mountIcons\(button\)/);
  assert.match(settingsInteractions, /BACK TO SETTINGS/);
  assert.match(html, /data-i18n="Interface language"/);
  assert.doesNotMatch(html, /<b>LANGUAGE<\/b><small>Choose the language used across the game interface\.<\/small>/);
  assert.doesNotMatch(settingsInteractions, /settings-tab-nav|role', 'tablist/);
  const styles = readStyles();
  assert.match(styles, /\.settings-category-action/);
  assert.doesNotMatch(styles, /\.settings-tab-nav/);
});




test('Notifications and Data & System settings headings and resource actions have icons', () => {
  const settingsStart = html.indexOf('<section class="settings-screen hidden">');
  const settingsEnd = html.indexOf('</section>', settingsStart);
  const settings = html.slice(settingsStart, settingsEnd);
  assert.match(settings, /settings-heading-icon" data-icon="bell"/);
  assert.match(settings, /settings-heading-icon" data-icon="database"/);
  assert.match(settings, /settings-action-icon" data-icon="refresh-cw"/);
  assert.match(settings, /settings-action-icon" data-icon="trash-2"/);
  assert.match(iconLibrary, /'refresh-cw':/);
  assert.match(iconLibrary, /'trash-2':/);
});

test('resource storage scan has a timeout and refreshes when Data & System opens', () => {
  assert.match(resourceCleanup, /STORAGE_TIMEOUT_MS = 8000/);
  assert.match(resourceCleanup, /const getResourceStorage = \(\) => isWindowsRuntime\(\) \? invokeWindows\('get_resource_storage'\) : BundleUpdater\.getResourceStorage\(\)/);
  assert.match(resourceCleanup, /supportsResourceStorage/);
  assert.match(settingsInteractions, /setupSettingsCategories\(document, t, setupResourceStorage, renderCategoryMenu\)/);
  assert.match(settingsInteractions, /definition\.id === 'system'\) onSystemOpen\?\.\(\)/);
  assert.doesNotMatch(settingsInteractions, /setupResourceStorage\?\.\(\);/);
  assert.match(resourceCleanup, /resourceStorageBoundButtons = new WeakSet/);
  assert.match(resourceCleanup, /resourceStorageBoundButtons\.has\(button\)/);
});
test('resource deletion uses the same browser confirmation popup as save resets', () => {
  assert.match(resourceCleanup, /function confirmResourceAction\(message, title\)/);
  assert.match(resourceCleanup, /window\.confirm\(title \+ '\\n\\n' \+ message\)/);
  assert.match(resourceCleanup, /confirmResourceAction\(/);
  assert.doesNotMatch(resourceCleanup, /confirmInApp|BundleUpdater\.confirmResourceDeletion/);
  const oldDataCleanup = resourceCleanup.slice(resourceCleanup.indexOf('async function deletePastResources'));
  assert.ok(oldDataCleanup.indexOf('confirmResourceAction(') < oldDataCleanup.indexOf('await withTimeout('));
});


test('team preset actions receive their injected services in gameplay interactions', () => {
  const signature = gameplayInteractions.slice(gameplayInteractions.indexOf('export function bindGameplayInteractions({'), gameplayInteractions.indexOf('}) {'));
  for (const dependency of ['getTeamPresets', 'saveTeamPreset', 'applyTeamPreset', 'renameTeamPreset', 'deleteTeamPreset']) {
    assert.match(signature, new RegExp('\\b' + dependency + '\\b'));
  }
});


test('shared Android game resources resolve the installed APK debug channel without blocking session startup', () => {
  assert.match(launcher, /export async function resolveLauncherDebugMode\(\)/);
  assert.match(launcher, /BundleUpdater\.getAppInfo\(\)/);
  assert.match(launcher, /info\?\.channel === 'debug'/);
  assert.match(launcher, /nativeDebugBuild === true/);
  assert.match(main, /void resolveLauncherDebugMode\(\);[\s\S]*?initializeGameSession/);
  assert.match(launcher, /developer-settings-category/);
  assert.match(launcher, /tc-runtime/);
  assert.match(launcher, /isWindowsDebugRuntime\(\)/);
  assert.match(launcher, /if \(isWindowsDebugRuntime\(\)\) \{[\s\S]*?nativeDebugBuild = true;[\s\S]*?revealDeveloperMenu\(\)/);
});


test('React static groups commit before legacy DOM listeners are attached', () => {
  assert.match(main, /flushSync\(\(\) => root\.render\(createElement\(ReactMarkupFragment/);
  assert.match(main, /mountStaticReactGroups\('\.settings-screen > \.settings-group'\);[\s\S]*?setupSettingsInteractions\(/);
  assert.match(main, /mountStaticReactGroups\('\.about-screen > \.settings-group'\);[\s\S]*?bindShellInteractions\(/);
});

test('Music Studio controls use stable-root event delegation across React rerenders', () => {
  assert.match(extraManagers, /const musicControls = \$\('#music-controls-react-root'\)/);
  assert.match(extraManagers, /musicControls\?\.addEventListener\('click'/);
  for (const id of ['music-play','music-next','music-previous','music-repeat','music-shuffle']) {
    assert.match(extraManagers, new RegExp("button\\.id === '" + id + "'"));
  }
  assert.doesNotMatch(extraManagers, /\$\('#music-(?:play|next|previous|repeat|shuffle)'\)\?\.addEventListener/);
});

test('temporary APK cleanup never invokes BundleUpdater from Web or Windows runtimes', () => {
  assert.match(main, /const canCleanupTemporaryApkDownloads = Capacitor\.isNativePlatform\(\)[\s\S]*?Capacitor\.getPlatform\?\.\(\) === 'android'[\s\S]*?Capacitor\.isPluginAvailable\('BundleUpdater'\)[\s\S]*?typeof BundleUpdater\.cleanupTemporaryApkDownloads === 'function'/);
  assert.match(main, /if \(canCleanupTemporaryApkDownloads\) \{[\s\S]*?BundleUpdater\.cleanupTemporaryApkDownloads\(\)/);
});

test('debug APK detection retries transient native bridge unavailability', () => {
  assert.match(launcher, /if \(!Capacitor\.isPluginAvailable\('BundleUpdater'\)\) return false/);
  assert.doesNotMatch(launcher, /if \(!Capacitor\.isNativePlatform\(\) \|\| !Capacitor\.isPluginAvailable\('BundleUpdater'\)\) \{\s*nativeDebugBuild = false/);
  assert.match(launcher, /info\?\.channel === 'debug'/);
  assert.match(main, /void resolveLauncherDebugMode\(\);[\s\S]*?initializeGameSession[\s\S]*?void resolveLauncherDebugMode\(\);/);
});


test('download popup diagnostics are opt-in from the debug developer menu', async () => {
  assert.match(html, /id="dev-show-download-diagnostics"/);
  assert.match(html, /Show diagnostics in download popup/);
  assert.match(main, /RESOURCE_DIAGNOSTICS_POPUP_KEY = 'techy-clicker-show-resource-diagnostics'/);
  assert.match(main, /isResourceDiagnosticsPopupEnabled\(\)/);
  assert.match(main, /resourceDiagnosticsToggle\.addEventListener\('change'/);
  assert.match(main, /debugEnabled: isResourceDiagnosticsPopupEnabled\(\)/);
  assert.match(main, /isLauncherDebugEnabled\(\) && localStorage\.getItem\(RESOURCE_DIAGNOSTICS_POPUP_KEY\) === 'true'/);
});


test('Nimmy tutorial stays above navigation and within the safe mobile viewport', () => {
  const styles = readStyles();
  assert.match(styles, /\.nimmy-tutorial-layer\{z-index:1402\}/);
  assert.match(styles, /\.nimmy-tutorial-arrow\{z-index:1403\}/);
  assert.match(styles, /\.nimmy-tutorial-dialog\{[\s\S]*?bottom:calc\(78px \+ env\(safe-area-inset-bottom,0px\)\)[\s\S]*?max-height:min\(56dvh,calc\(100dvh[\s\S]*?overflow-y:auto[\s\S]*?-webkit-overflow-scrolling:touch/);
  assert.match(styles, /\.nimmy-tutorial-actions\{flex-wrap:wrap\}/);
  assert.match(styles, /@media\(max-height:520px\)[\s\S]*?\.nimmy-tutorial-dialog\{[\s\S]*?max-height:calc\(100dvh/);
});

test('all mobile popup and guide dialogs stay inside the visible WebView and remain scrollable', () => {
  const styles = readStyles();
  assert.match(styles, /\[role="dialog"\], \.modal, \.dialog, \.popup, \.confirm-dialog[\s\S]*?max-height: calc\(100dvh/);
  for (const selector of ['.context-help-dialog', '.daily-reward-backdrop', '.resource-update-backdrop', '.wish-reveal-backdrop']) {
    assert.ok(styles.includes(selector), selector + ' receives viewport-safe popup sizing');
  }
  assert.match(styles, /\.nimmy-tutorial-dialog[\s\S]*?max-height: min\(48dvh, 420px\)[\s\S]*?overflow-y: auto/);
  assert.match(styles, /-webkit-overflow-scrolling: touch/);
  assert.match(styles, /\.context-help-sheet\s*\{[^}]*box-sizing:\s*border-box;[^}]*width:\s*min\(100%,\s*560px\)/);
  assert.match(styles, /\.context-help-content\s*\{[^}]*overflow-wrap:\s*anywhere/);
});


test('context help and first-launch cards use the real viewport width and stay horizontally centered', () => {
  const styles = readStyles();
  assert.match(styles, /\.context-help-dialog\s*\{[^}]*inset-inline:\s*0;[^}]*width:\s*auto;[^}]*padding-inline:[^}]*safe-area-inset-left[^}]*safe-area-inset-right/);
  assert.match(styles, /\.context-help-sheet\s*\{[^}]*width:\s*min\(100%,\s*560px\)[^}]*margin-inline:\s*auto/);
  assert.match(styles, /\.first-launch\s*\{[^}]*inset-inline:\s*0;[^}]*width:\s*auto;[^}]*safe-area-inset-left[^}]*safe-area-inset-right/);
  assert.match(styles, /\.launcher-card\s*\{[^}]*width:\s*min\(100%,\s*520px\)[^}]*margin-left:\s*auto;[^}]*margin-right:\s*auto/);
});

test('shared dialog sizing rules do not cap full-screen overlay width', () => {
  const styles = readStyles();
  const sharedDialogRule = styles.match(/\[role="dialog"\],\s*\.modal,\s*\.dialog,\s*\.popup,\s*\.confirm-dialog\s*\{([^}]*)\}/);
  assert.ok(sharedDialogRule, 'shared dialog sizing rule should remain present');
  const declarations = sharedDialogRule[1].split(';').map((declaration) => declaration.trim()).filter(Boolean);
  const propertyNames = declarations.map((declaration) => declaration.split(':', 1)[0].trim());
  assert.ok(propertyNames.includes('max-height'));
  assert.ok(propertyNames.includes('min-width'));
  assert.ok(!propertyNames.includes('width'));
  assert.ok(!propertyNames.includes('max-width'));
  assert.match(styles, /\.first-launch\s*\{[^}]*inset-inline:\s*0/);
  assert.match(styles, /\.context-help-dialog\s*\{[^}]*inset-inline:\s*0/);
});


test('returning installs never flash first-run setup while save data is detected', () => {
  assert.match(html, /id="first-launch" class="first-launch is-hidden"[^>]*aria-hidden="true"/);
  assert.match(launcher, /overlay\.classList\.add\('is-hidden'\)/);
  assert.match(launcher, /listSaveSlots\(\{ createDefault: false \}\)/);
  assert.match(launcher, /if \(existingSlots\.length\)/);
  assert.match(launcher, /overlay\.classList\.remove\('is-hidden'\)/);
  assert.match(launcher, /Existing save detected; restored launcher profile without showing first-run setup/);
});

test('published Web Play builds are recorded by build number and app version', async () => {
  const workflow = await readFile(new URL('../../.github/workflows/web-play-publish.yml', import.meta.url), 'utf8');
  const recorder = await readFile(new URL('../scripts/update-changelog-build.mjs', import.meta.url), 'utf8');
  assert.match(workflow, /Add this build to the player changelog/);
  assert.match(workflow, /record-build-changelog/);
  assert.match(workflow, /git push/);
  for (const field of ['BUILD_NUMBER', 'APP_VERSION', 'RESOURCE_VERSION', 'BUILD_ID', 'COMMIT_SHA']) {
    assert.ok(recorder.includes(field), 'recorder should include ' + field);
  }
  assert.match(recorder, /You can view more in \[the commits\]/);
});


test('resource bundle version follows the Web Play build number and APK metadata uses the published bundle version', async () => {
  const webWorkflow = await readFile(new URL('../../.github/workflows/web-play-publish.yml', import.meta.url), 'utf8');
  const androidWorkflow = await readFile(new URL('../../.github/workflows/capacitor-android.yml', import.meta.url), 'utf8');
  assert.match(webWorkflow, /RESOURCE_VERSION="1\.0\.\$\{BUILD_NUMBER\}"/);
  assert.match(webWorkflow, /UPDATE_VERSION="1\.0\.\$\{BUILD_NUMBER\}"/);
  assert.match(webWorkflow, /expectedResourceVersion="1\.0\."\+process\.env\.BUILD_NUMBER/);
  assert.match(androidWorkflow, /releases\/download\/debug-latest\/manifest\.json/);
  assert.match(androidWorkflow, /RESOURCE_VERSION="\$\(node -e/);
  assert.match(androidWorkflow, /m\.resourceVersion/);
  assert.doesNotMatch(androidWorkflow, /require\('\.\/game-version\.json'\)\.version/);
});


test('resource updater rejects a published manifest older than the APK bundled resource version', () => {
  assert.match(resourceUpdates, /const bundledResourceVersion = String\(BUILD_INFO\.resourceVersion \|\| ''\)\.trim\(\)/);
  assert.match(resourceUpdates, /compareVersions\(manifest\.version, bundledResourceVersion\) < 0/);
  assert.match(resourceUpdates, /older than this APK/);
});
