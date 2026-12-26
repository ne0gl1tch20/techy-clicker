package com.ne0gl1tch.techyclicker;

import android.app.ActivityManager;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.BatteryManager;
import android.os.Build;
import android.os.PowerManager;
import android.os.Process;
import android.os.SystemClock;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "DevicePerformance")
public class DevicePerformancePlugin extends Plugin {
    private long previousCpuMs = -1;
    private long previousElapsedMs = -1;

    @PluginMethod
    public synchronized void getMetrics(PluginCall call) {
        try {
            Context context = getContext();
            JSObject result = new JSObject();
            PowerManager power = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
            ActivityManager activity = (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
            long elapsed = SystemClock.elapsedRealtime();
            long cpu = Process.getElapsedCpuTime();
            double appCpu = -1;
            if (previousCpuMs >= 0 && previousElapsedMs >= 0 && elapsed > previousElapsedMs) {
                long cpuDelta = Math.max(0, cpu - previousCpuMs);
                int cores = Math.max(1, Runtime.getRuntime().availableProcessors());
                appCpu = Math.min(100, (cpuDelta * 100.0) / ((elapsed - previousElapsedMs) * cores));
            }
            previousCpuMs = cpu;
            previousElapsedMs = elapsed;
            result.put("appCpuPercent", appCpu);
            result.put("cpuSupported", true);
            result.put("powerSaveMode", power != null && power.isPowerSaveMode());
            result.put("thermalStatus", Build.VERSION.SDK_INT >= 29 && power != null ? power.getCurrentThermalStatus() : -1);
            result.put("charging", false);
            Intent battery = context.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
            if (battery != null) {
                int level = battery.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
                int scale = battery.getIntExtra(BatteryManager.EXTRA_SCALE, -1);
                int temperature = battery.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, -1);
                int status = battery.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
                if (level >= 0 && scale > 0) result.put("batteryLevel", level / (double) scale);
                if (temperature >= 0) result.put("batteryTemperatureC", temperature / 10.0);
                boolean charging = status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL;
                result.put("charging", charging);
            }
            if (activity != null) {
                ActivityManager.MemoryInfo memory = new ActivityManager.MemoryInfo();
                activity.getMemoryInfo(memory);
                if (memory.totalMem > 0) result.put("memoryAvailablePercent", memory.availMem * 100.0 / memory.totalMem);
                result.put("lowMemory", memory.lowMemory);
            }
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Device performance metrics are unavailable.", error);
        }
    }
}
