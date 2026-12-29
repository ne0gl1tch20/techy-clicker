// Native Bluetooth LE discovery bridge. Save payload transfer is layered on this
// transport in a follow-up so discovery never pretends to be a completed transfer.
function nativePlugin() {
  return globalThis.Capacitor?.Plugins?.NearbyBluetooth || null;
}

function windowsInvoke() {
  const invoke = globalThis.__TAURI__?.core?.invoke;
  return typeof invoke === 'function' ? invoke : null;
}

export function getBluetoothDiscoveryCapabilities() {
  const plugin = nativePlugin();
  const windows = !!windowsInvoke();
  const androidAvailable = !!plugin?.startDiscovery && !!plugin?.stopDiscovery && !!plugin?.startAdvertising && !!plugin?.stopAdvertisingPlugin && !!plugin?.connectTransfer && !!plugin?.sendTransfer && !!plugin?.acceptTransfer && !!plugin?.rejectTransfer && !!plugin?.takeReceivedTransfer;
  return {
    native: !!plugin || windows,
    available: androidAvailable || windows,
    canSend: androidAvailable || windows,
    canReceive: androidAvailable || windows,
    windows,
    android: androidAvailable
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
  const invoke = windowsInvoke();
  if (invoke) {
    let stopped = false;
    let timer = null;
    const scan = async () => {
      if (stopped) return;
      try { onDevices(await invoke('windows_ble_discover')); }
      catch (error) { onError(error); }
    };
    await scan();
    timer = setInterval(scan, 7000);
    return { async stop() { stopped = true; clearInterval(timer); } };
  }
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


const MAX_BLUETOOTH_TRANSFER_BYTES = 12 * 1024 * 1024;

export async function listenForBluetoothTransfer({ onOffer = () => {}, onProgress = () => {}, onComplete = () => {}, onError = () => {} } = {}) {
  const invoke = windowsInvoke();
  if (invoke) {
    const listen = globalThis.__TAURI__?.event?.listen;
    if (typeof listen !== 'function') throw new Error('Windows Bluetooth event delivery is unavailable in this app build.');
    const unlisteners = [];
    try {
      for (const [event, handler] of [
        ['transferOffer', onOffer], ['transferProgress', onProgress],
        ['transferComplete', onComplete], ['transferError', onError],
        ['transferDisconnected', () => onError(new Error('The sending device disconnected.'))]
      ]) {
        unlisteners.push(await listen(event, message => handler(message?.payload ?? message)));
      }
      await invoke('windows_ble_start_receive');
    } catch (error) {
      for (const unlisten of unlisteners) { try { unlisten?.(); } catch {} }
      throw error;
    }
    let stopped = false;
    return {
      async accept() { return invoke('windows_ble_respond', { accepted: true }); },
      async reject() { return invoke('windows_ble_respond', { accepted: false }); },
      async take() {
        const result = await invoke('windows_ble_take_received_transfer');
        if (typeof result?.payload !== 'string') throw new Error('The received Bluetooth package could not be read.');
        return result.payload;
      },
      async stop() {
        if (stopped) return;
        stopped = true;
        try { await invoke('windows_ble_stop_receive'); }
        finally { for (const unlisten of unlisteners) { try { unlisten?.(); } catch {} } }
      }
    };
  }
  const plugin = nativePlugin();
  if (!plugin?.acceptTransfer || typeof plugin.addListener !== 'function') {
    throw new Error('Bluetooth save transfer is not available in this Android app build.');
  }
  const handles = [];
  for (const [event, handler] of [
    ['transferOffer', onOffer], ['transferProgress', onProgress],
    ['transferComplete', onComplete], ['transferError', onError],
    ['transferDisconnected', () => onError(new Error('The sending device disconnected.'))]
  ]) handles.push(await plugin.addListener(event, handler));
  let stopped = false;
  return {
    async accept() { return plugin.acceptTransfer(); },
    async reject() { return plugin.rejectTransfer(); },
    async take() {
      const result = await plugin.takeReceivedTransfer();
      if (typeof result?.payload !== 'string') throw new Error('The received Bluetooth package could not be read.');
      return result.payload;
    },
    async stop() {
      if (stopped) return;
      stopped = true;
      try { await plugin.stopTransfer?.(); } finally { for (const handle of handles) handle.remove?.(); }
    }
  };
}

export async function sendBluetoothTransfer(device, payload, { onProgress = () => {} } = {}) {
  const invoke = windowsInvoke();
  if (invoke) {
    const text = typeof payload === 'string' ? payload : JSON.stringify(payload);
    const bytes = new TextEncoder().encode(text);
    if (!bytes.length || bytes.length > MAX_BLUETOOTH_TRANSFER_BYTES) {
      throw new Error('Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.');
    }
    onProgress(0);
    const listen = globalThis.__TAURI__?.event?.listen;
    let unlisten = null;
    try {
      if (typeof listen === 'function') {
        unlisten = await listen('transferProgress', event => {
          const total = Number(event?.payload?.total);
          const sent = Number(event?.payload?.sent);
          if (total > 0 && Number.isFinite(sent)) onProgress(Math.min(1, sent / total));
        });
      }
      await invoke('windows_ble_send', { deviceId: device.id, payload: text });
      onProgress(1);
    } finally {
      unlisten?.();
    }
    return;
  }
  const plugin = nativePlugin();
  if (!plugin?.connectTransfer || !plugin?.sendTransfer) throw new Error('Bluetooth save transfer is unavailable in this app build.');
  const text = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const bytes = new TextEncoder().encode(text);
  if (!bytes.length || bytes.length > MAX_BLUETOOTH_TRANSFER_BYTES) {
    throw new Error('Bluetooth save package exceeds the 12 MB transfer limit. Use Wi-Fi for larger packages.');
  }
  if (!globalThis.crypto?.subtle) throw new Error('Secure package checksums are unavailable in this browser.');
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const sha256 = [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('');
  const progressHandle = await plugin.addListener('transferProgress', event => {
    if (Number(event?.total) > 0 && Number.isFinite(Number(event?.sent))) onProgress(Math.min(1, Number(event.sent) / Number(event.total)));
  });
  try {
    await plugin.connectTransfer({ deviceId: device.id, size: bytes.length, sha256 });
    await plugin.sendTransfer({ payload: text });
    onProgress(1);
  } finally {
    progressHandle?.remove?.();
    try { await plugin.stopTransfer?.(); } catch {}
  }
}
