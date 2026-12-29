package com.ne0gl1tch.techyclicker;

import android.Manifest;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattServer;
import android.bluetooth.BluetoothGattServerCallback;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothProfile;
import android.os.ParcelUuid;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import org.json.JSONObject;
import android.bluetooth.le.BluetoothLeAdvertiser;
import android.bluetooth.le.AdvertiseCallback;
import android.bluetooth.le.AdvertiseData;
import android.bluetooth.le.AdvertiseSettings;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanFilter;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.Context;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@CapacitorPlugin(
    name = "NearbyBluetooth",
    permissions = {
        @Permission(strings = { Manifest.permission.BLUETOOTH_SCAN }, alias = "bluetoothScan"),
        @Permission(strings = { Manifest.permission.BLUETOOTH_CONNECT }, alias = "bluetoothConnect"),
        @Permission(strings = { Manifest.permission.BLUETOOTH_ADVERTISE }, alias = "bluetoothAdvertise"),
        @Permission(strings = { Manifest.permission.ACCESS_FINE_LOCATION }, alias = "location")
    }
)
public class NearbyBluetoothPlugin extends Plugin {
    // Reserved Techy Clicker BLE service UUID. Sender/receiver GATT support uses this same service.
    public static final UUID SERVICE_UUID = UUID.fromString("8d7a0001-5c4b-4f2a-9e31-544543484359");
    private BluetoothLeScanner scanner;
    private ScanCallback callback;
    private BluetoothLeAdvertiser advertiser;
    private AdvertiseCallback advertiseCallback;
    private final ConcurrentHashMap<String, JSObject> nearby = new ConcurrentHashMap<>();
    private static final UUID CONTROL_UUID = UUID.fromString("8d7a0002-5c4b-4f2a-9e31-544543484359");
    private static final UUID DATA_UUID = UUID.fromString("8d7a0003-5c4b-4f2a-9e31-544543484359");
    private static final UUID CCCD_UUID = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");
    private static final int MAX_BLE_BYTES = 12 * 1024 * 1024;
    private BluetoothGattServer gattServer;
    private BluetoothGatt clientGatt;
    private BluetoothGattCharacteristic serverControl;
    private BluetoothGattCharacteristic serverData;
    private BluetoothGattCharacteristic clientControl;
    private BluetoothGattCharacteristic clientData;
    private PluginCall connectCall;
    private PluginCall sendCall;
    private PluginCall receiveCall;
    private final ByteArrayOutputStream incoming = new ByteArrayOutputStream();
    private final ByteArrayOutputStream controlAssembly = new ByteArrayOutputStream();
    private int expectedControlBytes = 0;
    private String expectedHash = "";
    private int expectedBytes = 0;
    private boolean transferAccepted = false;
    private String receivedPayload = null;
    private byte[] outgoingBytes;
    private int outgoingOffset = 0;
    private boolean finishSent = false;
    private int clientChunkSize = 20;
    private final Handler transferHandler = new Handler(Looper.getMainLooper());
    private Runnable connectTimeout;
    private Runnable sendTimeout;
    private boolean gattServiceReady = false;
    private PluginCall pendingAdvertisingCall;

    @PluginMethod
    public synchronized void startDiscovery(PluginCall call) {
        if (callback != null) {
            call.resolve(new JSObject().put("scanning", true).put("devices", deviceArray()));
            return;
        }
        if (Build.VERSION.SDK_INT >= 31 && getPermissionState("bluetoothScan") != com.getcapacitor.PermissionState.GRANTED) {
            requestPermissionForAlias("bluetoothScan", call, "startDiscoveryAfterPermission");
            return;
        }
        if (Build.VERSION.SDK_INT < 31 && getPermissionState("location") != com.getcapacitor.PermissionState.GRANTED) {
            requestPermissionForAlias("location", call, "startDiscoveryAfterPermission");
            return;
        }
        if (Build.VERSION.SDK_INT >= 31 && getPermissionState("bluetoothConnect") != com.getcapacitor.PermissionState.GRANTED) {
            requestPermissionForAlias("bluetoothConnect", call, "startDiscoveryAfterConnectPermission");
            return;
        }
        beginScan(call);
    }

