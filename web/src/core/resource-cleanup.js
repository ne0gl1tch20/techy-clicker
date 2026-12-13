// Removes only downloaded game bundles. Save slots and profile storage are untouched.
export function createResourceCleanup({ $, Capacitor, BundleUpdater, window, toast }) {
async function deleteDownloadedResources() {
  const button = $('#delete-game-resources');
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('BundleUpdater')) {
    toast('Resource cleanup is available in the Android app.');
    return;
  }
  const confirmed = window.confirm(
    'Delete downloaded game resources?\n\nOnly installed game files will be removed. Your save slots, player profile and settings will stay safe. Techy Clicker will close, and the game will download its resources again the next time you open it.'
  );
  if (!confirmed) return;
  if (button) { button.disabled = true; button.textContent = 'DELETING…'; }
  try {
    await BundleUpdater.clearResources();
  } catch (error) {
    console.error('Could not delete downloaded game resources.', error);
    toast('Could not delete game resources. Your save data was not changed.');
    if (button) { button.disabled = false; button.textContent = 'DELETE RESOURCES'; }
  }
}

  return { deleteDownloadedResources };
}
