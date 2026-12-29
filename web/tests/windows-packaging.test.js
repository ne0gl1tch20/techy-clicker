import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');

test('Windows build compiles the bootstrap shell, not the full game', async () => {
  const pkg = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts['build:windows'], 'npm exec --yes --package @tauri-apps/cli@^2 -- tauri build --no-bundle');
  assert.equal(pkg.scripts['installer:windows'], 'node scripts/package-windows.mjs');
  assert.equal(pkg.scripts['package:windows'], 'npm run build:windows && npm run installer:windows');
  const config = JSON.parse(await readFile(resolve(root, 'src-tauri/tauri.conf.json'), 'utf8'));
  assert.equal(config.build.frontendDist, '../dist');
  assert.equal(config.build.beforeBuildCommand, 'npm run build:bootstrap');
  assert.equal(config.build.devUrl, 'http://localhost:5173/bootstrap/');
  assert.equal(config.app.withGlobalTauri, true);
  assert.equal(config.app.windows[0].visible, false);
  assert.equal(config.productName, 'Techy Clicker Debug');
  const capability = JSON.parse(await readFile(resolve(root, 'src-tauri/capabilities/default.json'), 'utf8'));
  assert.ok(capability.permissions.includes('core:event:allow-listen'));
  assert.ok(capability.permissions.includes('core:event:allow-unlisten'));
  assert.ok(capability.permissions.includes('core:window:default'));
  assert.ok(capability.permissions.includes('allow-windows-bootloader'), 'Windows bootloader commands must be granted by the active window capability');
  assert.deepEqual(capability.remote?.urls, ['http://localhost:5173/**', 'http://127.0.0.1:47831/**'], 'Tauri IPC capability must cover both the Vite bootstrap origin and the fixed local game-server origin');
  const permissions = await readFile(resolve(root, 'src-tauri/permissions/windows.toml'), 'utf8');
  assert.ok(permissions.includes('identifier = "allow-windows-bootloader"'));
  for (const command of ['get_resource_manifest', 'get_resource_status', 'get_resource_storage', 'delete_past_resources', 'clear_downloaded_resources', 'install_resource_bundle', 'launch_game', 'get_windows_app_stamp', 'sync_windows_notifications', 'check_windows_app_update', 'download_and_install_windows_app_update', 'open_windows_release', 'read_save_storage', 'write_save_storage', 'remove_save_storage', 'windows_ble_discover', 'windows_ble_send', 'windows_ble_start_receive', 'windows_ble_respond', 'windows_ble_take_received_transfer', 'windows_ble_stop_receive', 'windows_wifi_discover', 'windows_wifi_start_presence', 'windows_wifi_respond', 'windows_wifi_exchange', 'windows_wifi_stop_presence', 'exit_app']) assert.ok(permissions.includes('"' + command + '"'));
});

