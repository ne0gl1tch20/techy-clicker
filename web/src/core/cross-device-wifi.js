// Local Wi-Fi save transfer for Chrome/Chromium and WebRTC-capable browsers.
// Signaling codes are exchanged by the two people locally; save data travels
// directly over an encrypted WebRTC data channel and is never uploaded.
const MAX_TRANSFER_BYTES = 100 * 1024 * 1024;
const CHUNK_SIZE = 12 * 1024;
const ICE_TIMEOUT_MS = 12000;

function encodeSignal(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeSignal(code) {
  const normalized = String(code || '').trim().replace(/-/g, '+').replace(/_/g, '/');
  if (!normalized || normalized.length > 200000) throw new Error('Connection code is missing or invalid.');
  const binary = atob(normalized + '='.repeat((4 - normalized.length % 4) % 4));
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
  const value = JSON.parse(new TextDecoder().decode(bytes));
  if (!value || !['offer', 'answer'].includes(value.type) || !value.sdp) throw new Error('This is not a valid Techy Clicker Wi-Fi connection code.');
  return value;
}

function waitForIceComplete(peer) {
  if (peer.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error('Wi-Fi connection setup timed out. Keep both devices nearby on the same network and try again.'));
    }, ICE_TIMEOUT_MS);
    const change = () => {
      if (peer.iceGatheringState === 'complete') {
        cleanup();
        resolve();
      }
    };
    const cleanup = () => {
      clearTimeout(timeout);
      peer.removeEventListener('icegatheringstatechange', change);
    };
    peer.addEventListener('icegatheringstatechange', change);
  });
}

function createPeer() {
  if (!globalThis.RTCPeerConnection) throw new Error('This browser does not support direct Wi-Fi sharing. Try an up-to-date Chrome browser.');
  return new RTCPeerConnection({ iceServers: [] });
}

function waitForChannelOpen(channel, peer) {
  if (channel.readyState === 'open') return Promise.resolve();
  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      clearTimeout(timeout);
      channel.removeEventListener('open', onOpen);
      channel.removeEventListener('error', onError);
      channel.removeEventListener('close', onClose);
      peer.removeEventListener('connectionstatechange', onState);
    };
    const finish = error => {
      if (settled) return;
      settled = true;
      cleanup();
      if (error) reject(error);
      else resolve();
    };
    const onOpen = () => finish();
    const onError = () => finish(new Error('The Wi-Fi connection failed.'));
    const onClose = () => finish(new Error('The other device disconnected.'));
    const onState = () => {
      if (peer.connectionState === 'failed' || peer.connectionState === 'closed' || peer.connectionState === 'disconnected') {
        finish(new Error('The Wi-Fi connection was closed.'));
      }
    };
    const timeout = setTimeout(() => finish(new Error('The other device did not finish connecting.')), 30000);
    channel.addEventListener('open', onOpen);
    channel.addEventListener('error', onError);
    channel.addEventListener('close', onClose);
    peer.addEventListener('connectionstatechange', onState);
    onState();
  });
}

function waitForBufferedAmountLow(channel) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      clearTimeout(timeout);
      channel.removeEventListener('bufferedamountlow', onLow);
      channel.removeEventListener('close', onClose);
      channel.removeEventListener('error', onError);
    };
    const finish = error => {
      if (settled) return;
      settled = true;
      cleanup();
      if (error) reject(error);
      else resolve();
    };
    const onLow = () => {
      if (channel.bufferedAmount <= channel.bufferedAmountLowThreshold) finish();
    };
    const onClose = () => finish(new Error('The other device disconnected during transfer.'));
    const onError = () => finish(new Error('The Wi-Fi data channel failed during transfer.'));
    const timeout = setTimeout(() => finish(new Error('The Wi-Fi connection stalled. Reconnect and try again.')), 30000);
    channel.addEventListener('bufferedamountlow', onLow);
    channel.addEventListener('close', onClose);
    channel.addEventListener('error', onError);
    onLow();
  });
}

