package com.ne0gl1tch.techyclicker;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.annotation.ActivityCallback;
import android.app.Activity;
import android.database.Cursor;
import android.provider.DocumentsContract;
import android.util.Base64;
import java.io.File;
import java.io.OutputStream;
import org.json.JSONObject;
import com.getcapacitor.annotation.CapacitorPlugin;
import android.content.SharedPreferences;
import android.content.Intent;
import android.content.ContentValues;
import android.net.Uri;
import android.provider.Settings;
import android.provider.MediaStore;
import android.os.Environment;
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
    public void openStorageFolderPicker(PluginCall call) {
        try {
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
                | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
            startActivityForResult(call, intent, "handleStorageFolderPickerResult");
        } catch (Exception error) {
            call.reject("Could not open Android Files folder picker.", error);
        }
    }

    @ActivityCallback
    private void handleStorageFolderPickerResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null
            || result.getData().getData() == null) {
            JSObject response = new JSObject();
            response.put("cancelled", true);
            call.resolve(response);
            return;
        }
        Uri treeUri = result.getData().getData();
        try {
            int flags = result.getData().getFlags()
                & (Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            getContext().getContentResolver().takePersistableUriPermission(treeUri, flags);
            getContext().getSharedPreferences(PREFS, 0).edit().putString("userFilesTreeUri", treeUri.toString()).apply();
            JSObject response = new JSObject();
            response.put("cancelled", false);
            response.put("uri", treeUri.toString());
            response.put("readable", (flags & Intent.FLAG_GRANT_READ_URI_PERMISSION) != 0);
            response.put("writable", (flags & Intent.FLAG_GRANT_WRITE_URI_PERMISSION) != 0);
            call.resolve(response);
        } catch (Exception error) {
            call.reject("The selected folder permission could not be retained.", error);
        }
    }


    @PluginMethod
    public void getUserFilesFolder(PluginCall call) {
        String uri = getContext().getSharedPreferences(PREFS, 0).getString("userFilesTreeUri", null);
        JSObject result = new JSObject();
        result.put("configured", uri != null && !uri.isEmpty());
        if (uri != null) result.put("uri", uri);
        call.resolve(result);
    }

    @PluginMethod
    public void writeUserFile(PluginCall call) {
        String fileName = call.getString("fileName");
        String mimeType = call.getString("mimeType");
        if (mimeType == null || mimeType.isEmpty()) mimeType = "application/octet-stream";
        String encoded = call.getString("dataBase64");
        String treeValue = getContext().getSharedPreferences(PREFS, 0).getString("userFilesTreeUri", null);
        if (treeValue == null || treeValue.isEmpty()) {
            call.reject("Choose a shared folder in the Files section first.");
            return;
        }
        if (fileName == null || fileName.trim().isEmpty() || fileName.contains("/") || fileName.contains("\\")
            || encoded == null || encoded.isEmpty()) {
            call.reject("A valid file name and file data are required.");
            return;
        }
        try {
            byte[] bytes = Base64.decode(encoded, Base64.DEFAULT);
            if (bytes.length > 20 * 1024 * 1024) {
                call.reject("Each exported file must be smaller than 20 MB.");
                return;
            }
            Uri treeUri = Uri.parse(treeValue);
            String rootId = DocumentsContract.getTreeDocumentId(treeUri);
            Uri rootDocument = DocumentsContract.buildDocumentUriUsingTree(treeUri, rootId);
            Uri childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, rootId);
            try (Cursor cursor = getContext().getContentResolver().query(
                childrenUri,
                new String[] { DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME },
                null, null, null
            )) {
                if (cursor != null) {
                    while (cursor.moveToNext()) {
                        String existingName = cursor.getString(1);
                        if (fileName.equals(existingName)) {
                            Uri existing = DocumentsContract.buildDocumentUriUsingTree(treeUri, cursor.getString(0));
                            DocumentsContract.deleteDocument(getContext().getContentResolver(), existing);
                            break;
                        }
                    }
                }
            }
            Uri created = DocumentsContract.createDocument(getContext().getContentResolver(), rootDocument, mimeType, fileName);
            if (created == null) throw new IllegalStateException("The selected folder could not create a file.");
            try (OutputStream output = getContext().getContentResolver().openOutputStream(created, "w")) {
                if (output == null) throw new IllegalStateException("The selected file could not be opened for writing.");
                output.write(bytes);
                output.flush();
            }
            JSObject response = new JSObject();
            response.put("fileName", fileName);
            response.put("bytesWritten", bytes.length);
            call.resolve(response);
        } catch (Exception error) {
            call.reject("Could not export " + fileName + " to the selected folder.", error);
        }
    }


    // Export into public Downloads so Samsung My Files, Android Files and
    // third-party file managers (including Total Commander) can browse it.
    // This is intentionally separate from the app-private data directory.
    @PluginMethod
    public void writeSharedFile(PluginCall call) {
        String fileName = call.getString("fileName");
        String mimeType = call.getString("mimeType");
        if (mimeType == null || mimeType.isEmpty()) mimeType = "application/octet-stream";
        String encoded = call.getString("dataBase64");
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.reject("Public shared export requires Android 10 or newer. Use the folder picker on older Android versions.");
            return;
        }
        if (fileName == null || fileName.trim().isEmpty() || fileName.contains("/") || fileName.contains("\\\\")
            || encoded == null || encoded.isEmpty()) {
            call.reject("A valid file name and file data are required.");
            return;
        }
        Uri created = null;
        try {
            byte[] bytes = Base64.decode(encoded, Base64.DEFAULT);
            if (bytes.length > 20 * 1024 * 1024) {
                call.reject("Each exported file must be smaller than 20 MB.");
                return;
            }
            String relativePath = Environment.DIRECTORY_DOWNLOADS + "/Techy Clicker/";
            Uri collection = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
            String selection = MediaStore.MediaColumns.DISPLAY_NAME + "=? AND "
                + MediaStore.MediaColumns.RELATIVE_PATH + "=?";
            String[] selectionArgs = new String[] { fileName, relativePath };
            try (Cursor cursor = getContext().getContentResolver().query(
                collection, new String[] { MediaStore.MediaColumns._ID },
                selection, selectionArgs, null
            )) {
                if (cursor != null && cursor.moveToFirst()) {
                    long id = cursor.getLong(0);
                    getContext().getContentResolver().delete(
                        Uri.withAppendedPath(collection, Long.toString(id)), null, null
                    );
                }
            }
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, fileName);
            values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
            values.put(MediaStore.MediaColumns.RELATIVE_PATH, relativePath);
            values.put(MediaStore.MediaColumns.IS_PENDING, 1);
            created = getContext().getContentResolver().insert(collection, values);
            if (created == null) throw new IllegalStateException("Android could not create the shared file.");
            try (OutputStream output = getContext().getContentResolver().openOutputStream(created, "w")) {
                if (output == null) throw new IllegalStateException("The shared file could not be opened.");
                output.write(bytes);
                output.flush();
            }
            ContentValues published = new ContentValues();
            published.put(MediaStore.MediaColumns.IS_PENDING, 0);
            getContext().getContentResolver().update(created, published, null, null);
            JSObject response = new JSObject();
            response.put("fileName", fileName);
            response.put("bytesWritten", bytes.length);
            response.put("relativePath", relativePath);
            call.resolve(response);
        } catch (Exception error) {
            if (created != null) {
                try { getContext().getContentResolver().delete(created, null, null); } catch (Exception ignored) { }
            }
            call.reject("Could not export " + fileName + " to shared Downloads.", error);
        }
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
