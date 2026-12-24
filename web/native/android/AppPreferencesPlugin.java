package com.ne0gl1tch.techyclicker;

import android.util.AtomicFile;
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

    private AtomicFile preferenceFile() {
        return new AtomicFile(new File(getContext().getFilesDir(), FILE_NAME));
    }

    private JSONObject readPreferences() throws Exception {
        AtomicFile file = preferenceFile();
        if (!file.getBaseFile().isFile()) return new JSONObject();
        long length = file.getBaseFile().length();
        if (length > 1024L * 1024L) throw new IllegalStateException("App preferences file is unexpectedly large.");
        byte[] bytes = new byte[(int) length];
        try (FileInputStream input = file.openRead()) {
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
        AtomicFile target = preferenceFile();
        byte[] bytes = preferences.toString(2).getBytes(StandardCharsets.UTF_8);
        FileOutputStream output = null;
        try {
            output = target.startWrite();
            output.write(bytes);
            output.flush();
            target.finishWrite(output);
        } catch (Exception error) {
            if (output != null) target.failWrite(output);
            throw error;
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
