import { t } from './i18n.js';
import { detectRuntimeEnvironment } from './runtime-environment.js';
// Manages downloaded OTA bundle storage without touching saves or essential resources.
export function createResourceCleanup({ $, Capacitor, BundleUpdater, window, toast }) {
  const STORAGE_TIMEOUT_MS = 8000;
  const runtimePlatform = () => detectRuntimeEnvironment({ Capacitor, window }).platform;
  const isWindowsRuntime = () => runtimePlatform() === 'windows' && typeof window.__TAURI__?.core?.invoke === 'function';
  const invokeWindows = (command, args = {}) => window.__TAURI__.core.invoke(command, args);
  const supportsAndroidResourceMethod = method => runtimePlatform() === 'android'
    && Capacitor.isNativePlatform() && Capacitor.getPlatform?.() === 'android'
    && Capacitor.isPluginAvailable('BundleUpdater') && typeof BundleUpdater?.[method] === 'function';
  const supportsResourceStorage = () => isWindowsRuntime() || supportsAndroidResourceMethod('getResourceStorage');
  const getResourceStorage = () => isWindowsRuntime() ? invokeWindows('get_resource_storage') : BundleUpdater.getResourceStorage();
  let lastKnownRemovableBytes = 0;
  const resourceStorageBoundButtons = new WeakSet();
  function confirmResourceAction(message, title) {
    // Match RESET LOCAL SAVE and RESET EVERYTHING: use the browser's native
    // JavaScript confirmation so Android WebView shows the website-address dialog.
    return window.confirm(title + '\n\n' + message);
  }

  async function withTimeout(promise) {
    let timer;
    try {
      return await Promise.race([
        Promise.resolve(promise),
        new Promise((_, reject) => { timer = window.setTimeout(() => reject(new Error(t('Resource storage scan timed out after 8 seconds. Tap REFRESH to try again.'))), STORAGE_TIMEOUT_MS); })
      ]);
    } finally {
      if (timer) window.clearTimeout(timer);
    }
  }
  const formatSize = bytes => {
    const value = Math.max(0, Number(bytes) || 0) / 1048576;
    return value.toFixed(2) + ' MB';
  };

  async function refreshResourceStorage() {
    const summary = $('#resource-storage-summary');
    const list = $('#resource-storage-list');
    const removable = $('#resource-storage-removable');
    const deleteButton = $('#delete-game-resources');
    const refreshButton = $('#refresh-resource-storage');
    if (!supportsResourceStorage()) {
      if (summary) summary.textContent = t('Available in the installed Android app');
      if (list) list.textContent = t('Resource storage inspection requires Android native storage access.');
      if (removable) removable.textContent = t('Removable: unavailable');
      lastKnownRemovableBytes = 0;
      if (deleteButton) deleteButton.disabled = true;
      return;
    }
    if (refreshButton) { refreshButton.disabled = true; refreshButton.textContent = t('CHECKING…'); }
    if (summary) summary.textContent = t('Scanning downloaded versions…');
    try {
      const storage = await withTimeout(getResourceStorage());
      const items = Array.isArray(storage.items) ? storage.items : [];
      const total = Number(storage.totalBytes) || 0;
      const removableBytes = Number(storage.removableBytes) || 0;
      const cleanupBusy = storage.cleanupBusy === true;
      lastKnownRemovableBytes = cleanupBusy ? 0 : removableBytes;
      if (summary) summary.textContent = items.length
        ? t('Stored versions: {count} · {size} total', { count: items.length, size: formatSize(total) })
        : t('No downloaded game versions found');
      if (removable) removable.textContent = cleanupBusy
        ? t('Cleanup paused while an update is running')
        : t('Can free {size}', { size: formatSize(removableBytes) });
      if (deleteButton) {
        deleteButton.disabled = cleanupBusy || removableBytes <= 0 || (!isWindowsRuntime() && !supportsAndroidResourceMethod('deletePastResources'));
        deleteButton.textContent = cleanupBusy ? t('UPDATE IN PROGRESS')
          : removableBytes > 0 ? t('DELETE OLD DATA') : t('NOTHING TO CLEAN');
      }
      if (list) {
        list.replaceChildren();
        if (!items.length) {
          const empty = document.createElement('p');
          empty.className = 'muted';
          empty.textContent = t('No stored resource versions to display.');
          list.append(empty);
        }
        for (const item of items) {
          const row = document.createElement('div');
          row.className = 'resource-storage-item';
          const details = document.createElement('span');
          const version = document.createElement('b');
          version.textContent = t('Version {version}', { version: String(item.version || t('Unknown')) });
          const reason = document.createElement('small');
          reason.textContent = item.protected ? t(item.reason || 'Protected resource data') : t('Old version · removable');
          details.append(version, reason);
          const size = document.createElement('span');
          size.className = 'resource-storage-size';
          size.textContent = formatSize(item.bytes);
          row.append(details, size);
          if (item.protected) {
            const tag = document.createElement('span');
            tag.className = 'status-pill';
            tag.textContent = t('KEEP');
            row.append(tag);
          }
          list.append(row);
        }
      }
    } catch (error) {
      console.error('Could not inspect downloaded resource storage.', error);
      if (summary) summary.textContent = t('Could not read resource storage');
      if (list) list.textContent = t(error?.message || 'Resource storage is unavailable.');
      if (removable) removable.textContent = t('Removable: unavailable');
      lastKnownRemovableBytes = 0;
      if (deleteButton) deleteButton.disabled = true;
    } finally {
      if (refreshButton) { refreshButton.disabled = false; refreshButton.textContent = t('REFRESH'); }
    }
  }


  async function deleteDownloadedResources() {
    const button = $('#reset-downloaded-resources');
    if (!isWindowsRuntime() && !supportsAndroidResourceMethod('clearResources')) {
      toast(t('Resource cleanup is available in the installed app.'));
      return;
    }
    const confirmed = await confirmResourceAction(t('This removes every downloaded game bundle and returns the app to its built-in bootstrap. Save slots, player profile, settings and imported music stay untouched. The app will close. On the next launch, you can download the game resources again.'), t('Delete all downloaded resources?'));
    if (!confirmed) return;
    if (button) { button.disabled = true; button.textContent = t('RESTARTING…'); }
    try {
      if (isWindowsRuntime()) await invokeWindows('clear_downloaded_resources');
      else await BundleUpdater.clearResources();
      // Native hosts close the app after clearing downloaded resources.
    } catch (error) {
      console.error('Could not reset downloaded game resources.', error);
      toast(t('Could not reset game resources. Your save data was not changed.'));
      if (button) { button.disabled = false; button.textContent = t('DELETE ALL'); }
    }
  }

  async function deletePastResources() {
    const button = $('#delete-game-resources');
    if (!supportsResourceStorage() || (!isWindowsRuntime() && !supportsAndroidResourceMethod('deletePastResources'))) {
      toast(t('Resource cleanup is available in the installed app.'));
      return;
    }
    const removableBytes = lastKnownRemovableBytes;
    if (!removableBytes) {
      toast(t('There are no old resource versions to remove.'));
      void refreshResourceStorage();
      return;
    }
    // Ask immediately in the click handler, before awaiting native storage I/O.
    // This preserves the browser's transient user activation for window.confirm().
    const confirmed = confirmResourceAction(t('This removes {size} of outdated files. Your current game, rollback safety copy, save slots, player profile and settings stay untouched.', { size: formatSize(removableBytes) }), t('Delete old resource versions?'));
    if (!confirmed) return;
    if (button) { button.disabled = true; button.textContent = t('CLEANING…'); }
    try {
      const storage = await withTimeout(isWindowsRuntime() ? invokeWindows('get_resource_storage') : BundleUpdater.getResourceStorage());
      if (!(Number(storage?.removableBytes) > 0)) {
        toast(t('There are no old resource versions to remove.'));
        await refreshResourceStorage();
        return;
      }
      const result = isWindowsRuntime()
        ? await invokeWindows('delete_past_resources')
        : await BundleUpdater.deletePastResources();
      toast(t('Removed {count} old version(s) · freed {size}', { count: Number(result.deletedBundles || 0), size: formatSize(result.deletedBytes) }));
      await refreshResourceStorage();
    } catch (error) {
      console.error('Could not delete old game resources.', error);
      toast(t('Could not remove old resource data. Your current game is safe.'));
      await refreshResourceStorage();
    }
  }

  function setupResourceStorage() {
    const actions = [
      ['#refresh-resource-storage', refreshResourceStorage],
      ['#delete-game-resources', deletePastResources],
      ['#reset-downloaded-resources', deleteDownloadedResources]
    ];
    let attached = false;
    for (const [selector, handler] of actions) {
      const button = $(selector);
      if (!button || resourceStorageBoundButtons.has(button)) continue;
      button.addEventListener('click', handler);
      resourceStorageBoundButtons.add(button);
      attached = true;
    }
    // The Data & System panel is detached until its category is opened.
    // Bind once it is mounted, and refresh every time the page is revisited.
    void refreshResourceStorage();
    return attached;
  }

  return { setupResourceStorage, refreshResourceStorage, deletePastResources, deleteDownloadedResources };
}
