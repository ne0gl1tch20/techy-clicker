package com.ne0gl1tch.techyclicker;

import android.Manifest;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothManager;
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
import android.os.ParcelUuid;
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
                    notifyListeners("advertisingStarted", new JSObject().put("service", SERVICE_UUID.toString()));
                }
                @Override public void onStartFailure(int errorCode) {
                    notifyListeners("advertisingError", new JSObject().put("code", errorCode));
                }
            };
            advertiser.startAdvertising(settings, data, advertiseCallback);
            call.resolve(new JSObject().put("advertising", true));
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
        if (advertiser != null && advertiseCallback != null) {
            try { advertiser.stopAdvertising(advertiseCallback); } catch (SecurityException ignored) {}
        }
        advertiseCallback = null;
        advertiser = null;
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
        super.handleOnDestroy();
    }
}
