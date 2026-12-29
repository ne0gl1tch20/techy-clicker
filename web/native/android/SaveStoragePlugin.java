package com.ne0gl1tch.techyclicker;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;

@CapacitorPlugin(name = "SaveStorage")
public class SaveStoragePlugin extends Plugin {
    private static final int MAX_BYTES = 64 * 1024 * 1024;

    private File saveFile(String key) throws Exception {
        if (key == null || !key.matches("[a-zA-Z0-9._-]{1,80}")) {
            throw new IllegalArgumentException("Invalid save storage key.");
        }
        File directory = new File(getContext().getFilesDir(), "save-storage");
        if (!directory.exists() && !directory.mkdirs()) throw new IllegalStateException("Cannot create private save storage.");
        return new File(directory, key + ".json");
    }

    @PluginMethod
    public void read(PluginCall call) {
        try {
            File file = saveFile(call.getString("key"));
            if (!file.isFile()) {
                call.resolve(new JSObject().put("found", false));
                return;
            }
            long size = file.length();
            if (size > MAX_BYTES) throw new IllegalStateException("Stored save data exceeds the 64 MB safety limit.");
            byte[] bytes = Files.readAllBytes(file.toPath());
            call.resolve(new JSObject().put("found", true).put("value", new String(bytes, StandardCharsets.UTF_8)));
        } catch (Exception error) {
            call.reject("Could not read private save storage: " + error.getMessage(), error);
        }
    }

    @PluginMethod
    public void write(PluginCall call) {
        File temporary = null;
        try {
            String value = call.getString("value");
            if (value == null) throw new IllegalArgumentException("Save storage value is required.");
            byte[] bytes = value.getBytes(StandardCharsets.UTF_8);
            if (bytes.length > MAX_BYTES) throw new IllegalArgumentException("Save data exceeds the 64 MB safety limit.");
            File target = saveFile(call.getString("key"));
            temporary = new File(target.getParentFile(), target.getName() + ".tmp");
            Files.write(temporary.toPath(), bytes);
            try {
                Files.move(temporary.toPath(), target.toPath(), StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
            } catch (Exception atomicError) {
                Files.move(temporary.toPath(), target.toPath(), StandardCopyOption.REPLACE_EXISTING);
            }
            call.resolve(new JSObject().put("written", true).put("bytes", bytes.length));
        } catch (Exception error) {
            if (temporary != null) try { Files.deleteIfExists(temporary.toPath()); } catch (Exception ignored) {}
            call.reject("Could not write private save storage: " + error.getMessage(), error);
        }
    }

    @PluginMethod
    public void remove(PluginCall call) {
        try {
            File file = saveFile(call.getString("key"));
            boolean deleted = !file.exists() || file.delete();
            if (!deleted) throw new IllegalStateException("Stored save data could not be deleted.");
            call.resolve(new JSObject().put("deleted", true));
        } catch (Exception error) {
            call.reject("Could not delete private save storage: " + error.getMessage(), error);
        }
    }
}
