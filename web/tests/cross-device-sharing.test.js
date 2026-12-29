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

test('Bluetooth mode supports approved GATT payload transfers with integrity checks', async () => {
  const sharing = await read('src/core/cross-device-sharing.js');
  const bridge = await read('src/core/cross-device-bluetooth.js');
  const plugin = await read('native/android/NearbyBluetoothPlugin.java');
  assert.match(sharing, /startBluetoothPresence/);
  assert.match(sharing, /Nearby Bluetooth devices/);
  assert.ok(sharing.indexOf('await listenForBluetoothTransfer({') < sharing.indexOf('presence = await startTechyBluetoothPresence({'),
    'receiver listeners must be ready before this device advertises itself');
  assert.match(sharing, /sendBluetoothTransfer/);
  assert.match(sharing, /ACCEPT TRANSFER/);
  assert.match(sharing, /DECLINE/);
  assert.match(sharing, /showBluetoothReview/);
  assert.doesNotMatch(sharing, /Direct save transfer over Bluetooth is still being connected/);
  assert.match(bridge, /startAdvertising/);
  assert.match(bridge, /startDiscovery/);
  assert.match(bridge, /stopAdvertisingPlugin/);
  assert.match(bridge, /listenForBluetoothTransfer/);
  assert.match(bridge, /sendBluetoothTransfer/);
  assert.match(bridge, /SHA-256/);
  assert.match(bridge, /plugin\.connectTransfer/);
  assert.match(bridge, /plugin\.sendTransfer/);
  assert.match(bridge, /windows_ble_discover/);
  assert.match(bridge, /windows_ble_send/);
  assert.match(bridge, /canReceive: androidAvailable/);
  assert.match(bridge, /Windows can send Bluetooth saves to an Android receiver/);
  assert.match(await read('src-tauri/src/lib.rs'), /async fn windows_ble_discover/);
  assert.match(await read('src-tauri/src/lib.rs'), /async fn windows_ble_send/);
  assert.match(await read('src-tauri/Cargo.toml'), /btleplug = "0\.13\.7"/);
  assert.match(plugin, /BluetoothGattServer/);
  assert.match(plugin, /BluetoothGattCallback/);
  assert.match(plugin, /acceptTransfer/);
  assert.match(plugin, /rejectTransfer/);
  assert.match(plugin, /takeReceivedTransfer/);
  assert.match(plugin, /sha256\(payload\)/);
  assert.match(plugin, /controlAssembly/);
  assert.match(plugin, /expectedControlBytes/);
  assert.match(plugin, /0x7e/);
  assert.match(plugin, /0x7f/);
  assert.match(await read('src-tauri/src/lib.rs'), /first_frame/);
  assert.match(await read('src-tauri/src/lib.rs'), /windows_ble_send/);
  assert.match(plugin, /MAX_BLE_BYTES/);
  assert.match(plugin, /requestMtu\(185\)/);
  assert.match(plugin, /clientChunkSize/);
  assert.match(plugin, /did not approve the transfer within two minutes/);
  assert.match(plugin, /save transfer timed out/);
  assert.match(plugin, /onServiceAdded/);
  assert.match(plugin, /call\.resolve\(new JSObject\(\)\.put\("advertising", true\)\)/);
  assert.match(plugin, /transferOffer/);
  assert.match(plugin, /transferComplete/);
  assert.match(plugin, /onCharacteristicChanged\(BluetoothGatt gatt, BluetoothGattCharacteristic characteristic, byte\[\] value\)/);
  assert.match(plugin, /gattServer\.close\(\)/);
});

test('Android native BLE discovery plugin is installed and registered', async () => {
  const activity = await read('native/android/MainActivity.java');
  const installer = await read('scripts/install-native-updater.mjs');
  const plugin = await read('native/android/NearbyBluetoothPlugin.java');
  const bridge = await read('src/core/cross-device-bluetooth.js');

  assert.match(activity, /registerPlugin\(NearbyBluetoothPlugin\.class\)/);
  assert.match(installer, /NearbyBluetoothPlugin\.java/);
  assert.match(installer, /android\.permission\.BLUETOOTH_SCAN/);
  assert.match(installer, /android\.permission\.BLUETOOTH_CONNECT/);
  assert.match(plugin, /startDiscovery/);
  assert.match(plugin, /stopDiscovery/);
  assert.match(plugin, /startAdvertising/);
  assert.match(plugin, /startDiscoveryAfterConnectPermission/);
  assert.match(plugin, /startAdvertisingAfterConnectPermission/);
  assert.match(plugin, /stopAdvertisingPlugin/);
  assert.match(plugin, /BluetoothLeAdvertiser/);
  assert.match(plugin, /devicesUpdated/);
  assert.match(plugin, /8d7a0001-5c4b-4f2a-9e31-544543484359/);
  assert.match(bridge, /discoverNearbyTechyDevices/);
  assert.match(bridge, /NearbyBluetooth/);
});

test('Cross-platform save storage selects one runtime backend and migrates IndexedDB non-destructively', async () => {
  const storage = await read('src/core/save-storage.js');
  const android = await read('native/android/SaveStoragePlugin.java');
  const activity = await read('native/android/MainActivity.java');
  const installer = await read('scripts/install-native-updater.mjs');
  const windows = await read('src-tauri/src/lib.rs');

  assert.match(storage, /globalThis\.Capacitor\?\.Plugins\?\.SaveStorage/);
  assert.match(storage, /globalThis\.__TAURI__\?\.core\?\.invoke/);
  assert.match(storage, /globalThis\.localStorage/);
  assert.match(storage, /migrateLegacyIndexedDbSaves/);
  assert.match(storage, /hasValidSaveChecksum/);
  assert.match(storage, /Original IndexedDB saves remain untouched/);
  assert.match(storage, /No platform data was written/);
  assert.match(storage, /No alternate storage was selected/);
  assert.match(android, /getFilesDir\(\)/);
  assert.match(android, /AtomicFile/);
  assert.match(android, /finishWrite/);
  assert.match(android, /failWrite/);
  assert.match(activity, /registerPlugin\(SaveStoragePlugin\.class\)/);
  assert.match(installer, /SaveStoragePlugin\.java/);
  assert.match(windows, /LOCALAPPDATA/);
  assert.match(windows, /Techy Clicker/);
  assert.match(windows, /read_save_storage/);
  assert.match(windows, /write_save_storage/);
});
