import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const sync = await readFile(new URL('../src/core/web-play-sync.js', import.meta.url), 'utf8');

test('Windows OTA manifest diagnostics use the native Tauri updater instead of WebView fetch', () => {
  assert.match(sync, /const tauriInvoke = window\.__TAURI__\?\.core\?\.invoke/);
  assert.match(sync, /tauriInvoke\('get_resource_manifest'\)/);
  assert.match(sync, /tauriInvoke\('get_resource_status'\)/);
  assert.match(sync, /Windows native updater/);
  assert.ok(sync.indexOf('if (typeof tauriInvoke === \'function\')') < sync.indexOf("fetch('https://github.com/ne0gl1tch20/techy-clicker/releases/download/debug-latest/manifest.json'"));
});
