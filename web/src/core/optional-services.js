// Starts optional platform services only after the core game UI and controls are live.
export function startOptionalServices({
  setupStage, emitLauncherLog, setupWebPlaySync, setupExtraManagers,
  persist, setPage, onSaveSlots, onMusicTracks, Capacitor, BundleUpdater, setupNativeUpdates,
  firstLaunchConfirmed
}) {
  // Each subsystem is isolated: a failed Pixi init, database helper, audio plugin,
  // updater or Web Play cache must not cancel the other systems or core controls.
  setupStage().catch(error => {
    console.error('Pixi stage initialization failed; game controls remain available.', error);
    emitLauncherLog('ERROR', 'Graphics initialization failed: ' + (error.message || String(error)));
  });
  setupWebPlaySync().catch(error => {
    console.warn('Web Play sync initialization failed.', error);
    emitLauncherLog('WARN', 'Web Play sync unavailable: ' + (error.message || String(error)));
  });
  setupExtraManagers({ persist, setPage, onSaveSlots, onMusicTracks }).catch(error => {
    console.error('Optional save-slot and music services failed to initialize.', error);
    emitLauncherLog('ERROR', 'Save-slot/music services failed: ' + (error.message || String(error)));
  });
  (async () => {
    const hasAndroidBundleUpdater = Capacitor.isNativePlatform()
      && Capacitor.getPlatform?.() === 'android'
      && Capacitor.isPluginAvailable('BundleUpdater')
      && typeof BundleUpdater?.markReady === 'function';
    if (hasAndroidBundleUpdater) {
      try { await BundleUpdater.markReady(); }
      catch (error) { console.warn('Could not confirm the current web bundle is ready.', error); }
    }
    await setupNativeUpdates(firstLaunchConfirmed);
  })().catch(error => {
    console.warn('Native update service initialization failed.', error);
    emitLauncherLog('WARN', 'Native update service unavailable: ' + (error.message || String(error)));
  });
}
