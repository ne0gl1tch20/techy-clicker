package com.ne0gl1tch.techyclicker;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/** App-private JSON preferences, independent from WebView storage and save slots. */
@CapacitorPlugin(name = "AppPreferences")
public class AppPreferencesPlugin extends Plugin {
    private static final String FILE_NAME = "app-preferences.json";
    private final Object lock = new Object();

    private File preferenceFile() {
        return new File(getContext().getFilesDir(), FILE_NAME);
    }

    private JSONObject readPreferences() throws Exception {
        File file = preferenceFile();
        if (!file.isFile()) return new JSONObject();
        long length = file.length();
        if (length > 1024L * 1024L) throw new IllegalStateException("App preferences file is unexpectedly large.");
        byte[] bytes = new byte[(int) length];
        try (FileInputStream input = new FileInputStream(file)) {
            int offset = 0;
            while (offset < bytes.length) {
                int count = input.read(bytes, offset, bytes.length - offset);
                if (count < 0) break;
                offset += count;
            }
            if (offset != bytes.length) throw new IllegalStateException("App preferences file could not be read completely.");
        }
        return new JSONObject(new String(bytes, StandardCharsets.UTF_8));
    }

    private void writePreferences(JSONObject preferences) throws Exception {
        File target = preferenceFile();
        File temporary = new File(getContext().getFilesDir(), FILE_NAME + ".tmp");
        byte[] bytes = preferences.toString(2).getBytes(StandardCharsets.UTF_8);
        try (FileOutputStream output = new FileOutputStream(temporary, false)) {
            output.write(bytes);
            output.flush();
            output.getFD().sync();
        }
        if (target.exists() && !target.delete()) {
            temporary.delete();
            throw new IllegalStateException("Existing app preferences file could not be replaced.");
        }
        if (!temporary.renameTo(target)) {
            temporary.delete();
            throw new IllegalStateException("App preferences file could not be committed.");
        }
    }

    @PluginMethod
    public void getString(PluginCall call) {
        String key = call.getString("key");
        if (key == null || key.trim().isEmpty()) {
            call.reject("A preference key is required.");
            return;
        }
        synchronized (lock) {
            try {
                JSONObject preferences = readPreferences();
                JSObject result = new JSObject();
                if (preferences.has(key) && !preferences.isNull(key)) result.put("value", preferences.getString(key));
                call.resolve(result);
            } catch (Exception error) {
                call.reject("Could not read app preferences JSON.", error);
            }
        }
    }

    @PluginMethod
    public void setString(PluginCall call) {
        String key = call.getString("key");
        String value = call.getString("value");
        if (key == null || key.trim().isEmpty() || value == null) {
            call.reject("A preference key and string value are required.");
            return;
        }
        synchronized (lock) {
            try {
                JSONObject preferences = readPreferences();
                preferences.put(key, value);
                writePreferences(preferences);
                call.resolve();
            } catch (Exception error) {
                call.reject("Could not write app preferences JSON.", error);
            }
        }
    }
}
