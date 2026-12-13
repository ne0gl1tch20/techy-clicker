// Manages downloaded OTA bundle storage without touching saves or essential resources.
export function createResourceCleanup({ $, Capacitor, BundleUpdater, window, toast }) {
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
    if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('BundleUpdater')) {
      if (summary) summary.textContent = 'Available in the installed Android app';
      if (list) list.textContent = 'Resource storage inspection requires Android native storage access.';
      if (removable) removable.textContent = 'Removable: unavailable';
      if (deleteButton) deleteButton.disabled = true;
      return;
    }
    if (refreshButton) { refreshButton.disabled = true; refreshButton.textContent = 'CHECKING…'; }
    if (summary) summary.textContent = 'Scanning downloaded versions…';
    try {
      const storage = await BundleUpdater.getResourceStorage();
      const items = Array.isArray(storage.items) ? storage.items : [];
      const total = Number(storage.totalBytes) || 0;
      const removableBytes = Number(storage.removableBytes) || 0;
      if (summary) summary.textContent = items.length
        ? items.length + ' stored version' + (items.length === 1 ? '' : 's') + ' · ' + formatSize(total) + ' total'
        : 'No downloaded game versions found';
      if (removable) removable.textContent = 'Can free ' + formatSize(removableBytes);
      if (deleteButton) {
        deleteButton.disabled = removableBytes <= 0;
        deleteButton.textContent = removableBytes > 0 ? 'DELETE OLD DATA' : 'NOTHING TO CLEAN';
      }
      if (list) {
        list.replaceChildren();
        if (!items.length) {
          const empty = document.createElement('p');
          empty.className = 'muted';
          empty.textContent = 'No stored resource versions to display.';
          list.append(empty);
        }
        for (const item of items) {
          const row = document.createElement('div');
          row.className = 'resource-storage-item';
          const details = document.createElement('span');
          const version = document.createElement('b');
          version.textContent = 'Version ' + String(item.version || 'Unknown');
          const reason = document.createElement('small');
          reason.textContent = item.protected ? (item.reason || 'Protected resource data') : 'Old version · removable';
          details.append(version, reason);
          const size = document.createElement('span');
          size.className = 'resource-storage-size';
          size.textContent = formatSize(item.bytes);
          row.append(details, size);
          if (item.protected) {
            const tag = document.createElement('span');
            tag.className = 'status-pill';
            tag.textContent = 'KEEP';
            row.append(tag);
          }
          list.append(row);
        }
      }
    } catch (error) {
      console.error('Could not inspect downloaded resource storage.', error);
      if (summary) summary.textContent = 'Could not read resource storage';
      if (list) list.textContent = error?.message || 'Resource storage is unavailable.';
      if (removable) removable.textContent = 'Removable: unavailable';
      if (deleteButton) deleteButton.disabled = true;
    } finally {
      if (refreshButton) { refreshButton.disabled = false; refreshButton.textContent = 'REFRESH'; }
    }
  }


  async function deleteDownloadedResources() {
    const button = $('#reset-downloaded-resources');
    if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('BundleUpdater')) {
      toast('Resource cleanup is available in the installed Android app.');
      return;
    }
    const confirmed = window.confirm(
      'Delete ALL downloaded game resources and restart?\\n\\nThis removes every installed game bundle and resets the app entry point to the built-in bootstrap. Save slots, player profile, settings and imported music are stored separately and will stay untouched. The app will close. On the next launch, bootstrap will offer to download and install the game resources again.'
    );    if (!confirmed) return;
    if (button) { button.disabled = true; button.textContent = 'RESTARTING…'; }
    try {
      await BundleUpdater.clearResources();
      // The native method closes the Android Activity after resolving.
      // Keep the control disabled if the host takes a moment to exit.
    } catch (error) {
      console.error('Could not reset downloaded game resources.', error);
      toast('Could not reset game resources. Your save data was not changed.');
      if (button) { button.disabled = false; button.textContent = 'DELETE ALL'; }
    }
  }

  async function deletePastResources() {
    const button = $('#delete-game-resources');
    if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('BundleUpdater')) {
      toast('Resource cleanup is available in the Android app.');
      return;
    }
    const storage = await BundleUpdater.getResourceStorage().catch(() => null);
    const removableBytes = Number(storage?.removableBytes) || 0;
    if (!removableBytes) {
      toast('There are no old resource versions to remove.');
      await refreshResourceStorage();
      return;
    }
    const confirmed = window.confirm(
      'Delete old game resource versions?\n\nThis will remove ' + formatSize(removableBytes) +
      ' of outdated files. Your current game, rollback safety copy, save slots, player profile and settings will stay untouched.'
    );
    if (!confirmed) return;
    if (button) { button.disabled = true; button.textContent = 'CLEANING…'; }
    try {
      const result = await BundleUpdater.deletePastResources();
      toast('Removed ' + Number(result.deletedBundles || 0) + ' old version(s) · freed ' + formatSize(result.deletedBytes));
      await refreshResourceStorage();
    } catch (error) {
      console.error('Could not delete old game resources.', error);
      toast('Could not remove old resource data. Your current game is safe.');
      await refreshResourceStorage();
    }
  }

  function setupResourceStorage() {
    $('#refresh-resource-storage')?.addEventListener('click', refreshResourceStorage);
    $('#delete-game-resources')?.addEventListener('click', deletePastResources);
    $('#reset-downloaded-resources')?.addEventListener('click', deleteDownloadedResources);
    void refreshResourceStorage();
  }

  return { setupResourceStorage, refreshResourceStorage, deletePastResources, deleteDownloadedResources };
}