function waitForReceiverReady(channel) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      clearTimeout(timeout);
      channel.removeEventListener('message', onMessage);
      channel.removeEventListener('close', onClose);
      channel.removeEventListener('error', onError);
    };
    const finish = error => {
      if (settled) return;
      settled = true;
      cleanup();
      if (error) reject(error);
      else resolve();
    };
    const onMessage = event => {
      try {
        const packet = JSON.parse(event.data);
        if (packet.kind === 'ready') finish();
        else if (packet.kind === 'cancel') finish(new Error('The receiving device cancelled the transfer.'));
      } catch {}
    };
    const onClose = () => finish(new Error('The receiving device disconnected before accepting the transfer.'));
    const onError = () => finish(new Error('The Wi-Fi channel failed before the receiver accepted the transfer.'));
    const timeout = setTimeout(() => finish(new Error('The receiving device did not accept the transfer within two minutes.')), 120000);
    channel.addEventListener('message', onMessage);
    channel.addEventListener('close', onClose);
    channel.addEventListener('error', onError);
  });
}

function attachReceiver(channel, onProgress = () => {}) {
  let expected = 0;
  let received = 0;
  const chunks = [];
  let resolvePayload;
  let rejectPayload;
  let settled = false;
  let timeout;
  const payload = new Promise((resolve, reject) => {
    resolvePayload = value => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      resolve(value);
    };
    rejectPayload = error => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      reject(error);
    };
  });
  const armTimeout = () => {
    clearTimeout(timeout);
    timeout = setTimeout(() => rejectPayload(new Error('The save transfer timed out. Reconnect both devices and try again.')), 20 * 60 * 1000);
  };
  armTimeout();
  channel.addEventListener('close', () => rejectPayload(new Error('The sender disconnected before the save transfer finished.')));
  channel.addEventListener('error', () => rejectPayload(new Error('The Wi-Fi data channel reported a transfer error.')));
  channel.addEventListener('message', event => {
    try {
      const packet = JSON.parse(event.data);
      if (packet.kind === 'start') {
        if (!Number.isSafeInteger(packet.size) || packet.size < 1 || packet.size > MAX_TRANSFER_BYTES) throw new Error('The incoming save package exceeds the 100 MB transfer limit.');
        if (expected || settled) throw new Error('The incoming transfer sent an unexpected start packet.');
        expected = packet.size;
        received = 0;
        chunks.length = 0;
        armTimeout();
      } else if (packet.kind === 'chunk') {
        if (!expected || settled || typeof packet.data !== 'string' || packet.data.length > CHUNK_SIZE * 2) throw new Error('The incoming transfer is incomplete or contains an oversized chunk.');
        const bytes = Uint8Array.from(atob(packet.data), value => value.charCodeAt(0));
        received += bytes.byteLength;
        if (received > expected || received > MAX_TRANSFER_BYTES) throw new Error('The incoming transfer exceeded its declared size.');
        chunks.push(bytes);
        onProgress(received / expected);
      } else if (packet.kind === 'finish') {
        if (!expected || settled || received !== expected) throw new Error('The incoming transfer ended before all data arrived.');
        const merged = new Uint8Array(received);
        let offset = 0;
        for (const chunk of chunks) { merged.set(chunk, offset); offset += chunk.length; }
        resolvePayload(new TextDecoder().decode(merged));
      } else if (packet.kind === 'error') {
        throw new Error(String(packet.message || 'The sender cancelled the transfer.'));
      }
    } catch (error) { rejectPayload(error); }
  });
  return { payload, reject: rejectPayload };
}

