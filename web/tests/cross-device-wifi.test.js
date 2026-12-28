import test from 'node:test';
import assert from 'node:assert/strict';

class FakeDataChannel extends EventTarget {
  constructor() {
    super();
    this.readyState = 'connecting';
    this.bufferedAmount = 0;
    this.bufferedAmountLowThreshold = 0;
    this.peer = null;
  }
  send(data) {
    if (this.readyState !== 'open' || !this.peer) throw new Error('Channel is not open');
    this.peer.dispatchEvent(new MessageEvent('message', { data }));
  }
  close() {
    this.readyState = 'closed';
    this.dispatchEvent(new Event('close'));
  }
}

class FakePeer extends EventTarget {
  static receiver = null;
  constructor() {
    super();
    this.iceGatheringState = 'complete';
    this.connectionState = 'new';
    this.channel = null;
    this.localDescription = null;
  }
  createDataChannel() {
    this.channel = new FakeDataChannel();
    return this.channel;
  }
  async createOffer() { return { type: 'offer', sdp: 'fake-offer' }; }
  async createAnswer() { return { type: 'answer', sdp: 'fake-answer' }; }
  async setLocalDescription(value) { this.localDescription = value; }
  async setRemoteDescription(value) {
    if (value.type === 'offer') {
      FakePeer.receiver = this;
      return;
    }
    const receiver = FakePeer.receiver;
    assert.ok(receiver, 'receiver should be waiting before sender connects');
    const incoming = new FakeDataChannel();
    this.channel.peer = incoming;
    incoming.peer = this.channel;
    const event = new Event('datachannel');
    Object.defineProperty(event, 'channel', { value: incoming });
    receiver.dispatchEvent(event);
    this.channel.readyState = 'open';
    incoming.readyState = 'open';
    this.connectionState = 'connected';
    receiver.connectionState = 'connected';
    this.channel.dispatchEvent(new Event('open'));
    incoming.dispatchEvent(new Event('open'));
  }
  close() {
    this.connectionState = 'closed';
    this.channel?.close();
  }
}

test('Wi-Fi transport exchanges a pairing code and transfers a complete save package', async () => {
  const previous = globalThis.RTCPeerConnection;
  globalThis.RTCPeerConnection = FakePeer;
  FakePeer.receiver = null;
  try {
    const { createWifiSender, createWifiReceiver } = await import('../src/core/cross-device-wifi.js');
    const receivedProgress = [];
    const sentProgress = [];
    const sender = await createWifiSender({ onProgress: value => sentProgress.push(value) });
    const receiver = await createWifiReceiver(sender.code, { onProgress: value => receivedProgress.push(value) });
    await sender.connect(receiver.code);
    const packageValue = {
      format: 'techy-clicker-transfer',
      version: 1,
      slots: [{ name: 'Main Save', json: JSON.stringify({ format: 'techy-clicker-save', save: { points: 123 } }) }]
    };
    const sendPromise = sender.send(packageValue);
    await Promise.resolve();
    assert.equal(sentProgress.length, 0, 'sender must wait for receiver approval before sending bytes');
    const receivePromise = receiver.receive();
    await sendPromise;
    const raw = await receivePromise;
    assert.deepEqual(JSON.parse(raw), packageValue);
    assert.equal(sentProgress.at(-1), 1);
    assert.equal(receivedProgress.at(-1), 1);
    sender.close();
    receiver.close();
  } finally {
    if (previous === undefined) delete globalThis.RTCPeerConnection;
    else globalThis.RTCPeerConnection = previous;
  }
});
