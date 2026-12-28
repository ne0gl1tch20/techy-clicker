// Browser service-worker updates and developer build metadata.
export function createWebPlaySync({
  $, Capacitor, BundleUpdater, BUILD_INFO, isDev, baseUrl, isLauncherDebugEnabled,
  getEventConfig, setDeveloperValue, refreshWebCacheStatus,
  renderDeveloperLogs, checkBundleUpdate, persist, toast,
  window, document, navigator, location
}) {
  let webRegistration = null;

async function setupWebPlaySync() {
  // Native Android builds keep developer tools available across OTA bundles,
  // even when the shared web bundle was stamped with the production 'web' channel.
  let nativeDebug = Boolean(isLauncherDebugEnabled?.());
  if(!nativeDebug && Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('BundleUpdater')) {
    try { nativeDebug = (await BundleUpdater.getAppInfo()).channel === 'debug'; } catch {}
  }
  const debug=nativeDebug||(!Capacitor.isNativePlatform()&&(BUILD_INFO.channel==='debug'||isDev));
  $('#developer-menu')?.classList.toggle('hidden', !debug);
  $('#ota-test-card')?.classList.toggle('hidden', !debug);
  $('#open-developer')?.classList.toggle('hidden', !debug);
  $('#developer-settings-category')?.classList.toggle('hidden', !debug);
  if (debug) {
    const eventConfig=getEventConfig();
    const eventToggle=$('#events-enabled'), seasonSelect=$('#seasonal-event-select'), effectsToggle=$('#seasonal-effects-enabled');
    if(eventToggle)eventToggle.checked=eventConfig.enabled;
    if(seasonSelect)seasonSelect.value=eventConfig.seasonalEvent;
    if(effectsToggle)effectsToggle.checked=eventConfig.effectsEnabled;
    setDeveloperValue('dev-app-version', BUILD_INFO.app);
    setDeveloperValue('dev-build-channel', BUILD_INFO.channel);
    let stampedBuildMeta = null;
    try {
      const metadataUrl = new URL(`${baseUrl}build-meta.json`, document.baseURI);
      const metadataResponse = await fetch(metadataUrl, { cache: 'no-store', headers: { Accept: 'application/json' } });
      if (metadataResponse.ok) stampedBuildMeta = await metadataResponse.json();
    } catch (error) {
      console.warn('Stamped build metadata could not be loaded in the developer menu.', error);
    }
    setDeveloperValue('dev-build-id', BUILD_INFO.id);
    setDeveloperValue('dev-build-number', stampedBuildMeta?.buildNumber ?? 'Unavailable');
    const displayedCommit = stampedBuildMeta?.commit || BUILD_INFO.commit;
    setDeveloperValue('dev-commit', displayedCommit === 'local' ? 'local' : String(displayedCommit).slice(0, 12));
    setDeveloperValue('dev-build-date', BUILD_INFO.date);
    setDeveloperValue('dev-pixi-version', BUILD_INFO.pixi);
    setDeveloperValue('dev-capacitor-version', BUILD_INFO.capacitor);
    setDeveloperValue('dev-db-version', BUILD_INFO.database);
    await refreshWebCacheStatus();
    renderDeveloperLogs();
    $('#ota-test-manifest')?.addEventListener('click', async () => {
      const output = $('#ota-test-status');
      output.textContent = 'Requesting manifest…';
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      try {
        let manifest;
        let source = 'GitHub Releases';
        let installedStatus = null;
        const tauriInvoke = window.__TAURI__?.core?.invoke;
        if (typeof tauriInvoke === 'function') {
          // Use Tauri's native network client to avoid WebView CORS/redirect restrictions.
          manifest = await Promise.race([
            tauriInvoke('get_resource_manifest'),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Windows manifest check timed out after 20 seconds.')), 20000))
          ]);
          installedStatus = await Promise.race([
            tauriInvoke('get_resource_status'),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Installed Windows resource status check timed out.')), 4000))
          ]);
          source = 'Windows native updater';
        } else if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('BundleUpdater')
          && typeof BundleUpdater.getManifest === 'function') {
          manifest = await Promise.race([
            BundleUpdater.getManifest(),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Releases and fallback manifest checks exceeded 20 seconds.')), 20000))
          ]);
          source = manifest.source || source;
          installedStatus = await Promise.race([
            BundleUpdater.getStatus(),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Installed resource status check timed out.')), 4000))
          ]);
        } else {
          const response = await fetch('https://github.com/ne0gl1tch20/techy-clicker/releases/download/debug-latest/manifest.json', {
            cache: 'no-store', headers: { Accept: 'application/json' }, signal: controller.signal
          });
          if (!response.ok) throw new Error('GitHub Releases HTTP ' + response.status);
          manifest = await response.json();
        }
        if (!manifest || manifest.enabled !== true || !manifest.version || !manifest.url
          || !/^[a-f0-9]{64}$/i.test(manifest.sha256 || '')) throw new Error('Release manifest is disabled or invalid.');
        let installed = 'unknown';
        let comparison = 'published';
        if (installedStatus) {
          installed = installedStatus.version && installedStatus.version !== 'builtin'
            ? installedStatus.version : (BUILD_INFO.resourceVersion || 'bundled');
          if (/^\\d+\\.\\d+\\.\\d+$/.test(installed)) {
            const compare = (left, right) => {
              const a = left.split('.').map(Number), b = right.split('.').map(Number);
              for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i] ? 1 : -1;
              return 0;
            };
            const relation = compare(manifest.version, installed);
            comparison = relation > 0 ? 'UPDATE AVAILABLE' : relation === 0 ? 'LATEST' : 'PUBLISHED VERSION IS OLDER';
          } else comparison = 'INSTALLED VERSION UNAVAILABLE';
        }
        output.textContent = 'OK · ' + source + ' · published v' + manifest.version + ' · installed v' + installed + ' · ' + comparison;
        toast('Release resource manifest checked');
      } catch (error) {
        output.textContent = 'FAILED · ' + (error.name === 'AbortError' ? 'Manifest check timed out after 10 seconds.' : (error.message || String(error)));
        console.warn('OTA manifest test failed.', error);
      } finally {
        clearTimeout(timeout);
      }
    });
    $('#ota-test-install')?.addEventListener('click', async event => {
      const button = event.currentTarget;
      const output = $('#ota-test-status');
      if (button.disabled) return;
      const originalLabel = button.textContent;
      button.disabled = true;
      button.classList.add('is-checking');
      button.setAttribute('aria-busy', 'true');
      button.textContent = 'CHECKING…';
      try {
        await checkBundleUpdate(true, message => { output.textContent = message; });
        await refreshWebCacheStatus();
      } finally {
        button.disabled = false;
        button.classList.remove('is-checking');
        button.removeAttribute('aria-busy');
        button.textContent = originalLabel;
      }
    });
  }
  if (Capacitor.isNativePlatform() || isDev || !('serviceWorker' in navigator)) {
    await refreshWebCacheStatus();
    return;
  }
  try {
    let hadController = Boolean(navigator.serviceWorker.controller);
    webRegistration = await navigator.serviceWorker.register(`${baseUrl}sw.js`, { scope: baseUrl });
    await webRegistration.update();
    await refreshWebCacheStatus();
    navigator.serviceWorker.addEventListener('controllerchange', async () => {
      if (hadController) { await persist(); location.reload(); }
      else hadController = true;
    });
    const checkForPublishedBuild = () => { if (navigator.onLine) webRegistration?.update().catch(error => console.warn('Update check failed.', error)); };
    window.addEventListener('focus', checkForPublishedBuild);
    window.addEventListener('online', checkForPublishedBuild);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForPublishedBuild(); });
    setInterval(checkForPublishedBuild, 5 * 60 * 1000);
    webRegistration.addEventListener('updatefound', () => {
      const worker = webRegistration.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) toast('Game update ready. Refreshing…');
      });
    });
  } catch (error) {
    console.warn('Web Play update service unavailable.', error);
    await refreshWebCacheStatus();
  }
}

  return { setupWebPlaySync };
}
