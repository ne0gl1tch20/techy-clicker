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
    const timeout = setTimeout(() => reject(new Error('The other device did not finish connecting.')), 30000);
    channel.addEventListener('open', () => { clearTimeout(timeout); resolve(); }, { once: true });
    channel.addEventListener('error', () => { clearTimeout(timeout); reject(new Error('The Wi-Fi connection failed.')); }, { once: true });
    peer.addEventListener('connectionstatechange', () => {
      if (peer.connectionState === 'failed' || peer.connectionState === 'closed') {
        clearTimeout(timeout);
        reject(new Error('The Wi-Fi connection was closed.'));
      }
    });
  });
}

function attachReceiver(channel, onProgress = () => {}) {
  let expected = 0;
  let received = 0;
  const chunks = [];
  let resolvePayload;
  let rejectPayload;
  const payload = new Promise((resolve, reject) => { resolvePayload = resolve; rejectPayload = reject; });
  channel.addEventListener('message', event => {
    try {
      const packet = JSON.parse(event.data);
      if (packet.kind === 'start') {
        if (!Number.isSafeInteger(packet.size) || packet.size < 1 || packet.size > MAX_TRANSFER_BYTES) throw new Error('The incoming save package exceeds the 100 MB transfer limit.');
        expected = packet.size;
        received = 0;
        chunks.length = 0;
      } else if (packet.kind === 'chunk') {
        if (!expected || typeof packet.data !== 'string') throw new Error('The incoming transfer is incomplete.');
        const bytes = Uint8Array.from(atob(packet.data), value => value.charCodeAt(0));
        received += bytes.byteLength;
        if (received > expected || received > MAX_TRANSFER_BYTES) throw new Error('The incoming transfer exceeded its declared size.');
        chunks.push(bytes);
        onProgress(received / expected);
      } else if (packet.kind === 'finish') {
        if (!expected || received !== expected) throw new Error('The incoming transfer ended before all data arrived.');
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
      channel.send(JSON.stringify({ kind: 'start', size: bytes.length }));
      for (let offset = 0; offset < bytes.length; offset += CHUNK_SIZE) {
        const chunk = bytes.subarray(offset, Math.min(offset + CHUNK_SIZE, bytes.length));
        let binary = '';
        for (const byte of chunk) binary += String.fromCharCode(byte);
        channel.send(JSON.stringify({ kind: 'chunk', data: btoa(binary) }));
        onProgress?.(Math.min(1, (offset + chunk.length) / bytes.length));
        if (channel.bufferedAmount > 512 * 1024) await new Promise(resolve => {
          channel.addEventListener('bufferedamountlow', resolve, { once: true });
          channel.bufferedAmountLowThreshold = 128 * 1024;
        });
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
    peer.addEventListener('datachannel', event => resolve(event.channel), { once: true });
    peer.addEventListener('connectionstatechange', () => {
      if (peer.connectionState === 'failed' || peer.connectionState === 'closed') reject(new Error('The sender disconnected.'));
    });
  });
  await peer.setRemoteDescription(offer);
  const answer = await peer.createAnswer();
  await peer.setLocalDescription(answer);
  await waitForIceComplete(peer);
  const code = encodeSignal(peer.localDescription);
  let channel = null;
  let receiver = null;
  const ready = incoming.then(async value => {
    channel = value;
    receiver = attachReceiver(channel, onProgress);
    await waitForChannelOpen(channel, peer);
    return receiver;
  });
  return {
    code,
    async receive() { return (await ready).payload; },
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
