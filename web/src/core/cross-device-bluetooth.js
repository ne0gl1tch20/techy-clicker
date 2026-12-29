// Native Bluetooth LE discovery bridge. Save payload transfer is layered on this
// transport in a follow-up so discovery never pretends to be a completed transfer.
function nativePlugin() {
  return globalThis.Capacitor?.Plugins?.NearbyBluetooth || null;
}

export function getBluetoothDiscoveryCapabilities() {
  const plugin = nativePlugin();
  return {
    native: !!plugin,
    available: !!plugin?.startDiscovery && !!plugin?.stopDiscovery && !!plugin?.startAdvertising && !!plugin?.stopAdvertisingPlugin
  };
}

export async function discoverNearbyTechyDevices({ onDevices = () => {}, onError = () => {} } = {}) {
  const plugin = nativePlugin();
  if (!plugin?.startDiscovery) {
    throw new Error('Nearby Bluetooth discovery is available in the Android app only at this stage.');
  }
  const listeners = [];
  const addListener = async (event, handler) => {
    if (typeof plugin.addListener !== 'function') return;
    const handle = await plugin.addListener(event, handler);
    listeners.push(handle);
  };
  try {
    await addListener('devicesUpdated', event => onDevices(Array.isArray(event?.devices) ? event.devices : []));
    await addListener('discoveryError', event => onError(event));
    const result = await plugin.startDiscovery();
    onDevices(Array.isArray(result?.devices) ? result.devices : []);
  } catch (error) {
    for (const listener of listeners) listener.remove?.();
    throw error;
  }
  let stopped = false;
  return {
    async stop() {
      if (stopped) return;
      stopped = true;
      try { await plugin.stopDiscovery(); } finally {
        for (const listener of listeners) listener.remove?.();
      }
    }
  };
}

export async function startTechyBluetoothPresence({ onDevices = () => {}, onError = () => {} } = {}) {
  const plugin = nativePlugin();
  if (!plugin?.startAdvertising || !plugin?.startDiscovery) {
    throw new Error('Bluetooth nearby discovery is not available in this app build.');
  }
  await plugin.startAdvertising();
  let discovery;
  try {
    discovery = await discoverNearbyTechyDevices({ onDevices, onError });
  } catch (error) {
    try { await plugin.stopAdvertisingPlugin(); } catch {}
    throw error;
  }
  let stopped = false;
  return {
    async stop() {
      if (stopped) return;
      stopped = true;
      try { await discovery.stop(); } finally { await plugin.stopAdvertisingPlugin(); }
    }
  };
}