test('Rust bootloader downloads, verifies, safely extracts, caches and serves resources', async () => {
  const cargo = await readFile(resolve(root, 'src-tauri/Cargo.toml'), 'utf8');
  const rust = await readFile(resolve(root, 'src-tauri/src/lib.rs'), 'utf8');
  for (const dependency of ['reqwest', 'sha2', 'zip', 'tiny_http', 'chrono', 'open', 'tauri-plugin-single-instance']) assert.ok(cargo.includes(dependency));
  for (const command of ['get_resource_manifest', 'get_resource_status', 'get_resource_storage', 'delete_past_resources', 'clear_downloaded_resources', 'install_resource_bundle', 'launch_game', 'get_windows_app_stamp', 'sync_windows_notifications', 'check_windows_app_update', 'open_windows_release']) assert.ok(rust.includes(command));
  assert.match(rust, /Rollback safety copy/);
  assert.match(rust, /clear_downloaded_resources/);
  assert.match(rust, /resource_versions/);
  assert.match(rust, /Sha256::digest/);
  assert.match(rust, /enclosed_name/);
  assert.match(rust, /MAX_UNPACKED_BYTES/);
  assert.match(rust, /resource-current\.json/);
  assert.match(rust, /TC_BUILD_NUMBER/);
  assert.match(rust, /TC_COMMIT_SHA/);
  assert.match(rust, /download_and_install_windows_app_update/);
  assert.match(rust, /Sha256::digest\(&bytes\)/);
  assert.match(rust, /TechyClickerUpdater/);
  assert.match(rust, /Start-Process -FilePath \$InstallerPath/);
  assert.match(rust, /sync_windows_notifications/);
  assert.match(rust, /CreateToastNotifier\('TechyClicker\.Debug'\)/);
  assert.match(rust, /navigate_to_installed_game/);
  assert.match(rust, /static LOCAL_GAME_HOST: OnceLock/);
  assert.match(rust, /existing\.running\.load\(Ordering::Acquire\)/, 'resource relaunch must reuse the existing localhost server');
  assert.match(rust, /tc-resource-version=/, 'each resource version must trigger a fresh WebView navigation');
  assert.match(rust, /server_running\.store\(false, Ordering::Release\)/, 'a stopped server must be eligible for recovery');
  assert.match(rust, /window\.show\(\)/);
  assert.match(rust, /127\.0\.0\.1/);
  assert.match(cargo, /features = \[\"json\", \"rustls-tls\", \"stream\"\]/);
  assert.match(rust, /response\.chunk\(\)\.await/);
  assert.match(rust, /bytesPerSecond/);
  assert.match(rust, /total\.min\(32 \* 1024 \* 1024\)/);
});

test('Inno Setup installs only the native bootloader executable and accepts versioned output names', async () => {
  const installer = await readFile(resolve(root, 'desktop/techy-clicker.iss'), 'utf8');
  assert.match(installer, /techy-clicker-debug\.exe/);
  assert.match(installer, /OutputBaseFilename=\{#OutputBaseFilename\}/);
  assert.doesNotMatch(installer, /dist\\|index\.html|resources\\/);
  const packager = await readFile(resolve(root, 'scripts/package-windows.mjs'), 'utf8');
  assert.match(packager, /techy-clicker-windows-v\$\{version\}-build-\$\{buildNumber\}-\$\{shortSha\}/);
  assert.match(packager, /BUILD_NUMBER/);
  assert.match(packager, /COMMIT_SHA/);
  const buildScript = await readFile(resolve(root, 'src-tauri/build.rs'), 'utf8');
  assert.match(buildScript, /TC_BUILD_NUMBER/);
  assert.match(buildScript, /TC_COMMIT_SHA/);
  assert.match(buildScript, /TC_BUILD_EPOCH/);
  assert.match(packager, /OutputBaseFilename=/);
});

test('Windows workflow caches Rust compilation and publishes a uniquely named installer', async () => {
  const workflow = await readFile(resolve(root, '../.github/workflows/windows-desktop.yml'), 'utf8');
  assert.match(workflow, /Swatinem\/rust-cache/);
  assert.match(workflow, /npm ci/);
  assert.match(workflow, /npm run package:windows/);
  assert.match(workflow, /techy-clicker-windows-v.*-build-/);
  assert.match(workflow, /dist-windows\/techy-clicker-windows-\*\.exe/);
  assert.match(workflow, /gh release upload debug-latest/);
  assert.match(workflow, /COMMIT_SHA: \$\{\{ github\.sha \}\}/);
  assert.match(workflow, /github\.run_number/);
  assert.match(workflow, /techy-clicker-windows-v\$\{\{ steps\.metadata\.outputs\.version \}\}-build-/);
  assert.match(workflow, /id: metadata/);
  assert.match(workflow, /steps\.metadata\.outputs\.version/);
});

test('Windows workflow materializes the checked-in ICO before the Tauri build', async () => {
  const encodedIcon = (await readFile(resolve(root, 'src-tauri/icons/icon.ico.base64'), 'utf8')).trim();
  const icon = Buffer.from(encodedIcon, 'base64');
  assert.equal(icon.readUInt16LE(0), 0);
  assert.equal(icon.readUInt16LE(2), 1);
  assert.ok(icon.readUInt16LE(4) >= 1);
  assert.ok(icon.length > 1024);
  for (let index = 0; index < icon.readUInt16LE(4); index += 1) {
    const entry = 6 + index * 16;
    const size = icon.readUInt32LE(entry + 8);
    const offset = icon.readUInt32LE(entry + 12);
    assert.ok(offset >= 6 + icon.readUInt16LE(4) * 16);
    assert.ok(offset + size <= icon.length, 'ICO image must be fully embedded');
  }
  const workflow = await readFile(resolve(root, '../.github/workflows/windows-desktop.yml'), 'utf8');
  assert.match(workflow, /Prepare Tauri Windows application icon/);
  assert.match(workflow, /FromBase64String/);
});