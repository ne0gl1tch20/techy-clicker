import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');

test('Windows npm commands use Tauri and Inno Setup', async () => {
  const pkg = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts['dev:windows'], 'npm exec --yes --package @tauri-apps/cli@^2 -- tauri dev');
  assert.equal(pkg.scripts['build:windows'], 'npm exec --yes --package @tauri-apps/cli@^2 -- tauri build --no-bundle');
  assert.equal(pkg.scripts['installer:windows'], 'node scripts/package-windows.mjs');
  assert.equal(pkg.scripts['package:windows'], 'npm run build:windows && npm run installer:windows');
});

test('Tauri hosts the existing Vite output and keeps the browser dev server', async () => {
  const config = JSON.parse(await readFile(resolve(root, 'src-tauri/tauri.conf.json'), 'utf8'));
  assert.equal(config.build.devUrl, 'http://localhost:5173');
  assert.equal(config.build.frontendDist, '../dist');
  assert.equal(config.build.beforeBuildCommand, 'npm run build');
  assert.equal(config.bundle.active, false);
});

test('Rust desktop host and Inno Setup installer sources exist', async () => {
  const cargo = await readFile(resolve(root, 'src-tauri/Cargo.toml'), 'utf8');
  const rust = await readFile(resolve(root, 'src-tauri/src/lib.rs'), 'utf8');
  const installer = await readFile(resolve(root, 'desktop/techy-clicker.iss'), 'utf8');
  assert.match(cargo, /tauri = \{ version = "2"/);
  assert.match(rust, /tauri::Builder::default\(\)/);
  assert.match(installer, /Techy Clicker Setup/);
  assert.match(installer, /techy-clicker\.exe/);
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
    assert.ok(offset + size <= icon.length, `ICO image ${index} must be fully embedded`);
  }

  const workflow = await readFile(resolve(root, '../.github/workflows/windows-desktop.yml'), 'utf8');
  assert.match(workflow, /Prepare Tauri Windows application icon/);
  assert.match(workflow, /FromBase64String/);
  assert.match(workflow, /icon[.]ico/);
});
