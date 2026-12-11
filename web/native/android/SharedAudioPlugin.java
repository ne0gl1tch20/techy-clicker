package com.ne0gl1tch.techyclicker;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import java.io.File;
import org.json.JSONObject;
import com.getcapacitor.annotation.CapacitorPlugin;
import android.content.SharedPreferences;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import android.media.AudioManager;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.os.Build;
import org.json.JSONArray;

@CapacitorPlugin(name = "SharedAudio")
public class SharedAudioPlugin extends Plugin {
    private static final String PREFS = "TechyClickerSharedAudio";
    private AudioManager audioManager;
    private AudioFocusRequest audioFocusRequest;
    private AudioManager.OnAudioFocusChangeListener audioFocusListener;
    private boolean hasAudioFocus = false;


    @PluginMethod
    public void requestAudioFocus(PluginCall call) {
        try {
            if (audioManager == null) {
                audioManager = (AudioManager) getContext().getSystemService(getContext().AUDIO_SERVICE);
                audioFocusListener = change -> {
                    JSObject event = new JSObject();
                    String state;
                    if (change == AudioManager.AUDIOFOCUS_GAIN) state = "gain";
                    else if (change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK) state = "duck";
                    else if (change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) state = "transient-loss";
                    else if (change == AudioManager.AUDIOFOCUS_LOSS) state = "loss";
                    else state = "unknown";
                    event.put("change", state);
                    notifyListeners("audioFocusChanged", event);
                    if (change == AudioManager.AUDIOFOCUS_LOSS) hasAudioFocus = false;
                };
            }
            int result;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (audioFocusRequest == null) {
                    AudioAttributes attributes = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                        .build();
                    audioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                        .setAudioAttributes(attributes)
                        .setOnAudioFocusChangeListener(audioFocusListener)
                        .setWillPauseWhenDucked(true)
                        .build();
                }
                result = audioManager.requestAudioFocus(audioFocusRequest);
            } else {
                result = audioManager.requestAudioFocus(audioFocusListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN);
            }
            hasAudioFocus = result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
            JSObject response = new JSObject();
            response.put("granted", hasAudioFocus);
            call.resolve(response);
        } catch (Exception error) {
            call.reject("Could not request Android audio focus.", error);
        }
    }

    @PluginMethod
    public void abandonAudioFocus(PluginCall call) {
        try {
            if (audioManager != null && audioFocusListener != null) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && audioFocusRequest != null) {
                    audioManager.abandonAudioFocusRequest(audioFocusRequest);
                } else {
                    audioManager.abandonAudioFocus(audioFocusListener);
                }
            }
            hasAudioFocus = false;
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not release Android audio focus.", error);
        }
    }

    @PluginMethod
    public void getLauncherProfile(PluginCall call) {
        String value = getContext().getSharedPreferences(PREFS, 0).getString("launcherProfile", null);
        JSObject result = new JSObject();
        if (value != null) result.put("value", value);
        call.resolve(result);
    }

    @PluginMethod
    public void setLauncherProfile(PluginCall call) {
        String value = call.getString("value");
        if (value == null || value.isEmpty()) {
            call.reject("Launcher profile value is required.");
            return;
        }
        getContext().getSharedPreferences(PREFS, 0).edit().putString("launcherProfile", value).apply();
        call.resolve();
    }

    @PluginMethod
    public void openAppInfo(PluginCall call) {
        try {
            Intent intent = new Intent(
                Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:" + getContext().getPackageName())
            );
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not open Android App info.", error);
        }
    }

    @PluginMethod
    public void getPendingFiles(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS, 0);
        String raw = prefs.getString("pending", "[]");
        try {
            JSONArray files = new JSONArray(raw);
            JSObject result = new JSObject();
            result.put("files", files);
            call.resolve(result);
        } catch (Exception error) {
            android.util.Log.w("TechyClicker", "Pending shared-audio list was invalid; resetting it.", error);
            prefs.edit().putString("pending", "[]").apply();
            JSObject result = new JSObject();
            result.put("files", new JSONArray());
            call.resolve(result);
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
