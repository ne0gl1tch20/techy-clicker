package com.ne0gl1tch.techyclicker;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import java.io.File;
import org.json.JSONObject;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;

@CapacitorPlugin(name = "SharedAudio")
public class SharedAudioPlugin extends Plugin {
    private static final String PREFS = "TechyClickerSharedAudio";

    @PluginMethod
    public void getPendingFiles(PluginCall call) {
        String raw = getContext().getSharedPreferences(PREFS, 0).getString("pending", "[]");
        try {
            JSObject result = new JSObject();
            result.put("files", new JSArray(new JSONArray(raw)));
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Could not read shared audio files.", error);
        }
    }

    @PluginMethod
    public void clearPendingFiles(PluginCall call) {
        try {
            String raw = getContext().getSharedPreferences(PREFS, 0).getString("pending", "[]");
            JSONArray files = new JSONArray(raw);
            for (int i = 0; i < files.length(); i++) {
                JSONObject item = files.optJSONObject(i);
                if (item != null) {
                    String path = item.optString("path", "");
                    if (!path.isEmpty()) new File(path).delete();
                }
            }
        } catch (Exception ignored) { }
        getContext().getSharedPreferences(PREFS, 0).edit().remove("pending").apply();
        call.resolve();
    }
}