export async function createWifiSender({ onProgress } = {}) {
  const peer = createPeer();
  const channel = peer.createDataChannel('techy-clicker-save-transfer', { ordered: true });
  let ready = null;
  const offer = await peer.createOffer();
  await peer.setLocalDescription(offer);
  await waitForIceComplete(peer);
  return {
    code: encodeSignal(peer.localDescription),
    async connect(answerCode) {
      const answer = decodeSignal(answerCode);
      if (answer.type !== 'answer') throw new Error('Paste the receiving device connection code.');
      await peer.setRemoteDescription(answer);
      ready = waitForChannelOpen(channel, peer);
      await ready;
    },
    async send(packageValue) {
      if (!ready || channel.readyState !== 'open') throw new Error('Connect to the receiving device before sending saves.');
      const text = JSON.stringify(packageValue);
      const bytes = new TextEncoder().encode(text);
      if (!bytes.length || bytes.length > MAX_TRANSFER_BYTES) throw new Error('The selected save package exceeds the 100 MB transfer limit.');
      await waitForReceiverReady(channel);
      channel.send(JSON.stringify({ kind: 'start', size: bytes.length }));
      for (let offset = 0; offset < bytes.length; offset += CHUNK_SIZE) {
        const chunk = bytes.subarray(offset, Math.min(offset + CHUNK_SIZE, bytes.length));
        let binary = '';
        for (const byte of chunk) binary += String.fromCharCode(byte);
        channel.send(JSON.stringify({ kind: 'chunk', data: btoa(binary) }));
        onProgress?.(Math.min(1, (offset + chunk.length) / bytes.length));
        if (channel.bufferedAmount > 512 * 1024) {
          channel.bufferedAmountLowThreshold = 128 * 1024;
          await waitForBufferedAmountLow(channel);
        }
      }
      channel.send(JSON.stringify({ kind: 'finish' }));
    },
    close() { channel.close(); peer.close(); }
  };
}

export async function createWifiReceiver(offerCode, { onProgress } = {}) {
  const offer = decodeSignal(offerCode);
  if (offer.type !== 'offer') throw new Error('Paste the sending device connection code.');
  const peer = createPeer();
  const incoming = new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      clearTimeout(timeout);
      peer.removeEventListener('datachannel', onChannel);
      peer.removeEventListener('connectionstatechange', onState);
    };
    const finish = (value, error = false) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (error) reject(value);
      else resolve(value);
    };
    const onChannel = event => finish(event.channel);
    const onState = () => {
      if (peer.connectionState === 'failed' || peer.connectionState === 'closed' || peer.connectionState === 'disconnected') {
        finish(new Error('The sender disconnected before the data channel opened.'), true);
      }
    };
    const timeout = setTimeout(() => finish(new Error('No sender connected within 30 seconds. Create a new connection code and try again.'), true), 30000);
    peer.addEventListener('datachannel', onChannel);
    peer.addEventListener('connectionstatechange', onState);
    onState();
  });
  await peer.setRemoteDescription(offer);
  const answer = await peer.createAnswer();
  await peer.setLocalDescription(answer);
  await waitForIceComplete(peer);
  const code = encodeSignal(peer.localDescription);
  let channel = null;
  let receiver = null;
  let readySent = false;
  const ready = incoming.then(async value => {
    channel = value;
    receiver = attachReceiver(channel, onProgress);
    await waitForChannelOpen(channel, peer);
    return receiver;
  });
  return {
    code,
    async receive() {
      const active = await ready;
      if (!readySent) {
        channel.send(JSON.stringify({ kind: 'ready' }));
        readySent = true;
      }
      return active.payload;
    },
    close() { channel?.close(); peer.close(); }
  };
}

export function getCrossDeviceCapabilities() {
  const secure = globalThis.isSecureContext === true;
  return {
    wifi: secure && !!globalThis.RTCPeerConnection,
    bluetooth: secure && !!globalThis.navigator?.bluetooth,
    bluetoothRequiresNativeBridge: !globalThis.navigator?.bluetooth
  };
}


function nativeWifiInvoke() {
  const invoke = globalThis.__TAURI__?.core?.invoke;
  return typeof invoke === 'function' ? invoke : null;
}

