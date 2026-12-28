import test from 'node:test';
import assert from 'node:assert/strict';
import { createResourceCleanup } from '../src/core/resource-cleanup.js';

function makeCleanup({ Capacitor, BundleUpdater, window }) {
  return createResourceCleanup({
    $: () => null,
    Capacitor,
    BundleUpdater,
    window,
    toast: () => {}
  });
}

test('Web resource inspection skips native plugins and Tauri commands', async () => {
  let updaterCalls = 0;
  let tauriCalls = 0;
  const cleanup = makeCleanup({
    Capacitor: {
      isNativePlatform: () => false,
      getPlatform: () => 'web',
      isPluginAvailable: () => false
    },
    BundleUpdater: {
      getResourceStorage: async () => { updaterCalls++; throw new Error('must not run'); }
    },
    window: {
      location: { search: '' },
      __TAURI_INTERNALS__: {},
      __TAURI__: { core: { invoke: async () => { tauriCalls++; } } },
      setTimeout,
      clearTimeout
    }
  });

  await cleanup.refreshResourceStorage();
  assert.equal(updaterCalls, 0);
  assert.equal(tauriCalls, 0);
});

test('Android resource inspection uses BundleUpdater, never the Windows Tauri bridge', async () => {
  let updaterCalls = 0;
  let tauriCalls = 0;
  const cleanup = makeCleanup({
    Capacitor: {
      isNativePlatform: () => true,
      getPlatform: () => 'android',
      isPluginAvailable: name => name === 'BundleUpdater'
    },
    BundleUpdater: {
      getResourceStorage: async () => {
        updaterCalls++;
        return { items: [], totalBytes: 0, removableBytes: 0, cleanupBusy: false };
      }
    },
    window: {
      location: { search: '' },
      __TAURI_INTERNALS__: {},
      __TAURI__: { core: { invoke: async () => { tauriCalls++; } } },
      setTimeout,
      clearTimeout
    }
  });

  await cleanup.refreshResourceStorage();
  assert.equal(updaterCalls, 1);
  assert.equal(tauriCalls, 0);
});
