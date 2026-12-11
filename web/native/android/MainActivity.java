package com.ne0gl1tch.techyclicker;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final String UPDATE_PREFS = "TechyClickerBundleUpdates";
    private static final String PREVIOUS_PATH = "previousServerPath";
    private static final String PREVIOUS_VERSION = "previousVersion";
    private static final String ACTIVE_VERSION = "activeVersion";
    private static final String ATTEMPTS = "installAttempts";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        recoverInterruptedUpdate();
        registerPlugin(BundleUpdaterPlugin.class);
        super.onCreate(savedInstanceState);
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
