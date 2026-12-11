package com.ne0gl1tch.techyclicker;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.OpenableColumns;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final String UPDATE_PREFS = "TechyClickerBundleUpdates";
    private static final String PREVIOUS_PATH = "previousServerPath";
    private static final String PREVIOUS_VERSION = "previousVersion";
    private static final String ACTIVE_VERSION = "activeVersion";
    private static final String ATTEMPTS = "installAttempts";
    private static final String SHARE_PREFS = "TechyClickerSharedAudio";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        recoverInterruptedUpdate();
        registerPlugin(BundleUpdaterPlugin.class);
        registerPlugin(SharedAudioPlugin.class);
        super.onCreate(savedInstanceState);
        handleAudioShare(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleAudioShare(intent);
    }

    private void handleAudioShare(Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (!Intent.ACTION_SEND.equals(action) && !Intent.ACTION_SEND_MULTIPLE.equals(action)) return;
        String type = intent.getType();
        if (type == null || !type.startsWith("audio/")) return;
        ArrayList<Uri> uris = new ArrayList<>();
        if (Intent.ACTION_SEND.equals(action)) {
            Uri uri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (uri != null) uris.add(uri);
        } else {
            ArrayList<Uri> shared = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (shared != null) uris.addAll(shared);
        }
        if (uris.isEmpty()) return;
        JSONArray pending;
        SharedPreferences prefs = getSharedPreferences(SHARE_PREFS, Context.MODE_PRIVATE);
        try { pending = new JSONArray(prefs.getString("pending", "[]")); }
        catch (Exception error) { pending = new JSONArray(); }
        for (Uri uri : uris) {
            try {
                JSONObject item = copySharedAudio(uri, type);
                if (item != null) pending.put(item);
            } catch (Exception error) {
                android.util.Log.w("TechyClicker", "Could not import shared audio URI", error);
            }
        }
        prefs.edit().putString("pending", pending.toString()).apply();
    }

    private JSONObject copySharedAudio(Uri uri, String mime) throws Exception {
        String name = "shared-audio-" + UUID.randomUUID();
        try (Cursor cursor = getContentResolver().query(uri, null, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int column = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (column >= 0) {
                    String supplied = cursor.getString(column);
                    if (supplied != null && !supplied.trim().isEmpty()) name = supplied.replaceAll("[\\\\/:*?\"<>|]", "_");
                }
            }
        }
        File directory = new File(getFilesDir(), "shared-audio");
        if (!directory.exists() && !directory.mkdirs()) throw new IllegalStateException("Cannot create private audio folder.");
        String extension = "";
        int dot = name.lastIndexOf('.');
        if (dot >= 0) extension = name.substring(dot);
        File target = new File(directory, UUID.randomUUID() + extension);
        long copied = 0;
        try (InputStream input = getContentResolver().openInputStream(uri);
             FileOutputStream output = new FileOutputStream(target)) {
            if (input == null) throw new IllegalStateException("Shared audio file could not be opened.");
            byte[] buffer = new byte[32768];
            int count;
            while ((count = input.read(buffer)) != -1) {
                copied += count;
                if (copied > 250L * 1024L * 1024L) throw new IllegalStateException("Shared audio file exceeds 250 MB.");
                output.write(buffer, 0, count);
            }
        }
        JSONObject item = new JSONObject();
        item.put("path", target.getAbsolutePath());
        item.put("name", name);
        item.put("mime", mime);
        item.put("size", copied);
        return item;
    }

    private void recoverInterruptedUpdate() {
        SharedPreferences updatePrefs = getSharedPreferences(UPDATE_PREFS, Context.MODE_PRIVATE);
        if (!updatePrefs.contains(PREVIOUS_PATH)) return;

        int attempts = updatePrefs.getInt(ATTEMPTS, 0);
        if (attempts < 1) {
            updatePrefs.edit().putInt(ATTEMPTS, attempts + 1).commit();
            return;
        }

        String previousPath = updatePrefs.getString(PREVIOUS_PATH, "builtin");
        String previousVersion = updatePrefs.getString(PREVIOUS_VERSION, "builtin");
        SharedPreferences webViewPrefs = getSharedPreferences(
            com.getcapacitor.plugin.WebView.WEBVIEW_PREFS_NAME, Context.MODE_PRIVATE
        );
        if ("builtin".equals(previousPath)) {
            webViewPrefs.edit().remove(com.getcapacitor.plugin.WebView.CAP_SERVER_PATH).commit();
        } else {
            webViewPrefs.edit().putString(com.getcapacitor.plugin.WebView.CAP_SERVER_PATH, previousPath).commit();
        }
        updatePrefs.edit().putString(ACTIVE_VERSION, previousVersion)
            .remove(PREVIOUS_PATH).remove(PREVIOUS_VERSION).remove(ATTEMPTS).commit();
    }
}