function nativeWifiPlugin() {
  return globalThis.Capacitor?.Plugins?.NearbyWifi || null;
}

export function hasNativeWifiDiscovery() {
  const plugin = nativeWifiPlugin();
  return !!nativeWifiInvoke() || !!(plugin?.startDiscovery && plugin?.stopDiscovery && plugin?.startPresence);
}

export async function startNativeWifiDiscovery({ onDevices = () => {}, onError = () => {} } = {}) {
  const invoke = nativeWifiInvoke();
  if (invoke) {
    let stopped = false;
    let timer = null;
    const scan = async () => {
      if (stopped) return;
      try { onDevices(await invoke('windows_wifi_discover')); }
      catch (error) { onError(error); }
    };
    await scan();
    timer = setInterval(scan, 6000);
    return { async stop() { stopped = true; clearInterval(timer); } };
  }
  const plugin = nativeWifiPlugin();
  if (!plugin?.startDiscovery || typeof plugin.addListener !== 'function') {
    throw new Error('Automatic Wi-Fi discovery is not available in this app context.');
  }
  const handles = [];
  handles.push(await plugin.addListener('wifiDevicesUpdated', event => onDevices(Array.isArray(event?.devices) ? event.devices : [])));
  handles.push(await plugin.addListener('wifiDiscoveryError', onError));
  try {
    const result = await plugin.startDiscovery();
    onDevices(Array.isArray(result?.devices) ? result.devices : []);
  } catch (error) {
    handles.forEach(handle => handle.remove?.());
    throw error;
  }
  let stopped = false;
  return { async stop() {
    if (stopped) return;
    stopped = true;
    try { await plugin.stopDiscovery(); } finally { handles.forEach(handle => handle.remove?.()); }
  }};
}

export async function startNativeWifiSignalPresence({ onOffer = () => {}, onError = () => {} } = {}) {
  const invoke = nativeWifiInvoke();
  const listen = globalThis.__TAURI__?.event?.listen;
  const plugin = nativeWifiPlugin();
  if (invoke && typeof listen === 'function') {
    const unlisten = await listen('wifiSignalOffer', event => {
      try { onOffer(event?.payload || {}); } catch (error) { onError(error); }
    });
    try { await invoke('windows_wifi_start_presence'); }
    catch (error) { unlisten?.(); throw error; }
    let stopped = false;
    return { async stop() {
      if (stopped) return;
      stopped = true;
      unlisten?.();
      await invoke('windows_wifi_stop_presence');
    }};
  }
  if (!plugin?.startPresence || typeof plugin.addListener !== 'function') {
    throw new Error('Automatic Wi-Fi discovery is not available in this app context.');
  }
  const handle = await plugin.addListener('wifiSignalOffer', event => {
    try { onOffer(event || {}); } catch (error) { onError(error); }
  });
  try { await plugin.startPresence(); }
  catch (error) { handle.remove?.(); throw error; }
  let stopped = false;
  return { async stop() {
    if (stopped) return;
    stopped = true;
    handle.remove?.();
    await plugin.stopPresence();
  }};
}

export async function exchangeNativeWifiSignal(device, offer) {
  const invoke = nativeWifiInvoke();
  if (invoke) return invoke('windows_wifi_exchange', { host: device.host, port: Number(device.port), offer });
  const plugin = nativeWifiPlugin();
  if (!plugin?.exchangeSignal) throw new Error('Automatic Wi-Fi discovery is not available in this app context.');
  const result = await plugin.exchangeSignal({ host: device.host, port: Number(device.port), offer });
  return result.answer;
}

export async function respondNativeWifiSignal(requestId, answer) {
  const invoke = nativeWifiInvoke();
  if (invoke) return invoke('windows_wifi_respond', { requestId, answer });
  const plugin = nativeWifiPlugin();
  if (!plugin?.respondSignal) throw new Error('Automatic Wi-Fi discovery is not available in this app context.');
  return plugin.respondSignal({ requestId, answer });
}