    @PermissionCallback
    private void startDiscoveryAfterPermission(PluginCall call) {
        String alias = Build.VERSION.SDK_INT >= 31 ? "bluetoothScan" : "location";
        if (getPermissionState(alias) != com.getcapacitor.PermissionState.GRANTED) {
            call.reject("Bluetooth discovery permission was not granted.");
            return;
        }
        if (Build.VERSION.SDK_INT >= 31 && getPermissionState("bluetoothConnect") != com.getcapacitor.PermissionState.GRANTED) {
            requestPermissionForAlias("bluetoothConnect", call, "startDiscoveryAfterConnectPermission");
            return;
        }
        beginScan(call);
    }

    @PermissionCallback
    private void startDiscoveryAfterConnectPermission(PluginCall call) {
        if (getPermissionState("bluetoothConnect") != com.getcapacitor.PermissionState.GRANTED) {
            call.reject("Bluetooth connection permission was not granted.");
            return;
        }
        beginScan(call);
    }

    private void beginScan(PluginCall call) {
        try {
            BluetoothManager manager = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
            BluetoothAdapter adapter = manager == null ? null : manager.getAdapter();
            if (adapter == null || !adapter.isEnabled()) {
                call.reject("Turn on Bluetooth to find nearby Techy Clicker devices.");
                return;
            }
            scanner = adapter.getBluetoothLeScanner();
            if (scanner == null) {
                call.reject("Bluetooth LE scanning is unavailable on this device.");
                return;
            }
            nearby.clear();
            callback = new ScanCallback() {
                @Override public void onScanResult(int callbackType, ScanResult result) {
                    publishDevice(result);
                }
                @Override public void onBatchScanResults(List<ScanResult> results) {
                    for (ScanResult result : results) publishDevice(result);
                }
                @Override public void onScanFailed(int errorCode) {
                    notifyListeners("discoveryError", new JSObject().put("code", errorCode));
                    stopScan();
                }
            };
            List<ScanFilter> filters = new ArrayList<>();
            filters.add(new ScanFilter.Builder().setServiceUuid(new ParcelUuid(SERVICE_UUID)).build());
            ScanSettings settings = new ScanSettings.Builder()
                .setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY)
                .build();
            scanner.startScan(filters, settings, callback);
            call.resolve(new JSObject().put("scanning", true).put("devices", deviceArray()));
        } catch (SecurityException error) {
            callback = null;
            call.reject("Bluetooth permission is required to discover nearby devices.", error);
        } catch (Exception error) {
            callback = null;
            call.reject("Could not start nearby Bluetooth discovery.", error);
        }
    }

    private void publishDevice(ScanResult result) {
        if (result == null || result.getDevice() == null) return;
        String id = result.getDevice().getAddress();
        JSObject item = new JSObject();
        item.put("id", id);
        item.put("name", result.getScanRecord() != null && result.getScanRecord().getDeviceName() != null
            ? result.getScanRecord().getDeviceName() : "Techy Clicker device");
        item.put("rssi", result.getRssi());
        item.put("transport", "bluetooth-le");
        nearby.put(id, item);
        notifyListeners("devicesUpdated", new JSObject().put("devices", deviceArray()));
    }

    private JSArray deviceArray() {
        JSArray result = new JSArray();
        for (JSObject item : nearby.values()) result.put(item);
        return result;
    }

    @PluginMethod
    public synchronized void startAdvertising(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 31 && getPermissionState("bluetoothAdvertise") != com.getcapacitor.PermissionState.GRANTED) {
            requestPermissionForAlias("bluetoothAdvertise", call, "startAdvertisingAfterPermission");
            return;
        }
        if (Build.VERSION.SDK_INT >= 31 && getPermissionState("bluetoothConnect") != com.getcapacitor.PermissionState.GRANTED) {
            requestPermissionForAlias("bluetoothConnect", call, "startAdvertisingAfterConnectPermission");
            return;
        }
        beginAdvertising(call);
    }

    @PermissionCallback
    private void startAdvertisingAfterPermission(PluginCall call) {
        if (getPermissionState("bluetoothAdvertise") != com.getcapacitor.PermissionState.GRANTED) {
            call.reject("Bluetooth advertising permission was not granted.");
            return;
        }
        if (Build.VERSION.SDK_INT >= 31 && getPermissionState("bluetoothConnect") != com.getcapacitor.PermissionState.GRANTED) {
            requestPermissionForAlias("bluetoothConnect", call, "startAdvertisingAfterConnectPermission");
            return;
        }
        beginAdvertising(call);
    }

    @PermissionCallback
    private void startAdvertisingAfterConnectPermission(PluginCall call) {
        if (getPermissionState("bluetoothConnect") != com.getcapacitor.PermissionState.GRANTED) {
            call.reject("Bluetooth connection permission was not granted.");
            return;
        }
        beginAdvertising(call);
    }

    private void beginAdvertising(PluginCall call) {
        try {
            BluetoothManager manager = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
            BluetoothAdapter adapter = manager == null ? null : manager.getAdapter();
            if (adapter == null || !adapter.isEnabled()) {
                call.reject("Turn on Bluetooth to make this device discoverable.");
                return;
            }
            stopAdvertising();
            pendingAdvertisingCall = call;
            ensureGattServer();
            if (gattServiceReady && pendingAdvertisingCall == call) {
                pendingAdvertisingCall = null;
                startBleAdvertising(adapter, call);
            }
        } catch (SecurityException error) {
            call.reject("Bluetooth advertising permission is required.", error);
        } catch (Exception error) {
            call.reject("Could not prepare the Bluetooth transfer service.", error);
        }
    }

    private void startBleAdvertising(BluetoothAdapter adapter, PluginCall call) {
        try {
            advertiser = adapter.getBluetoothLeAdvertiser();
            if (advertiser == null) {
                call.reject("Bluetooth LE advertising is unavailable on this device.");
                return;
            }
            AdvertiseSettings settings = new AdvertiseSettings.Builder()
                .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_LOW_LATENCY)
                .setTxPowerLevel(AdvertiseSettings.ADVERTISE_TX_POWER_MEDIUM)
                .setConnectable(true)
                .setTimeout(0)
                .build();
            AdvertiseData data = new AdvertiseData.Builder()
                .addServiceUuid(new ParcelUuid(SERVICE_UUID))
                .setIncludeDeviceName(false)
                .build();
            advertiseCallback = new AdvertiseCallback() {
                @Override public void onStartSuccess(AdvertiseSettings actualSettings) {
                    call.resolve(new JSObject().put("advertising", true));
                    notifyListeners("advertisingStarted", new JSObject().put("service", SERVICE_UUID.toString()));
                }
                @Override public void onStartFailure(int errorCode) {
                    call.reject("Bluetooth advertising failed with error " + errorCode + ".");
                    notifyListeners("advertisingError", new JSObject().put("code", errorCode));
                }
            };
            advertiser.startAdvertising(settings, data, advertiseCallback);
        } catch (SecurityException error) {
            advertiseCallback = null;
            call.reject("Bluetooth advertising permission is required.", error);
        } catch (Exception error) {
            advertiseCallback = null;
            call.reject("Could not make this device discoverable.", error);
        }
    }

    @PluginMethod
    public synchronized void stopAdvertisingPlugin(PluginCall call) {
        stopAdvertising();
        call.resolve(new JSObject().put("advertising", false));
    }

    private synchronized void stopAdvertising() {
        if (pendingAdvertisingCall != null) {
            pendingAdvertisingCall.reject("Bluetooth advertising was cancelled.");
            pendingAdvertisingCall = null;
        }
        if (advertiser != null && advertiseCallback != null) {
            try { advertiser.stopAdvertising(advertiseCallback); } catch (SecurityException ignored) {}
        }
        advertiseCallback = null;
        advertiser = null;
        if (gattServer != null) {
            try { gattServer.close(); } catch (Exception ignored) {}
            gattServer = null;
            gattServiceReady = false;
            serverControl = null;
            serverData = null;
        }
    }

    private void ensureGattServer() {
        if (gattServer != null) return;
        BluetoothManager manager = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        if (manager == null) throw new IllegalStateException("Bluetooth manager is unavailable.");
        gattServer = manager.openGattServer(getContext(), new BluetoothGattServerCallback() {
            @Override public void onServiceAdded(int status, BluetoothGattService service) {
                if (!SERVICE_UUID.equals(service.getUuid())) return;
                gattServiceReady = status == BluetoothGatt.GATT_SUCCESS;
                PluginCall pending = pendingAdvertisingCall;
                pendingAdvertisingCall = null;
                if (pending == null) return;
                if (!gattServiceReady) { pending.reject("Could not register the Bluetooth save-transfer service."); return; }
                BluetoothManager bluetoothManager = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
                BluetoothAdapter adapter = bluetoothManager == null ? null : bluetoothManager.getAdapter();
                if (adapter == null || !adapter.isEnabled()) { pending.reject("Bluetooth was turned off before advertising started."); return; }
                startBleAdvertising(adapter, pending);
            }
            @Override public void onConnectionStateChange(BluetoothDevice device, int status, int newState) {
                if (newState == BluetoothProfile.STATE_DISCONNECTED) {
                    transferAccepted = false;
                    incoming.reset();
                    if (receivedPayload == null) notifyListeners("transferDisconnected", new JSObject().put("deviceId", device.getAddress()));
                }
            }
            @Override public void onDescriptorWriteRequest(BluetoothDevice device, int requestId, BluetoothGattDescriptor descriptor, boolean preparedWrite, boolean responseNeeded, int offset, byte[] value) {
                if (responseNeeded) gattServer.sendResponse(device, requestId, BluetoothGatt.GATT_SUCCESS, offset, null);
                descriptor.setValue(value);
            }
            @Override public void onCharacteristicWriteRequest(BluetoothDevice device, int requestId,
                    BluetoothGattCharacteristic characteristic, boolean preparedWrite, boolean responseNeeded,
                    int offset, byte[] value) {
                int result = preparedWrite || offset != 0 ? BluetoothGatt.GATT_REQUEST_NOT_SUPPORTED : BluetoothGatt.GATT_SUCCESS;
                if (responseNeeded) gattServer.sendResponse(device, requestId, result, offset, null);
                if (result != BluetoothGatt.GATT_SUCCESS) return;
                if (characteristic.getUuid().equals(CONTROL_UUID)) handleServerControl(device, value);
                else if (characteristic.getUuid().equals(DATA_UUID)) handleServerData(device, value);
            }
        });
        if (gattServer == null) throw new IllegalStateException("Could not open the Bluetooth transfer server.");
        BluetoothGattService service = new BluetoothGattService(SERVICE_UUID, BluetoothGattService.SERVICE_TYPE_PRIMARY);
        serverControl = new BluetoothGattCharacteristic(CONTROL_UUID,
            BluetoothGattCharacteristic.PROPERTY_READ | BluetoothGattCharacteristic.PROPERTY_WRITE | BluetoothGattCharacteristic.PROPERTY_NOTIFY,
            BluetoothGattCharacteristic.PERMISSION_READ | BluetoothGattCharacteristic.PERMISSION_WRITE);
        BluetoothGattDescriptor descriptor = new BluetoothGattDescriptor(CCCD_UUID,
            BluetoothGattDescriptor.PERMISSION_READ | BluetoothGattDescriptor.PERMISSION_WRITE);
        serverControl.addDescriptor(descriptor);
        serverData = new BluetoothGattCharacteristic(DATA_UUID,
            BluetoothGattCharacteristic.PROPERTY_WRITE | BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE,
            BluetoothGattCharacteristic.PERMISSION_WRITE);
        service.addCharacteristic(serverControl);
        service.addCharacteristic(serverData);
        gattServiceReady = false;
        if (!gattServer.addService(service)) throw new IllegalStateException("Could not register the Bluetooth save-transfer service.");
    }

    private void handleServerControl(BluetoothDevice device, byte[] bytes) {
        try {
            // Windows GATT clients may use the default 23-byte ATT MTU. Accept
            // a tiny framed control message so the SHA-256 offer can be split
            // across legal writes without changing the Android-to-Android wire format.
            if (bytes.length > 0 && (bytes[0] == 0x7e || bytes[0] == 0x7f)) {
                if (bytes[0] == 0x7e) {
                    if (bytes.length < 3) throw new IllegalArgumentException("Invalid control frame.");
                    expectedControlBytes = ((bytes[1] & 0xff) << 8) | (bytes[2] & 0xff);
                    controlAssembly.reset();
                    controlAssembly.write(bytes, 3, bytes.length - 3);
                } else {
                    if (expectedControlBytes < 1) throw new IllegalArgumentException("Unexpected control continuation.");
                    controlAssembly.write(bytes, 1, bytes.length - 1);
                }
                if (controlAssembly.size() < expectedControlBytes) return;
                if (controlAssembly.size() != expectedControlBytes) throw new IllegalArgumentException("Control message exceeded its declared size.");
                bytes = controlAssembly.toByteArray();
                controlAssembly.reset();
                expectedControlBytes = 0;
            } else if (expectedControlBytes > 0) {
                controlAssembly.reset();
                expectedControlBytes = 0;
                throw new IllegalArgumentException("Control message frame was interrupted.");
            }
            JSONObject packet = new JSONObject(new String(bytes, StandardCharsets.UTF_8));
            String kind = packet.optString("kind");
            if ("offer".equals(kind)) {
                int size = packet.optInt("size", -1);
                String hash = packet.optString("sha256", "");
                if (size < 1 || size > MAX_BLE_BYTES || !hash.matches("(?i)[0-9a-f]{64}")) {
                    notifyListeners("transferError", new JSObject().put("message", "Incoming Bluetooth package failed size or checksum validation."));
                    notifyPeer(device, "{\"kind\":\"reject\",\"reason\":\"invalid-package\"}");
                    return;
                }
                synchronized (this) {
                    incoming.reset(); expectedBytes = size; expectedHash = hash; transferAccepted = false; receivedPayload = null;
                }
                notifyListeners("transferOffer", new JSObject().put("deviceId", device.getAddress()).put("size", size));
            } else if ("finish".equals(kind)) {
                byte[] payload;
                synchronized (this) { payload = incoming.toByteArray(); }
                if (!transferAccepted || payload.length != expectedBytes || !sha256(payload).equalsIgnoreCase(expectedHash)) {
                    notifyPeer(device, "{\"kind\":\"reject\",\"reason\":\"checksum-or-size\"}");
                    notifyListeners("transferError", new JSObject().put("message", "Bluetooth transfer failed its size or SHA-256 check."));
                    return;
                }
                receivedPayload = new String(payload, StandardCharsets.UTF_8);
                notifyPeer(device, "{\"kind\":\"complete\"}");
                notifyListeners("transferComplete", new JSObject().put("bytes", payload.length));
            }
        } catch (Exception error) {
            notifyListeners("transferError", new JSObject().put("message", "Could not read the Bluetooth transfer control packet."));
        }
    }

    private synchronized void handleServerData(BluetoothDevice device, byte[] bytes) {
        if (!transferAccepted || expectedBytes < 1) return;
        if (incoming.size() + bytes.length > expectedBytes || incoming.size() + bytes.length > MAX_BLE_BYTES) {
            transferAccepted = false;
            incoming.reset();
            notifyPeer(device, "{\"kind\":\"reject\",\"reason\":\"too-large\"}");
            notifyListeners("transferError", new JSObject().put("message", "Bluetooth transfer exceeded its declared size."));
            return;
        }
        try {
            incoming.write(bytes);
            notifyListeners("transferProgress", new JSObject().put("received", incoming.size()).put("total", expectedBytes));
        } catch (Exception error) {
            notifyListeners("transferError", new JSObject().put("message", "Could not buffer incoming Bluetooth data."));
        }
    }

    private String sha256(byte[] bytes) throws Exception {
        byte[] digest = MessageDigest.getInstance("SHA-256").digest(bytes);
        StringBuilder result = new StringBuilder();
        for (byte value : digest) result.append(String.format(java.util.Locale.ROOT, "%02x", value & 0xff));
        return result.toString();
    }

    private void notifyPeer(BluetoothDevice device, String value) {
        if (gattServer == null || serverControl == null) return;
        serverControl.setValue(value.getBytes(StandardCharsets.UTF_8));
        try { gattServer.notifyCharacteristicChanged(device, serverControl, false); } catch (SecurityException ignored) {}
    }

    @PluginMethod
    public synchronized void acceptTransfer(PluginCall call) {
        if (expectedBytes < 1) { call.reject("There is no pending Bluetooth transfer."); return; }
        transferAccepted = true;
        BluetoothManager manager = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        BluetoothDevice peer = manager == null ? null : manager.getConnectedDevices(BluetoothProfile.GATT).stream().findFirst().orElse(null);
        if (peer == null) { transferAccepted = false; call.reject("The sending device is no longer connected."); return; }
        notifyPeer(peer, "{\"kind\":\"accept\"}");
        call.resolve(new JSObject().put("accepted", true));
    }

    @PluginMethod
    public synchronized void rejectTransfer(PluginCall call) {
        BluetoothManager manager = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        BluetoothDevice peer = manager == null ? null : manager.getConnectedDevices(BluetoothProfile.GATT).stream().findFirst().orElse(null);
        transferAccepted = false;
        incoming.reset();
        if (peer != null) notifyPeer(peer, "{\"kind\":\"reject\",\"reason\":\"declined\"}");
        call.resolve(new JSObject().put("accepted", false));
    }

    @PluginMethod
    public synchronized void takeReceivedTransfer(PluginCall call) {
        if (receivedPayload == null) { call.reject("No verified Bluetooth package is ready."); return; }
        call.resolve(new JSObject().put("payload", receivedPayload));
        receivedPayload = null;
        expectedBytes = 0;
        expectedHash = "";
        incoming.reset();
    }

    @PluginMethod
    public synchronized void connectTransfer(PluginCall call) {
        if (clientGatt != null) { call.reject("A Bluetooth transfer connection is already active."); return; }
        String id = call.getString("deviceId", "");
        int size = call.getInt("size", -1);
        String hash = call.getString("sha256", "");
        if (id.isEmpty() || size < 1 || size > MAX_BLE_BYTES || !hash.matches("(?i)[0-9a-f]{64}")) {
            call.reject("The Bluetooth target or package metadata is invalid."); return;
        }
        try {
            BluetoothManager manager = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
            BluetoothAdapter adapter = manager == null ? null : manager.getAdapter();
            if (adapter == null) { call.reject("Bluetooth is unavailable."); return; }
            connectCall = call;
            connectTimeout = () -> failConnect("The receiving device did not approve the transfer within two minutes.");
            transferHandler.postDelayed(connectTimeout, 120000);
            BluetoothDevice device = adapter.getRemoteDevice(id);
            clientGatt = device.connectGatt(getContext(), false, new BluetoothGattCallback() {
                @Override public void onConnectionStateChange(BluetoothGatt gatt, int status, int newState) {
                    if (status != BluetoothGatt.GATT_SUCCESS) { failConnect("Bluetooth connection failed."); return; }
                    if (newState == BluetoothProfile.STATE_CONNECTED) {
                        if (!gatt.requestMtu(185)) gatt.discoverServices();
                    } else if (newState == BluetoothProfile.STATE_DISCONNECTED) failConnect("The receiving device disconnected.");
                }
                @Override public void onMtuChanged(BluetoothGatt gatt, int mtu, int status) {
                    clientChunkSize = status == BluetoothGatt.GATT_SUCCESS ? Math.max(20, mtu - 3) : 20;
                    gatt.discoverServices();
                }
                @Override public void onServicesDiscovered(BluetoothGatt gatt, int status) {
                    BluetoothGattService service = gatt.getService(SERVICE_UUID);
                    if (status != BluetoothGatt.GATT_SUCCESS || service == null) { failConnect("The receiving device does not support Techy Clicker transfers."); return; }
                    clientControl = service.getCharacteristic(CONTROL_UUID);
                    clientData = service.getCharacteristic(DATA_UUID);
                    if (clientControl == null || clientData == null) { failConnect("The receiving device is missing transfer characteristics."); return; }
                    gatt.setCharacteristicNotification(clientControl, true);
                    BluetoothGattDescriptor descriptor = clientControl.getDescriptor(CCCD_UUID);
                    if (descriptor == null) { failConnect("The receiver does not support transfer notifications."); return; }
                    descriptor.setValue(BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);
                    gatt.writeDescriptor(descriptor);
                }
                @Override public void onDescriptorWrite(BluetoothGatt gatt, BluetoothGattDescriptor descriptor, int status) {
                    if (status != BluetoothGatt.GATT_SUCCESS) { failConnect("Could not subscribe to receiver approval."); return; }
                    try {
                        JSONObject offer = new JSONObject().put("kind", "offer").put("size", size).put("sha256", hash);
                        clientControl.setWriteType(BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT);
                        clientControl.setValue(offer.toString().getBytes(StandardCharsets.UTF_8));
                        gatt.writeCharacteristic(clientControl);
                    } catch (Exception error) { failConnect("Could not send the Bluetooth transfer offer."); }
                }
                @Override public void onCharacteristicWrite(BluetoothGatt gatt, BluetoothGattCharacteristic characteristic, int status) {
                    if (status != BluetoothGatt.GATT_SUCCESS) { failConnect("Bluetooth transfer write failed."); return; }
                    if (sendCall != null && characteristic.getUuid().equals(DATA_UUID)) writeNextChunk(gatt);
                }
                @Override public void onCharacteristicChanged(BluetoothGatt gatt, BluetoothGattCharacteristic characteristic) {
                    handleClientControl(characteristic.getValue());
                }
                @Override public void onCharacteristicChanged(BluetoothGatt gatt, BluetoothGattCharacteristic characteristic, byte[] value) {
                    handleClientControl(value);
                }
            }, BluetoothDevice.TRANSPORT_LE);
        } catch (Exception error) { failConnect("Could not connect to the selected Bluetooth device."); }
    }

    private synchronized void handleClientControl(byte[] value) {
        if (value == null) return;
        try {
            JSONObject packet = new JSONObject(new String(value, StandardCharsets.UTF_8));
            String kind = packet.optString("kind");
            if ("accept".equals(kind) && connectCall != null) {
                connectCall.resolve(new JSObject().put("connected", true).put("accepted", true));
                connectCall = null;
                if (connectTimeout != null) transferHandler.removeCallbacks(connectTimeout);
                connectTimeout = null;
            } else if ("reject".equals(kind)) failConnect("The receiving device declined or rejected the transfer.");
            else if ("complete".equals(kind) && sendCall != null) {
                sendCall.resolve(new JSObject().put("sent", true));
                sendCall = null;
                if (sendTimeout != null) transferHandler.removeCallbacks(sendTimeout);
                sendTimeout = null;
            }
        } catch (Exception ignored) {}
    }

    private synchronized void failConnect(String message) {
        if (connectCall != null) { connectCall.reject(message); connectCall = null; }
        if (connectTimeout != null) { transferHandler.removeCallbacks(connectTimeout); connectTimeout = null; }
        if (sendCall != null) { sendCall.reject(message); sendCall = null; }
        if (sendTimeout != null) { transferHandler.removeCallbacks(sendTimeout); sendTimeout = null; }
        closeClientGatt();
    }

    @PluginMethod
    public synchronized void sendTransfer(PluginCall call) {
        if (clientGatt == null || clientData == null) { call.reject("Connect to a receiving device first."); return; }
        String payload = call.getString("payload", "");
        byte[] bytes = payload.getBytes(StandardCharsets.UTF_8);
        if (bytes.length < 1 || bytes.length > MAX_BLE_BYTES) { call.reject("Bluetooth save package exceeds the 12 MB limit."); return; }
        outgoingBytes = bytes; outgoingOffset = 0; finishSent = false; sendCall = call;
        sendTimeout = () -> failConnect("Bluetooth save transfer timed out. Keep both devices nearby and try again.");
        transferHandler.postDelayed(sendTimeout, 20 * 60 * 1000);
        writeNextChunk(clientGatt);
    }

    private synchronized void writeNextChunk(BluetoothGatt gatt) {
        if (sendCall == null || outgoingBytes == null) return;
        if (outgoingOffset >= outgoingBytes.length) {
            if (finishSent) return;
            try {
                finishSent = true;
                clientControl.setWriteType(BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT);
                clientControl.setValue("{\"kind\":\"finish\"}".getBytes(StandardCharsets.UTF_8));
                if (!gatt.writeCharacteristic(clientControl)) failConnect("Could not finish the Bluetooth transfer.");
            } catch (Exception error) { failConnect("Could not finish the Bluetooth transfer."); }
            return;
        }
        int end = Math.min(outgoingOffset + clientChunkSize, outgoingBytes.length);
        byte[] chunk = java.util.Arrays.copyOfRange(outgoingBytes, outgoingOffset, end);
        clientData.setWriteType(BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT);
        clientData.setValue(chunk);
        if (!gatt.writeCharacteristic(clientData)) { failConnect("Bluetooth transfer stalled while writing data."); return; }
        outgoingOffset = end;
        notifyListeners("transferProgress", new JSObject().put("sent", outgoingOffset).put("total", outgoingBytes.length));
    }

    private synchronized void closeClientGatt() {
        if (clientGatt != null) { try { clientGatt.disconnect(); clientGatt.close(); } catch (Exception ignored) {} }
        clientGatt = null; clientControl = null; clientData = null; outgoingBytes = null; outgoingOffset = 0; finishSent = false; clientChunkSize = 20;
    }

    @PluginMethod
    public synchronized void stopTransfer(PluginCall call) {
        if (connectCall != null) { connectCall.reject("Bluetooth transfer cancelled."); connectCall = null; }
        if (connectTimeout != null) { transferHandler.removeCallbacks(connectTimeout); connectTimeout = null; }
        if (sendCall != null) { sendCall.reject("Bluetooth transfer cancelled."); sendCall = null; }
        if (sendTimeout != null) { transferHandler.removeCallbacks(sendTimeout); sendTimeout = null; }
        closeClientGatt();
        transferAccepted = false;
        incoming.reset();
        controlAssembly.reset();
        expectedControlBytes = 0;
        call.resolve(new JSObject().put("stopped", true));
    }

    @PluginMethod
    public synchronized void stopDiscovery(PluginCall call) {
        stopScan();
        call.resolve(new JSObject().put("scanning", false));
    }

    private synchronized void stopScan() {
        if (scanner != null && callback != null) {
            try { scanner.stopScan(callback); } catch (SecurityException ignored) {}
        }
        callback = null;
        scanner = null;
        nearby.clear();
    }

    @Override
    protected void handleOnDestroy() {
        stopScan();
        stopAdvertising();
        closeClientGatt();
        if (gattServer != null) { try { gattServer.close(); } catch (Exception ignored) {} gattServer = null; gattServiceReady = false; }
        super.handleOnDestroy();
    }
}
