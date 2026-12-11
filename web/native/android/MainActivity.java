package com.ne0gl1tch.techyclicker;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BundleUpdaterPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
