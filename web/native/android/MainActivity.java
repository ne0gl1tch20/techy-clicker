package com.ne0gl1tch.techyclicker;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.view.View;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.io.FileOutputStream;
import java.io.FileInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.UUID;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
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
        registerPlugin(DevicePerformancePlugin.class);
        registerPlugin(NearbyBluetoothPlugin.class);
        registerPlugin(NearbyWifiPlugin.class);
        registerPlugin(SaveStoragePlugin.class);
        super.onCreate(savedInstanceState);
        configureSystemBars();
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

    private void configureSystemBars() {
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.rgb(16, 20, 24));
        if (android.os.Build.VERSION.SDK_INT >= 29) {
            getWindow().setNavigationBarContrastEnforced(false);
        }
        View decor = getWindow().getDecorView();
        decor.setSystemUiVisibility(decor.getSystemUiVisibility()
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        decor.setSystemUiVisibility(decor.getSystemUiVisibility()
            & ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
            & ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
    }

    private boolean isUsableBundle(String path) {
        if (path == null || path.isEmpty() || "public".equals(path)) return false;
        File root = new File(path);
        File index = new File(root, "index.html");
        if (!index.isFile()) return false;
        try {
            String html = readUtf8File(index);
            Matcher matcher = Pattern.compile("(?:src|href)\\s*=\\s*[\"']([^\"']+)[\"']", Pattern.CASE_INSENSITIVE).matcher(html);
            String canonicalRoot = root.getCanonicalPath() + File.separator;
            while (matcher.find()) {
                String reference = matcher.group(1).trim();
                if (reference.isEmpty() || reference.startsWith("#") || reference.startsWith("data:")
                    || reference.startsWith("http:") || reference.startsWith("https:") || reference.startsWith("//")) continue;
                String localPath = reference.split("[?#]", 2)[0];
                if (localPath.isEmpty()) continue;
                File asset = new File(root, localPath);
                String canonicalAsset = asset.getCanonicalPath();
                if (!canonicalAsset.startsWith(canonicalRoot) || !asset.isFile()) return false;
            }
            return true;
        } catch (Exception error) {
            android.util.Log.w("TechyClicker", "Could not validate installed game bundle assets.", error);
            return false;
        }
    }

    private String readUtf8File(File file) throws Exception {
        try (InputStream input = new FileInputStream(file);
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int count;
            while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
            return output.toString("UTF-8");
        }
    }

    private void restoreBundlePath(SharedPreferences webViewPrefs, String path) {
        if (isUsableBundle(path)) {
            webViewPrefs.edit().putString(com.getcapacitor.plugin.WebView.CAP_SERVER_PATH, path).commit();
        } else {
            webViewPrefs.edit().remove(com.getcapacitor.plugin.WebView.CAP_SERVER_PATH).commit();
        }
    }

    private void recoverInterruptedUpdate() {
        SharedPreferences updatePrefs = getSharedPreferences(UPDATE_PREFS, Context.MODE_PRIVATE);
        SharedPreferences webViewPrefs = getSharedPreferences(
            com.getcapacitor.plugin.WebView.WEBVIEW_PREFS_NAME, Context.MODE_PRIVATE
        );
        String activePath = webViewPrefs.getString(com.getcapacitor.plugin.WebView.CAP_SERVER_PATH, "public");

        if (updatePrefs.contains(PREVIOUS_PATH)) {
            // A missing or incomplete active bundle cannot be loaded by the WebView.
            // Restore the last known-good bundle before Capacitor creates its WebView.
            if (!isUsableBundle(activePath)) {
                String previousPath = updatePrefs.getString(PREVIOUS_PATH, "builtin");
                String previousVersion = updatePrefs.getString(PREVIOUS_VERSION, "builtin");
                boolean previousUsable = isUsableBundle(previousPath);
                restoreBundlePath(webViewPrefs, previousUsable ? previousPath : "builtin");
                updatePrefs.edit().putString(ACTIVE_VERSION, previousUsable ? previousVersion : "builtin")
                    .remove(PREVIOUS_PATH).remove(PREVIOUS_VERSION).remove(ATTEMPTS).commit();
                android.util.Log.w("TechyClicker", "Recovered an incomplete game bundle before WebView startup.");
                return;
            }

            int attempts = updatePrefs.getInt(ATTEMPTS, 0);
            if (attempts < 1) {
                updatePrefs.edit().putInt(ATTEMPTS, attempts + 1).commit();
                return;
            }

            String previousPath = updatePrefs.getString(PREVIOUS_PATH, "builtin");
            String previousVersion = updatePrefs.getString(PREVIOUS_VERSION, "builtin");
            boolean previousUsable = isUsableBundle(previousPath);
            restoreBundlePath(webViewPrefs, previousUsable ? previousPath : "builtin");
            updatePrefs.edit().putString(ACTIVE_VERSION, previousUsable ? previousVersion : "builtin")
                .remove(PREVIOUS_PATH).remove(PREVIOUS_VERSION).remove(ATTEMPTS).commit();
            android.util.Log.w("TechyClicker", "Rolled back a game bundle after an unsuccessful startup.");
            return;
        }

        String activeVersion = updatePrefs.getString(ACTIVE_VERSION, "builtin");
        if (!"builtin".equals(activeVersion) && !isUsableBundle(activePath)) {
            restoreBundlePath(webViewPrefs, "builtin");
            updatePrefs.edit().putString(ACTIVE_VERSION, "builtin").commit();
            android.util.Log.w("TechyClicker", "The installed game bundle is missing its entry point. Restored the APK bootstrap.");
        }
    }
}
