import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const read = path => readFile(resolve(root, path), 'utf8');

test('Save Slots exposes Wi-Fi send and receive with explicit pairing and import approval', async () => {
  const sharing = await read('src/core/cross-device-sharing.js');
  const managers = await read('src/core/extra-managers.js');
  const transport = await read('src/core/cross-device-wifi.js');
  const slots = await read('src/database/save-slots.js');

  assert.match(managers, /initCrossDeviceSharing\(\{ persist \}\)/);
  assert.match(sharing, /data-share-mode="send"/);
  assert.match(sharing, /data-share-mode="receive"/);
  assert.match(sharing, /createWifiSender/);
  assert.match(sharing, /createWifiReceiver/);
  assert.match(sharing, /CREATE CONNECTION CODE/);
  assert.match(sharing, /COPY CONNECTION CODE/);
  assert.match(sharing, /COPY ANSWER CODE/);
  assert.match(sharing, /WAIT FOR TRANSFER/);
  assert.match(sharing, /Review incoming saves/);
  assert.match(sharing, /IMPORT AS NEW SAVE SLOTS/);
  assert.match(sharing, /await persist\(\)/);
  assert.match(sharing, /importSaveSlotsAsNew\(items\)/);
  assert.match(slots, /export async function importSaveSlotsAsNew/);
  assert.match(slots, /const tx = database\.transaction\('slots', 'readwrite'\)/);
  assert.match(transport, /MAX_TRANSFER_BYTES = 100 \* 1024 \* 1024/);
  assert.match(transport, /createDataChannel\('techy-clicker-save-transfer'/);
  assert.match(transport, /waitForReceiverReady\(channel\)/);
  assert.match(transport, /kind: 'ready'/);
  assert.match(sharing, /Waiting to start/);
  assert.match(transport, /peer\.close\(\)/);
});

test('Bluetooth is never presented as working when no native transfer bridge exists', async () => {
  const sharing = await read('src/core/cross-device-sharing.js');
  assert.match(sharing, /Bluetooth discovery is detected, but direct save transfer is not available/);
  assert.match(sharing, /Bluetooth save transfer needs a native Bluetooth bridge/);
});
