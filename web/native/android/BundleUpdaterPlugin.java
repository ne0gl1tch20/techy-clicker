package com.ne0gl1tch.techyclicker;

import android.content.Context;
import android.system.Os;
import android.system.StructStat;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import androidx.core.content.FileProvider;
import android.app.AlertDialog;
import android.app.Activity;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.HashSet;
import java.util.Set;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

@CapacitorPlugin(name = "BundleUpdater")
public class BundleUpdaterPlugin extends Plugin {
    private static final String PREFS = "TechyClickerBundleUpdates";
    private static final String APK_PREFS = "TechyClickerApkUpdates";
    private static final String ACTIVE = "activeVersion";
    private static final String PREVIOUS_PATH = "previousServerPath";
    private static final String PREVIOUS_VERSION = "previousVersion";
    private static final String STAGED_VERSION = "stagedVersion";
    private static final long MAX_ARCHIVE_BYTES = 80L * 1024L * 1024L;
    private static final ExecutorService IO = Executors.newCachedThreadPool();
    private static final AtomicBoolean INSTALL_IN_PROGRESS = new AtomicBoolean(false);
    private static final AtomicBoolean APK_CANCELLED = new AtomicBoolean(false);
    private static final AtomicBoolean APK_DOWNLOAD_IN_PROGRESS = new AtomicBoolean(false);
    private static volatile File DOWNLOADED_APK = null;



    @PluginMethod
    public void getNetworkStatus(PluginCall call) {
        try {
            android.net.ConnectivityManager manager = (android.net.ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
            android.net.Network network = manager == null ? null : manager.getActiveNetwork();
            android.net.NetworkCapabilities capabilities = network == null ? null : manager.getNetworkCapabilities(network);
            JSObject result = new JSObject();
            result.put("wifi", capabilities != null && capabilities.hasTransport(android.net.NetworkCapabilities.TRANSPORT_WIFI));
            result.put("connected", capabilities != null && (capabilities.hasTransport(android.net.NetworkCapabilities.TRANSPORT_WIFI)
                || capabilities.hasTransport(android.net.NetworkCapabilities.TRANSPORT_CELLULAR)
                || capabilities.hasTransport(android.net.NetworkCapabilities.TRANSPORT_ETHERNET)));
            call.resolve(result);
        } catch (Exception error) { call.reject("Could not read network status.", error); }
    }

    @PluginMethod
    public void checkAppUpdate(PluginCall call) {
        IO.execute(() -> {
            HttpURLConnection connection = null;
            try {
                URL url = new URL("https://api.github.com/repos/ne0gl1tch20/techy-clicker/releases/tags/debug-latest");
                connection = (HttpURLConnection) url.openConnection();
                connection.setConnectTimeout(8000);
                connection.setReadTimeout(12000);
                connection.setUseCaches(false);
                connection.setRequestProperty("Accept", "application/vnd.github+json");
                connection.setRequestProperty("User-Agent", "Techy-Clicker-Android-Updater");
                connection.setRequestProperty("X-GitHub-Api-Version", "2022-11-28");
                int status = connection.getResponseCode();
                if (status == 404) throw new IllegalStateException("No Debug APK is published yet.");
                if (status != 200) throw new IllegalStateException("GitHub release check returned HTTP " + status);
                org.json.JSONObject release = new org.json.JSONObject(readStream(connection.getInputStream(), 1024 * 1024));
                org.json.JSONArray assets = release.optJSONArray("assets");
                org.json.JSONObject apk = null;
                if (assets != null) for (int i = 0; i < assets.length(); i++) {
                    org.json.JSONObject candidate = assets.optJSONObject(i);
                    String name = candidate == null ? "" : candidate.optString("name", "");
                    if (name.matches("(?i)techy-clicker-android-v[0-9]+\\.[0-9]+\\.[0-9]+-build-[0-9]+-[a-f0-9]+\\.apk")) { apk = candidate; break; }
                }
                if (apk == null) throw new IllegalStateException("The Debug release does not contain a compatible APK asset.");
                String name = apk.getString("name");
                Matcher matcher = Pattern.compile("(?i)-v([0-9]+\\.[0-9]+\\.[0-9]+)-build-([0-9]+)-").matcher(name);
                if (!matcher.find()) throw new IllegalStateException("APK filename does not contain version and build metadata.");
                long latestBuild = Long.parseLong(matcher.group(2));
                PackageInfo installed = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
                long installedBuild = Build.VERSION.SDK_INT >= 28 ? installed.getLongVersionCode() : installed.versionCode;
                String installedVersion = installed.versionName == null ? "0.0.0" : installed.versionName;
                boolean newer = latestBuild > installedBuild || compareVersion(matcher.group(1), installedVersion) > 0;
                JSObject result = new JSObject();
                result.put("updateAvailable", newer);
                result.put("version", matcher.group(1));
                result.put("buildNumber", latestBuild);
                result.put("installedVersion", installedVersion);
                result.put("installedBuildNumber", installedBuild);
                result.put("name", name);
                result.put("url", apk.getString("browser_download_url"));
                result.put("sizeBytes", apk.optLong("size", 0));
                result.put("digest", apk.isNull("digest") ? "" : apk.optString("digest", ""));
                result.put("htmlUrl", release.optString("html_url", ""));
                call.resolve(result);
            } catch (Exception error) { call.reject("Could not check the latest Debug app update: " + error.getMessage(), error); }
            finally { if (connection != null) connection.disconnect(); }
        });
    }

    @PluginMethod
    public void downloadApk(PluginCall call) {
        String urlValue = call.getString("url");
        String fileName = call.getString("name");
        if (fileName == null || fileName.isEmpty()) fileName = "techy-clicker-debug-update.apk";
        String digest = call.getString("digest");
        if (digest == null || "null".equals(digest)) digest = "";
        long apiSize = call.getData().optLong("sizeBytes", 0);
        final String apkFileName = fileName;
        final String apkDigest = digest;
        final long apkApiSize = apiSize;
        if (urlValue == null || !fileName.matches("(?i)techy-clicker-android-v[0-9]+\\.[0-9]+\\.[0-9]+-build-[0-9]+-[a-f0-9]+\\.apk")
            || (!digest.isEmpty() && !digest.matches("(?i)sha256:[a-f0-9]{64}"))) {
            call.reject("Debug APK download details are invalid."); return;
        }
        try {
            URL parsed = new URL(urlValue);
            String expectedPath = "/ne0gl1tch20/techy-clicker/releases/download/debug-latest/" + fileName;
            if (!"https".equalsIgnoreCase(parsed.getProtocol()) || !"github.com".equalsIgnoreCase(parsed.getHost())
                || !expectedPath.equals(parsed.getPath()) || parsed.getUserInfo() != null
                || parsed.getQuery() != null || parsed.getRef() != null) {
                throw new SecurityException("APK URL is not the approved Debug release asset.");
            }
        } catch (Exception error) { call.reject("APK URL is not trusted.", error); return; }
        if (!APK_DOWNLOAD_IN_PROGRESS.compareAndSet(false, true)) {
            call.reject("An APK download is already running."); return;
        }
        APK_CANCELLED.set(false);
        IO.execute(() -> {
            HttpURLConnection connection = null;
            File target = null;
            try {
                URL parsed = new URL(urlValue);
                connection = (HttpURLConnection) parsed.openConnection();
                connection.setConnectTimeout(12000); connection.setReadTimeout(30000);
                connection.setInstanceFollowRedirects(true); connection.setUseCaches(false);
                connection.setRequestProperty("Accept", "application/vnd.android.package-archive");
                JSObject connecting = new JSObject(); connecting.put("phase", "connecting");
                connecting.put("downloadedBytes", 0); connecting.put("totalBytes", -1); connecting.put("bytesPerSecond", 0); connecting.put("percent", -1);
                notifyListeners("apkDownloadProgress", connecting);
                int status = connection.getResponseCode();
                if (status != 200) throw new IllegalStateException("APK download returned HTTP " + status);
                URL finalUrl = connection.getURL();
                String host = finalUrl.getHost() == null ? "" : finalUrl.getHost().toLowerCase(Locale.US);
                if (!"https".equalsIgnoreCase(finalUrl.getProtocol()) ||
                    !(host.equals("github.com") || host.equals("release-assets.githubusercontent.com") || host.equals("objects.githubusercontent.com"))) {
                    throw new SecurityException("APK download redirected to an untrusted host.");
                }
                long total = connection.getContentLengthLong();
                if (total <= 0) total = apkApiSize;
                if (total <= 0 || total > 250L * 1024L * 1024L) throw new IllegalStateException("APK size is missing or exceeds 250 MB.");
                if (apkApiSize > 0 && total != apkApiSize) throw new IllegalStateException("APK size does not match the GitHub release metadata.");
                File directory = new File(getContext().getFilesDir(), "apk-downloads");
                if (!directory.exists() && !directory.mkdirs()) throw new IllegalStateException("Cannot create APK download folder.");
                target = new File(directory, apkFileName);
                try (InputStream input = new BufferedInputStream(connection.getInputStream()); FileOutputStream output = new FileOutputStream(target)) {
                    byte[] buffer = new byte[32768]; int count; long done = 0, lastDone = 0;
                    long lastAt = android.os.SystemClock.elapsedRealtime();
                    while ((count = input.read(buffer)) != -1) {
                        if (APK_CANCELLED.get()) throw new InterruptedException("APK download cancelled.");
                        done += count;
                        if (done > total || done > 250L * 1024L * 1024L) throw new IllegalStateException("APK size exceeded the declared download size.");
                        output.write(buffer, 0, count);
                        long now = android.os.SystemClock.elapsedRealtime();
                        if (now - lastAt >= 120 || done == total) {
                            double speed = (done - lastDone) / Math.max(0.001, (now - lastAt) / 1000.0);
                            JSObject progress = new JSObject(); progress.put("phase", "downloading");
                            progress.put("downloadedBytes", done); progress.put("totalBytes", total);
                            progress.put("bytesPerSecond", speed); progress.put("percent", done * 100.0 / total);
                            notifyListeners("apkDownloadProgress", progress);
                            lastAt = now; lastDone = done;
                        }
                    }
                    if (done != total) throw new IllegalStateException("APK download ended before all declared bytes arrived.");
                }
                if (!apkDigest.isEmpty()) {
                    String expected = apkDigest.substring("sha256:".length());
                    if (!sha256(target).equalsIgnoreCase(expected)) throw new SecurityException("APK SHA-256 checksum mismatch.");
                }
                boolean pathSaved = getContext().getSharedPreferences(APK_PREFS, Context.MODE_PRIVATE)
                    .edit().putString("downloadedApkPath", target.getAbsolutePath()).commit();
                if (!pathSaved) throw new IllegalStateException("Could not persist the downloaded APK path.");
                DOWNLOADED_APK = target;
                JSObject result = new JSObject(); result.put("downloaded", true);
                result.put("name", apkFileName); result.put("sizeBytes", target.length());
                result.put("verified", !apkDigest.isEmpty());
                call.resolve(result);
            } catch (Exception error) {
                if (target != null && target.exists()) target.delete();
                if (error instanceof InterruptedException) call.reject("APK download cancelled.");
                else call.reject("APK download failed: " + error.getMessage(), error);
            } finally {
                if (connection != null) connection.disconnect();
                APK_DOWNLOAD_IN_PROGRESS.set(false);
            }
        });
    }

    @PluginMethod
    public void cancelApkDownload(PluginCall call) {
        APK_CANCELLED.set(true);
        call.resolve();
    }

    @PluginMethod
    public void installApk(PluginCall call) {
        File apk = DOWNLOADED_APK;
        if (apk == null) {
            String savedPath = getContext().getSharedPreferences(APK_PREFS, Context.MODE_PRIVATE).getString("downloadedApkPath", null);
            if (savedPath != null) apk = new File(savedPath);
        }
        if (apk == null || !apk.isFile() || !apk.canRead()) { call.reject("Download the APK before installing it."); return; }
        try {
            File downloadRoot = new File(getContext().getFilesDir(), "apk-downloads").getCanonicalFile();
            File canonicalApk = apk.getCanonicalFile();
            String allowedPrefix = downloadRoot.getPath() + File.separator;
            if (!canonicalApk.getPath().startsWith(allowedPrefix) || !canonicalApk.isFile() || !canonicalApk.canRead()) {
                throw new SecurityException("Downloaded APK is outside the app's APK download folder.");
            }
            apk = canonicalApk;
        } catch (Exception error) {
            call.reject("Downloaded APK path is invalid: " + error.getMessage(), error);
            return;
        }
        if (Build.VERSION.SDK_INT >= 26 && !getContext().getPackageManager().canRequestPackageInstalls()) {
            Intent settings = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + getContext().getPackageName()));
            settings.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(settings);
            JSObject result = new JSObject(); result.put("needsPermission", true);
            call.resolve(result); return;
        }
        try {
            // The generated provider is normalized to this app's private apk-downloads path.
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
            Intent intent = new Intent(Intent.ACTION_INSTALL_PACKAGE);
            intent.setDataAndType(uri, "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            intent.putExtra(Intent.EXTRA_NOT_UNKNOWN_SOURCE, true);
            intent.putExtra(Intent.EXTRA_RETURN_RESULT, true);
            getContext().startActivity(intent);
            JSObject result = new JSObject(); result.put("installerOpened", true);
            call.resolve(result);
        } catch (Exception error) { call.reject("Could not open Android's package installer: " + error.getMessage(), error); }
    }

    @PluginMethod
    public void cleanupTemporaryApkDownloads(PluginCall call) {
        // Reserve the APK transfer lock so cleanup cannot race a new download.
        if (!APK_DOWNLOAD_IN_PROGRESS.compareAndSet(false, true)) {
            JSObject skipped = new JSObject();
            skipped.put("cleaned", false);
            skipped.put("reason", "APK download in progress");
            call.resolve(skipped);
            return;
        }
        IO.execute(() -> {
            try {
                File root = new File(getContext().getFilesDir(), "apk-downloads");
                deleteTreeStrict(root);
                boolean cleared = getContext().getSharedPreferences(APK_PREFS, Context.MODE_PRIVATE)
                    .edit().remove("downloadedApkPath").commit();
                if (!cleared) throw new IllegalStateException("Could not clear the temporary APK download reference.");
                DOWNLOADED_APK = null;
                JSObject result = new JSObject();
                result.put("cleaned", true);
                result.put("directoryRemoved", !root.exists());
                call.resolve(result);
            } catch (Exception error) {
                call.reject("Could not clean temporary APK update files.", error);
            } finally {
                APK_DOWNLOAD_IN_PROGRESS.set(false);
            }
        });
    }

    private static String readStream(InputStream input, int limit) throws Exception {
        try (InputStream in = input; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192]; int count;
            while ((count = in.read(buffer)) != -1) {
                if (out.size() + count > limit) throw new IllegalStateException("GitHub API response is too large.");
                out.write(buffer, 0, count);
            }
            return out.toString("UTF-8");
        }
    }

    private static int compareVersion(String left, String right) {
        try {
            String[] a = left.split("\\."); String[] b = right.split("\\.");
            for (int i = 0; i < 3; i++) {
                int x = Integer.parseInt(a[i]); int y = Integer.parseInt(b[i]);
                if (x != y) return x > y ? 1 : -1;
            }
        } catch (Exception ignored) { return left.compareTo(right); }
        return 0;
    }

    @PluginMethod
    public void getManifest(PluginCall call) {
        IO.execute(() -> {
            Exception releaseError = null;
            try {
                JSObject manifest = readManifest(
                    "https://github.com/ne0gl1tch20/techy-clicker/releases/download/debug-latest/manifest.json",
                    true
                );
                manifest.put("source", "GitHub Releases");
                call.resolve(manifest);
                return;
            } catch (Exception error) {
                releaseError = error;
            }
            try {
                JSObject manifest = readManifest(
                    "https://ne0gl1tch20.github.io/techy-clicker/updates/manifest.json",
                    false
                );
                manifest.put("source", "GitHub Pages fallback");
                call.resolve(manifest);
            } catch (Exception pagesError) {
                pagesError.addSuppressed(releaseError);
                call.reject("Could not read the resource manifest from GitHub Releases or GitHub Pages.", pagesError);
            }
        });
    }

    private static JSObject readManifest(String manifestUrl, boolean releaseSource) throws Exception {
        HttpURLConnection connection = null;
        try {
            URL url = new URL(manifestUrl);
            connection = (HttpURLConnection) url.openConnection();
            connection.setConnectTimeout(3500);
            connection.setReadTimeout(6000);
            connection.setInstanceFollowRedirects(true);
            connection.setUseCaches(false);
            connection.setRequestMethod("GET");
            connection.setRequestProperty("Accept", "application/json");
            int status = connection.getResponseCode();
            if (status != 200) throw new IllegalStateException("Manifest returned HTTP " + status);
            URL finalUrl = connection.getURL();
            String finalHost = finalUrl.getHost() == null ? "" : finalUrl.getHost().toLowerCase(Locale.US);
            boolean approvedHost = releaseSource
                ? ("github.com".equals(finalHost) || "release-assets.githubusercontent.com".equals(finalHost)
                    || "objects.githubusercontent.com".equals(finalHost))
                : "ne0gl1tch20.github.io".equals(finalHost);
            if (!"https".equalsIgnoreCase(finalUrl.getProtocol()) || !approvedHost) {
                throw new SecurityException("Manifest redirect left its approved HTTPS source.");
            }
            try (InputStream input = new BufferedInputStream(connection.getInputStream());
                 ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[4096];
                int count;
                while ((count = input.read(buffer)) != -1) {
                    if (output.size() + count > 2 * 1024 * 1024) throw new IllegalStateException("Manifest is too large.");
                    output.write(buffer, 0, count);
                }
                org.json.JSONObject manifest = new org.json.JSONObject(output.toString("UTF-8"));
                String version = manifest.optString("version", "");
                String bundleUrl = manifest.optString("url", "");
                String checksum = manifest.optString("sha256", "");
                if (!manifest.optBoolean("enabled", false) || version.isEmpty() || bundleUrl.isEmpty()
                    || !version.matches("[0-9]+\\.[0-9]+\\.[0-9]+")
                    || !checksum.matches("(?i)[a-f0-9]{64}")) {
                    throw new IllegalStateException("Manifest is disabled or missing valid version, URL or SHA-256 fields.");
                }
                URL approved = approvedBundleUrl(bundleUrl);
                if (approved == null) throw new SecurityException("Manifest contains an untrusted resource URL.");
                boolean releaseAsset = "github.com".equalsIgnoreCase(approved.getHost());
                if (releaseSource != releaseAsset) {
                    throw new SecurityException("Manifest resource URL does not match its publishing source.");
                }
                JSObject result = new JSObject();
                java.util.Iterator<String> keys = manifest.keys();
                while (keys.hasNext()) {
                    String key = keys.next();
                    result.put(key, manifest.get(key));
                }
                return result;
            }
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    private static URL approvedBundleUrl(String value) throws Exception {
        if (value == null) return null;
        URL candidate = new URL(value.trim());
        String decodedPath = URLDecoder.decode(candidate.getPath(), "UTF-8");
        boolean approvedOrigin = "https".equalsIgnoreCase(candidate.getProtocol())
            && (candidate.getPort() == -1 || candidate.getPort() == 443)
            && candidate.getUserInfo() == null
            && candidate.getQuery() == null
            && candidate.getRef() == null;
        boolean releaseAsset = approvedOrigin
            && "github.com".equalsIgnoreCase(candidate.getHost())
            && "/ne0gl1tch20/techy-clicker/releases/download/debug-latest/techy-clicker-resources.zip".equals(decodedPath);
        boolean legacyPagesAsset = approvedOrigin
            && "ne0gl1tch20.github.io".equalsIgnoreCase(candidate.getHost())
            && "/techy-clicker/updates/techy-clicker-resources.zip".equals(decodedPath);
        return releaseAsset || legacyPagesAsset ? candidate : null;
    }

    @PluginMethod
    public void install(PluginCall call) {
        String url = call.getString("url");
        String version = call.getString("version");
        String expected = call.getString("sha256");
        if (url == null || version == null || expected == null ||
            !version.matches("[0-9]+\\.[0-9]+\\.[0-9]+") ||
            !expected.matches("(?i)[a-f0-9]{64}")) {
            call.reject("Update manifest fields are invalid.");
            return;
        }
        if (!INSTALL_IN_PROGRESS.compareAndSet(false, true)) {
            call.reject("Another game resource installation is already running. Wait for it to finish before retrying.");
            return;
        }
        IO.execute(() -> {
            File staging = null;
            File archive = null;
            try {
                URL parsed = approvedBundleUrl(url);
                if (parsed == null) {
                    throw new IllegalArgumentException("Update URL is not an approved HTTPS GitHub Releases asset URL.");
                }
                File root = new File(getContext().getFilesDir(), "web-bundles");
                if (!root.exists() && !root.mkdirs()) throw new IllegalStateException("Cannot create bundle directory.");
                archive = new File(root, "download-" + version + ".zip");
                HttpURLConnection connection = (HttpURLConnection) parsed.openConnection();
                connection.setConnectTimeout(10000);
                connection.setReadTimeout(20000);
                connection.setInstanceFollowRedirects(true);
                connection.setUseCaches(false);
                connection.setRequestMethod("GET");
                connection.setRequestProperty("Accept", "application/zip");
                try {
                    JSObject connecting = new JSObject();
                    connecting.put("phase", "connecting");
                    connecting.put("downloadedBytes", 0);
                    connecting.put("totalBytes", -1);
                    connecting.put("percent", -1);
                    notifyListeners("downloadProgress", connecting);
                    int status = connection.getResponseCode();
                    if (status != 200) throw new IllegalStateException("Bundle download returned HTTP " + status);
                    URL finalUrl = connection.getURL();
                    String finalHost = finalUrl.getHost() == null ? "" : finalUrl.getHost().toLowerCase(Locale.US);
                    boolean approvedReleaseHost = "github.com".equals(finalHost)
                        || "release-assets.githubusercontent.com".equals(finalHost)
                        || "objects.githubusercontent.com".equals(finalHost)
                        || "ne0gl1tch20.github.io".equals(finalHost);
                    if (!"https".equalsIgnoreCase(finalUrl.getProtocol()) || !approvedReleaseHost) {
                        throw new SecurityException("Bundle redirect left the approved HTTPS GitHub Releases download hosts.");
                    }
                    long declared = connection.getContentLengthLong();
                    if (declared > MAX_ARCHIVE_BYTES) throw new IllegalStateException("Bundle archive is too large.");
                    try (InputStream in = new BufferedInputStream(connection.getInputStream());
                         FileOutputStream out = new FileOutputStream(archive)) {
                        byte[] buffer = new byte[32768]; int count; long total = 0;
                        long expectedBytes = declared > 0 ? declared : -1;
                        long startedAt = android.os.SystemClock.elapsedRealtime();
                        long lastEventAt = startedAt;
                        long lastEventBytes = 0;
                        while ((count = in.read(buffer)) != -1) {
                            total += count;
                            if (total > MAX_ARCHIVE_BYTES) throw new IllegalStateException("Bundle archive exceeded the size limit.");
                            out.write(buffer, 0, count);
                            long now = android.os.SystemClock.elapsedRealtime();
                            if (now - lastEventAt >= 120 || (expectedBytes > 0 && total >= expectedBytes)) {
                                double speed = (total - lastEventBytes) / Math.max(0.001, (now - lastEventAt) / 1000.0);
                                JSObject update = new JSObject();
                                update.put("phase", "downloading");
                                update.put("downloadedBytes", total);
                                update.put("totalBytes", expectedBytes);
                                update.put("bytesPerSecond", speed);
                                update.put("percent", expectedBytes > 0 ? Math.min(100, total * 100.0 / expectedBytes) : -1);
                                notifyListeners("downloadProgress", update);
                                lastEventAt = now;
                                lastEventBytes = total;
                            }
                        }
                        if (expectedBytes > 0 && total != expectedBytes) throw new IllegalStateException("Bundle download ended before the declared content length.");
                        JSObject complete = new JSObject();
                        complete.put("phase", "verifying");
                        complete.put("downloadedBytes", total);
                        complete.put("totalBytes", expectedBytes);
                        complete.put("percent", -1);
                        notifyListeners("downloadProgress", complete);
                    }
                } finally { connection.disconnect(); }

                JSObject verifying = new JSObject();
                verifying.put("phase", "verifying");
                verifying.put("downloadedBytes", archive.length());
                verifying.put("totalBytes", archive.length());
                verifying.put("percent", -1);
                notifyListeners("downloadProgress", verifying);
                String actual = sha256(archive);
                if (!actual.equalsIgnoreCase(expected)) throw new SecurityException("SHA-256 checksum mismatch. Update was not installed.");

                JSObject preparing = new JSObject();
                preparing.put("phase", "preparing");
                preparing.put("stage", "validate");
                preparing.put("downloadedBytes", archive.length());
                preparing.put("totalBytes", archive.length());
                preparing.put("percent", -1);
                notifyListeners("downloadProgress", preparing);
                staging = new File(root, "staging-" + version);
                deleteTree(staging);
                if (!staging.mkdirs()) throw new IllegalStateException("Cannot create staging directory.");
                unzipSafely(archive, staging);
                File index = new File(staging, "index.html");
                if (!index.isFile()) throw new IllegalStateException("Update archive does not contain root index.html.");
                validateBundleAssets(staging, index);

                File target = new File(root, version);
                deleteTree(target);
                if (!staging.renameTo(target)) throw new IllegalStateException("Could not activate staged web bundle.");

                SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
                if (!prefs.edit().putString(STAGED_VERSION, version).commit()) {
                    throw new IllegalStateException("Could not record the verified staged bundle.");
                }
                JSObject result = new JSObject();
                result.put("version", version);
                result.put("path", target.getAbsolutePath());
                result.put("sha256", actual);
                result.put("staged", true);
                call.resolve(result);
                archive.delete();
            } catch (Exception error) {
                if (staging != null) deleteTree(staging);
                if (archive != null && archive.exists()) archive.delete();
                call.reject("Update installation failed: " + error.getMessage(), error);
            } finally {
                INSTALL_IN_PROGRESS.set(false);
            }
        });
    }


    @PluginMethod
    public void installFiles(PluginCall call) {
        org.json.JSONObject manifest = call.getData().optJSONObject("manifest");
        if (manifest == null) { call.reject("File update manifest is missing."); return; }
        String version = manifest.optString("version", "");
        String baseUrlValue = manifest.optString("fileBaseUrl", "");
        org.json.JSONArray files = manifest.optJSONArray("files");
        if (!version.matches("[0-9]+\\.[0-9]+\\.[0-9]+") || files == null
            || files.length() < 1 || files.length() > 10000 || !approvedFileBaseUrl(baseUrlValue)) {
            call.reject("File update manifest is invalid or incomplete."); return;
        }
        if (!INSTALL_IN_PROGRESS.compareAndSet(false, true)) {
            call.reject("Another game resource installation is already running. Wait for it to finish before retrying."); return;
        }
        IO.execute(() -> {
            File staging = null;
            try {
                File root = new File(getContext().getFilesDir(), "web-bundles");
                if (!root.exists() && !root.mkdirs()) throw new IllegalStateException("Cannot create bundle directory.");
                SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
                String activeVersion = prefs.getString(ACTIVE, "builtin");
                File active = activeVersion.matches("[0-9]+\\.[0-9]+\\.[0-9]+") ? new File(root, activeVersion) : null;
                if (active != null && !active.isDirectory()) active = null;

                JSObject initialPreparation = new JSObject();
                initialPreparation.put("phase", "preparing");
                initialPreparation.put("stage", "compare");
                initialPreparation.put("fileIndex", 0);
                initialPreparation.put("fileCount", files.length());
                initialPreparation.put("percent", -1);
                notifyListeners("downloadProgress", initialPreparation);
                Set<String> seen = new HashSet<>();
                java.util.ArrayList<org.json.JSONObject> changed = new java.util.ArrayList<>();
                long totalBundleBytes = 0L;
                long totalDownloadBytes = 0L;
                for (int i = 0; i < files.length(); i++) {
                    org.json.JSONObject entry = files.optJSONObject(i);
                    if (entry == null) throw new IllegalStateException("File manifest contains an invalid entry.");
                    String path = entry.optString("path", "");
                    String digest = entry.optString("sha256", "");
                    long size = entry.optLong("size", -1);
                    if (!isSafeResourcePath(path) || !seen.add(path) || !digest.matches("(?i)[a-f0-9]{64}")
                        || size < 0 || size > MAX_ARCHIVE_BYTES) {
                        throw new SecurityException("File manifest contains an unsafe or invalid resource entry.");
                    }
                    totalBundleBytes += size;
                    if (totalBundleBytes > 160L * 1024L * 1024L) throw new IllegalStateException("Game resource set exceeds 160 MB.");
                    File current = active == null ? null : safeBundleFile(active, path);
                    boolean unchanged = current != null && current.isFile() && current.length() == size
                        && sha256(current).equalsIgnoreCase(digest);
                    if ((i + 1) % 8 == 0 || i + 1 == files.length()) {
                        JSObject compareProgress = new JSObject();
                        compareProgress.put("phase", "preparing");
                        compareProgress.put("stage", "compare");
                        compareProgress.put("file", path);
                        compareProgress.put("fileIndex", i + 1);
                        compareProgress.put("fileCount", files.length());
                        compareProgress.put("changedFiles", changed.size() + (unchanged ? 0 : 1));
                        compareProgress.put("percent", -1);
                        notifyListeners("downloadProgress", compareProgress);
                    }
                    if (!unchanged) {
                        totalDownloadBytes += size;
                        if (totalDownloadBytes > 160L * 1024L * 1024L) throw new IllegalStateException("Changed game resources exceed 160 MB.");
                        changed.add(entry);
                    }
                }
                if (!seen.contains("index.html")) throw new IllegalStateException("File manifest does not contain root index.html.");

                JSObject stagingProgress = new JSObject();
                stagingProgress.put("phase", "preparing");
                stagingProgress.put("stage", "staging");
                stagingProgress.put("fileCount", files.length());
                stagingProgress.put("changedFiles", changed.size());
                stagingProgress.put("percent", -1);
                notifyListeners("downloadProgress", stagingProgress);
                staging = new File(root, "staging-" + version);
                deleteTreeStrict(staging);
                if (!staging.mkdirs()) throw new IllegalStateException("Cannot create file-update staging directory.");

                long downloadedBytes = 0L;
                long reusedBytes = 0L;
                int linkedFiles = 0;
                int copiedFiles = 0;
                int changedIndex = 0;
                long completedTransferNanos = 0L;
                double smoothedBytesPerSecond = 0.0;
                URL baseUrl = new URL(baseUrlValue);
                for (int i = 0; i < files.length(); i++) {
                    org.json.JSONObject entry = files.getJSONObject(i);
                    String path = entry.getString("path");
                    String digest = entry.getString("sha256");
                    long size = entry.getLong("size");
                    File destination = safeBundleFile(staging, path);
                    File parent = destination.getParentFile();
                    if (parent != null && !parent.mkdirs() && !parent.isDirectory()) {
                        throw new IllegalStateException("Cannot create resource folder for " + path);
                    }
                    File current = active == null ? null : safeBundleFile(active, path);
                    boolean unchanged = current != null && current.isFile() && current.length() == size
                        && sha256(current).equalsIgnoreCase(digest);
                    if (unchanged) {
                        JSObject reuseProgress = new JSObject();
                        reuseProgress.put("phase", "preparing");
                        reuseProgress.put("stage", "reuse");
                        reuseProgress.put("file", path);
                        reuseProgress.put("fileIndex", i + 1);
                        reuseProgress.put("fileCount", files.length());
                        reuseProgress.put("percent", -1);
                        notifyListeners("downloadProgress", reuseProgress);
                        try {
                            Os.link(current.getAbsolutePath(), destination.getAbsolutePath());
                            linkedFiles++;
                        } catch (Exception linkError) {
                            copyFile(current, destination);
                            copiedFiles++;
                        }
                        reusedBytes += size;
                        continue;
                    }

                    URL resourceUrl = new URL(baseUrl, encodeResourcePath(path));
                    if (!"https".equalsIgnoreCase(resourceUrl.getProtocol())
                        || !"ne0gl1tch20.github.io".equalsIgnoreCase(resourceUrl.getHost())
                        || !resourceUrl.getPath().startsWith("/techy-clicker/game/")) {
                        throw new SecurityException("Resource URL is outside the approved GitHub Pages location.");
                    }
                    HttpURLConnection connection = (HttpURLConnection) resourceUrl.openConnection();
                    connection.setConnectTimeout(10000);
                    connection.setReadTimeout(20000);
                    connection.setInstanceFollowRedirects(true);
                    connection.setUseCaches(false);
                    changedIndex++;
                    JSObject fileStart = new JSObject();
                    fileStart.put("phase", "connecting");
                    fileStart.put("file", path);
                    fileStart.put("fileIndex", changedIndex);
                    fileStart.put("fileCount", changed.size());
                    fileStart.put("downloadedBytes", downloadedBytes);
                    fileStart.put("totalBytes", totalDownloadBytes);
                    fileStart.put("bytesPerSecond", smoothedBytesPerSecond);
                    fileStart.put("percent", totalDownloadBytes > 0 ? downloadedBytes * 100.0 / totalDownloadBytes : 100);
                    notifyListeners("downloadProgress", fileStart);
                    try {
                        int status = connection.getResponseCode();
                        if (status != 200) throw new IllegalStateException("Resource download returned HTTP " + status + " for " + path);
                        URL finalUrl = connection.getURL();
                        if (!"https".equalsIgnoreCase(finalUrl.getProtocol())
                            || !"ne0gl1tch20.github.io".equalsIgnoreCase(finalUrl.getHost())
                            || !finalUrl.getPath().startsWith("/techy-clicker/game/")) {
                            throw new SecurityException("Resource download redirected outside the approved GitHub Pages location.");
                        }
                        long declared = connection.getContentLengthLong();
                        if (declared >= 0 && declared != size) throw new IllegalStateException("Resource size does not match its manifest entry: " + path);
                        long fileTransferStartedAt = android.os.SystemClock.elapsedRealtimeNanos();
                        try (InputStream input = new BufferedInputStream(connection.getInputStream());
                             FileOutputStream output = new FileOutputStream(destination)) {
                            byte[] buffer = new byte[32768];
                            int count;
                            long fileBytes = 0L;
                            while ((count = input.read(buffer)) != -1) {
                                fileBytes += count;
                                downloadedBytes += count;
                                if (fileBytes > size || downloadedBytes > totalDownloadBytes) {
                                    throw new IllegalStateException("Resource download exceeded its declared size: " + path);
                                }
                                output.write(buffer, 0, count);
                                long elapsedThisFile = Math.max(1L, android.os.SystemClock.elapsedRealtimeNanos() - fileTransferStartedAt);
                                long activeTransferNanos = Math.max(1L, completedTransferNanos + elapsedThisFile);
                                smoothedBytesPerSecond = downloadedBytes * 1000000000.0 / activeTransferNanos;
                                JSObject progress = new JSObject();
                                progress.put("phase", "downloading");
                                progress.put("file", path);
                                progress.put("fileIndex", changedIndex);
                                progress.put("fileCount", changed.size());
                                progress.put("downloadedBytes", downloadedBytes);
                                progress.put("totalBytes", totalDownloadBytes);
                                progress.put("bytesPerSecond", smoothedBytesPerSecond);
                                progress.put("percent", totalDownloadBytes > 0 ? downloadedBytes * 100.0 / totalDownloadBytes : 100);
                                notifyListeners("downloadProgress", progress);
                            }
                            if (fileBytes != size) throw new IllegalStateException("Resource download ended before the declared size: " + path);
                        }
                        completedTransferNanos += Math.max(1L, android.os.SystemClock.elapsedRealtimeNanos() - fileTransferStartedAt);
                    } finally { connection.disconnect(); }
                    JSObject verifyProgress = new JSObject();
                    verifyProgress.put("phase", "verifying");
                    verifyProgress.put("file", path);
                    verifyProgress.put("fileIndex", changedIndex);
                    verifyProgress.put("fileCount", changed.size());
                    verifyProgress.put("downloadedBytes", downloadedBytes);
                    verifyProgress.put("totalBytes", totalDownloadBytes);
                    verifyProgress.put("percent", totalDownloadBytes > 0 ? downloadedBytes * 100.0 / totalDownloadBytes : 100);
                    notifyListeners("downloadProgress", verifyProgress);
                    if (!sha256(destination).equalsIgnoreCase(digest)) {
                        throw new SecurityException("Resource SHA-256 mismatch: " + path);
                    }
                }

                JSObject preparing = new JSObject();
                preparing.put("phase", "preparing");
                preparing.put("stage", "validate");
                preparing.put("downloadedBytes", downloadedBytes);
                preparing.put("totalBytes", totalDownloadBytes);
                preparing.put("percent", -1);
                notifyListeners("downloadProgress", preparing);
                File index = new File(staging, "index.html");
                if (!index.isFile()) throw new IllegalStateException("File update is missing root index.html.");
                validateBundleAssets(staging, index);

                File target = new File(root, version);
                if (active != null && target.getCanonicalFile().equals(active.getCanonicalFile())) {
                    throw new SecurityException("The active resource version cannot be replaced in place.");
                }
                deleteTreeStrict(target);
                if (!staging.renameTo(target)) throw new IllegalStateException("Could not finalize file-update staging directory.");
                if (!prefs.edit().putString(STAGED_VERSION, version).commit()) {
                    throw new IllegalStateException("Could not record the verified file-update bundle.");
                }
                JSObject result = new JSObject();
                result.put("version", version);
                result.put("path", target.getAbsolutePath());
                result.put("staged", true);
                result.put("fileLevel", true);
                result.put("changedFiles", changed.size());
                result.put("unchangedFiles", files.length() - changed.size());
                result.put("hardLinkedFiles", linkedFiles);
                result.put("copiedFiles", copiedFiles);
                result.put("downloadedBytes", downloadedBytes);
                result.put("reusedBytes", reusedBytes);
                call.resolve(result);
            } catch (Exception error) {
                if (staging != null) deleteTree(staging);
                call.reject("File-level resource update failed: " + error.getMessage(), error);
            } finally { INSTALL_IN_PROGRESS.set(false); }
        });
    }

    private static boolean approvedFileBaseUrl(String value) {
        try {
            URL url = new URL(value);
            return "https".equalsIgnoreCase(url.getProtocol())
                && "ne0gl1tch20.github.io".equalsIgnoreCase(url.getHost())
                && (url.getPort() == -1 || url.getPort() == 443)
                && url.getUserInfo() == null && url.getQuery() == null && url.getRef() == null
                && "/techy-clicker/game/".equals(url.getPath());
        } catch (Exception ignored) { return false; }
    }

    private static boolean isSafeResourcePath(String path) {
        if (path == null || path.isEmpty() || path.startsWith("/") || path.startsWith("\\")
            || path.contains("\\") || path.contains(":") || path.contains("?") || path.contains("#")) return false;
        for (String part : path.split("/", -1)) {
            if (part.isEmpty() || ".".equals(part) || "..".equals(part)) return false;
        }
        return true;
    }

    private static String encodeResourcePath(String path) throws Exception {
        String[] parts = path.split("/");
        StringBuilder encoded = new StringBuilder();
        for (String part : parts) {
            if (encoded.length() > 0) encoded.append('/');
            encoded.append(URLEncoder.encode(part, "UTF-8").replace("+", "%20"));
        }
        return encoded.toString();
    }

    private static File safeBundleFile(File root, String path) throws Exception {
        if (!isSafeResourcePath(path)) throw new SecurityException("Unsafe resource path.");
        File file = new File(root, path);
        String canonicalRoot = root.getCanonicalPath() + File.separator;
        if (!file.getCanonicalPath().startsWith(canonicalRoot)) throw new SecurityException("Resource path escaped the bundle directory.");
        return file;
    }

    private static void copyFile(File source, File destination) throws Exception {
        try (InputStream input = new BufferedInputStream(new FileInputStream(source));
             FileOutputStream output = new FileOutputStream(destination)) {
            byte[] buffer = new byte[32768];
            int count;
            while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
        }
    }

    private static long directoryReclaimableSize(java.util.List<File> roots) throws Exception {
        java.util.HashMap<String, long[]> inodeUsage = new java.util.HashMap<>();
        for (File root : roots) collectReclaimableFiles(root, inodeUsage);
        long total = 0L;
        for (long[] usage : inodeUsage.values()) {
            // usage: [file size, total hard links on disk, links in removable roots]
            if (usage[2] >= usage[1]) total += usage[0];
        }
        return total;
    }

    private static void collectReclaimableFiles(File file, java.util.Map<String, long[]> inodeUsage) throws Exception {
        if (file == null || !file.exists()) return;
        if (file.isDirectory()) {
            File[] children = file.listFiles();
            if (children == null) throw new java.io.IOException("Cannot inspect resource folder: " + file);
            for (File child : children) collectReclaimableFiles(child, inodeUsage);
            return;
        }
        // Fail closed if inode information is unavailable. Guessing here could
        // tell the user that shared resources will be freed when they will not.
        StructStat stat = Os.stat(file.getAbsolutePath());
        String key = stat.st_dev + ":" + stat.st_ino;
        long[] usage = inodeUsage.get(key);
        if (usage == null) {
            usage = new long[] { file.length(), stat.st_nlink, 0L };
            inodeUsage.put(key, usage);
        }
        usage[2]++;
    }

    @PluginMethod
    public void activate(PluginCall call) {
        String version = call.getString("version");
        if (version == null || !version.matches("[0-9]+\\.[0-9]+\\.[0-9]+")) {
            call.reject("Staged resource version is invalid.");
            return;
        }
        IO.execute(() -> {
            try {
                File root = new File(getContext().getFilesDir(), "web-bundles");
                File target = new File(root, version);
                String canonicalRoot = root.getCanonicalPath() + File.separator;
                if (!target.getCanonicalPath().startsWith(canonicalRoot) || !target.isDirectory()) {
                    throw new SecurityException("Prepared game bundle is missing or outside the resource directory.");
                }
                File index = new File(target, "index.html");
                if (!index.isFile()) throw new IllegalStateException("Prepared game bundle has no index.html.");
                validateBundleAssets(target, index);
                SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
                if (!version.equals(prefs.getString(STAGED_VERSION, null))) {
                    throw new SecurityException("Only the verified staged bundle can be activated.");
                }
                String previousPath = "public".equals(getBridge().getServerBasePath()) ? "builtin" : getBridge().getServerBasePath();
                boolean saved = prefs.edit().putString(PREVIOUS_PATH, previousPath)
                    .putString(PREVIOUS_VERSION, prefs.getString(ACTIVE, "builtin"))
                    .putString(ACTIVE, version).putInt("installAttempts", 0)
                    .remove(STAGED_VERSION).commit();
                if (!saved) throw new IllegalStateException("Could not save the new active resource version.");
                persistServerPath(target.getAbsolutePath());
                getBridge().setServerBasePath(target.getAbsolutePath());
                JSObject event = new JSObject();
                event.put("phase", "activating");
                event.put("percent", -1);
                notifyListeners("downloadProgress", event);
                JSObject result = new JSObject();
                result.put("version", version);
                result.put("path", target.getAbsolutePath());
                result.put("activated", true);
                call.resolve(result);
            } catch (Exception error) {
                call.reject("Could not activate prepared game resources: " + error.getMessage(), error);
            }
        });
    }

    @PluginMethod
    public void prepareLaunch(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (prefs.contains(PREVIOUS_PATH)) {
            int attempts = prefs.getInt("installAttempts", 0) + 1;
            if (attempts >= 2) {
                String previous = prefs.getString(PREVIOUS_PATH, null);
                if (previous != null) {
                    prefs.edit().putString(ACTIVE, prefs.getString(PREVIOUS_VERSION, "builtin"))
                        .remove(PREVIOUS_PATH).remove(PREVIOUS_VERSION).remove(STAGED_VERSION).remove("installAttempts").commit();
                    if ("builtin".equals(previous)) {
                        getContext().getSharedPreferences(com.getcapacitor.plugin.WebView.WEBVIEW_PREFS_NAME, Context.MODE_PRIVATE)
                            .edit().remove(com.getcapacitor.plugin.WebView.CAP_SERVER_PATH).apply();
                        getBridge().setServerAssetPath("public");
                    } else {
                        persistServerPath(previous);
                        getBridge().setServerBasePath(previous);
                    }
                    JSObject result = new JSObject();
                    result.put("rolledBack", true);
                    call.resolve(result);
                    return;
                }
            }
            prefs.edit().putInt("installAttempts", attempts).commit();
        }
        JSObject result = new JSObject();
        result.put("rolledBack", false);
        call.resolve(result);
    }

    @PluginMethod
    public void markReady(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        prefs.edit().remove(PREVIOUS_PATH).remove(PREVIOUS_VERSION).remove(STAGED_VERSION).remove("installAttempts").commit();
        JSObject result = new JSObject();
        result.put("version", prefs.getString(ACTIVE, "builtin"));
        call.resolve(result);
    }

    @PluginMethod
    public void getAppInfo(PluginCall call) {
        try {
            android.content.pm.PackageInfo info = getContext().getPackageManager()
                .getPackageInfo(getContext().getPackageName(), 0);
            JSObject result = new JSObject();
            result.put("versionName", info.versionName == null ? "unknown" : info.versionName);
            result.put("versionCode", android.os.Build.VERSION.SDK_INT >= 28
                ? info.getLongVersionCode() : info.versionCode);
            boolean isDebug = (getContext().getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0;
            result.put("channel", isDebug ? "debug" : "stable");
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Could not read installed app information.", error);
        }
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        JSObject result = new JSObject();
        result.put("version", prefs.getString(ACTIVE, "builtin"));
        result.put("serverPath", getBridge().getServerBasePath());
        result.put("rollbackAvailable", prefs.contains(PREVIOUS_PATH));
        call.resolve(result);
    }

    @PluginMethod
    public void confirmResourceDeletion(PluginCall call) {
        String title = call.getString("title", "Delete downloaded resources?");
        String message = call.getString("message", "This action removes downloaded game resources.");
        String confirmText = call.getString("confirmText", "DELETE");
        String cancelText = call.getString("cancelText", "CANCEL");
        Activity activity = getActivity();
        if (activity == null || activity.isFinishing()) {
            call.reject("Cannot show the native confirmation while the app is closing.");
            return;
        }
        activity.runOnUiThread(() -> {
            Activity current = getActivity();
            if (current == null || current.isFinishing()) {
                call.reject("Cannot show the native confirmation while the app is closing.");
                return;
            }
            new AlertDialog.Builder(current)
                .setTitle(title)
                .setMessage(message)
                .setNegativeButton(cancelText, (dialog, which) -> {
                    JSObject result = new JSObject();
                    result.put("confirmed", false);
                    call.resolve(result);
                })
                .setPositiveButton(confirmText, (dialog, which) -> {
                    JSObject result = new JSObject();
                    result.put("confirmed", true);
                    call.resolve(result);
                })
                .setOnCancelListener(dialog -> {
                    JSObject result = new JSObject();
                    result.put("confirmed", false);
                    call.resolve(result);
                })
                .show();
        });
    }

    @PluginMethod
    public void getResourceStorage(PluginCall call) {
        IO.execute(() -> {
            try {
                File root = new File(getContext().getFilesDir(), "web-bundles");
                SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
                String active = prefs.getString(ACTIVE, "builtin");
                String previous = prefs.getString(PREVIOUS_VERSION, "builtin");
                String staged = prefs.getString(STAGED_VERSION, null);
                boolean cleanupBusy = INSTALL_IN_PROGRESS.get();
                File[] entries = root.exists() ? root.listFiles() : new File[0];
                if (entries == null) throw new java.io.IOException("Cannot inspect resource directory: " + root);
                String newestPastVersion = findNewestPastVersion(entries, active);
                org.json.JSONArray items = new org.json.JSONArray();
                long totalBytes = 0L;
                java.util.ArrayList<File> removableEntries = new java.util.ArrayList<>();
                for (File entry : entries) {
                    String name = entry.getName();
                    boolean versionBundle = entry.isDirectory() && name.matches("[0-9]+\\.[0-9]+\\.[0-9]+");
                    boolean temporaryData = (entry.isDirectory() && name.startsWith("staging-"))
                        || (entry.isFile() && name.startsWith("download-") && name.endsWith(".zip"));
                    if (!versionBundle && !temporaryData) continue;
                    long bytes = directorySize(entry);
                    boolean current = versionBundle && name.equals(active);
                    boolean rollback = versionBundle && name.equals(previous) && !current;
                    boolean retainedPast = versionBundle && name.equals(newestPastVersion) && !current;
                    boolean stagedBundle = versionBundle && name.equals(staged) && !current;
                    boolean protectedBundle = cleanupBusy || current || rollback || retainedPast || stagedBundle;
                    org.json.JSONObject item = new org.json.JSONObject();
                    item.put("version", versionBundle ? name : (name.startsWith("staging-") ? "Incomplete installation" : "Incomplete download"));
                    item.put("bytes", bytes);
                    item.put("megabytes", bytes / 1048576.0);
                    item.put("protected", protectedBundle);
                    item.put("reason", current ? "Current game resources" : rollback ? "Rollback safety copy" : stagedBundle ? "Verified resources awaiting activation" : retainedPast ? "Newest past version · kept as a safety copy" : cleanupBusy ? "Update in progress · cleanup paused" : temporaryData ? "Temporary update data" : "Outdated version");
                    items.put(item);
                    totalBytes += bytes;
                    if (!protectedBundle) removableEntries.add(entry);
                }
                long removableBytes = cleanupBusy ? 0L : directoryReclaimableSize(removableEntries);
                JSObject result = new JSObject();
                result.put("items", items);
                result.put("activeVersion", active);
                result.put("totalBytes", totalBytes);
                result.put("removableBytes", removableBytes);
                result.put("totalMegabytes", totalBytes / 1048576.0);
                result.put("removableMegabytes", removableBytes / 1048576.0);
                result.put("cleanupBusy", cleanupBusy);
                call.resolve(result);
            } catch (Exception error) {
                call.reject("Could not inspect downloaded resource storage.", error);
            }
        });
    }

    @PluginMethod
    public void deletePastResources(PluginCall call) {
        if (!INSTALL_IN_PROGRESS.compareAndSet(false, true)) {
            call.reject("Resource cleanup is unavailable while a game update is running. Try again after the update finishes.");
            return;
        }
        IO.execute(() -> {
            try {
                File root = new File(getContext().getFilesDir(), "web-bundles");
                SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
                String active = prefs.getString(ACTIVE, "builtin");
                String previous = prefs.getString(PREVIOUS_VERSION, "builtin");
                String staged = prefs.getString(STAGED_VERSION, null);
                File[] entries = root.exists() ? root.listFiles() : new File[0];
                if (entries == null) throw new java.io.IOException("Cannot inspect resource directory: " + root);
                String newestPastVersion = findNewestPastVersion(entries, active);
                java.util.ArrayList<File> removableEntries = new java.util.ArrayList<>();
                for (File entry : entries) {
                    String name = entry.getName();
                    boolean versionBundle = entry.isDirectory() && name.matches("[0-9]+\\.[0-9]+\\.[0-9]+");
                    boolean temporaryData = (entry.isDirectory() && name.startsWith("staging-"))
                        || (entry.isFile() && name.startsWith("download-") && name.endsWith(".zip"));
                    if (!versionBundle && !temporaryData) continue;
                    if (versionBundle && (name.equals(active) || name.equals(previous) || name.equals(newestPastVersion) || name.equals(staged))) continue;
                    removableEntries.add(entry);
                }
                // Count a shared hard-linked file only when every link belongs to
                // the removable set. This reports space actually reclaimed when
                // several obsolete bundles share the same resource inode.
                long deletedBytes = directoryReclaimableSize(removableEntries);
                int deletedBundles = 0;
                for (File entry : removableEntries) {
                    deleteTreeStrict(entry);
                    deletedBundles++;
                }
                JSObject result = new JSObject();
                result.put("deletedBundles", deletedBundles);
                result.put("deletedBytes", deletedBytes);
                result.put("deletedMegabytes", deletedBytes / 1048576.0);
                result.put("activeVersionPreserved", true);
                result.put("rollbackDataPreserved", true);
                call.resolve(result);
            } catch (Exception error) {
                call.reject("Could not delete past game resources.", error);
            } finally {
                INSTALL_IN_PROGRESS.set(false);
            }
        });
    }

    // Keep the newest installed version older than the active bundle even after
    // markReady clears the one-time rollback marker. Older past versions are removable.
    
    private static String findNewestPastVersion(File[] entries, String activeVersion) {
        if (entries == null || activeVersion == null || !activeVersion.matches("[0-9]+\\.[0-9]+\\.[0-9]+")) return null;
        String newest = null;
        for (File entry : entries) {
            if (!entry.isDirectory()) continue;
            String candidate = entry.getName();
            if (!candidate.matches("[0-9]+\\.[0-9]+\\.[0-9]+") || candidate.equals(activeVersion)) continue;
            if (compareVersions(candidate, activeVersion) >= 0) continue;
            if (newest == null || compareVersions(candidate, newest) > 0) newest = candidate;
        }
        return newest;
    }

    private static int compareVersions(String left, String right) {
        String[] a = left.split("\\.");
        String[] b = right.split("\\.");
        for (int i = 0; i < 3; i++) {
            int comparison = Long.compare(Long.parseLong(a[i]), Long.parseLong(b[i]));
            if (comparison != 0) return comparison;
        }
        return 0;
    }

    private static long directorySize(File file) throws java.io.IOException {
        if (file == null || !file.exists()) return 0L;
        if (file.isFile()) return file.length();
        File[] children = file.listFiles();
        if (children == null) throw new java.io.IOException("Cannot inspect resource folder: " + file);
        long total = 0L;
        for (File child : children) total += directorySize(child);
        return total;
    }

    @PluginMethod
    public void clearResources(PluginCall call) {
        IO.execute(() -> {
            try {
                // Only downloaded OTA bundles are stored here. IndexedDB saves,
                // launcher preferences and APK-bundled bootstrap assets are separate.
                File root = new File(getContext().getFilesDir(), "web-bundles");
                deleteTreeStrict(root);

                SharedPreferences updaterPrefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
                boolean updaterReset = updaterPrefs.edit()
                    .remove(ACTIVE)
                    .remove(PREVIOUS_PATH)
                    .remove(PREVIOUS_VERSION)
                    .remove(STAGED_VERSION)
                    .remove("installAttempts")
                    .commit();
                if (!updaterReset) throw new IllegalStateException("Could not reset the native bundle state.");

                boolean webViewReset = getContext().getSharedPreferences(
                    com.getcapacitor.plugin.WebView.WEBVIEW_PREFS_NAME,
                    Context.MODE_PRIVATE
                ).edit().remove(com.getcapacitor.plugin.WebView.CAP_SERVER_PATH).commit();
                if (!webViewReset) throw new IllegalStateException("Could not restore the bootstrap entry point.");

                JSObject result = new JSObject();
                result.put("deleted", true);
                result.put("saveDataPreserved", true);
                result.put("nextLaunch", "bootstrap");

                // Resolve first so JavaScript receives success, then close the
                // Activity. The next cold start has no custom server path and
                // therefore loads the APK's small bootstrap-only public assets.
                getActivity().runOnUiThread(() -> {
                    call.resolve(result);
                    new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> {
                        android.app.Activity activity = getActivity();
                        if (activity != null && !activity.isFinishing()) {
                            activity.finishAndRemoveTask();
                        }
                    }, 350);
                });
            } catch (Exception error) {
                call.reject("Could not delete downloaded game resources or restore bootstrap.", error);
            }
        });
    }

    private static void deleteTreeStrict(File file) throws java.io.IOException {
        if (file == null || !file.exists()) return;
        if (file.isDirectory()) {
            File[] children = file.listFiles();
            if (children == null) throw new java.io.IOException("Cannot list downloaded resource directory: " + file);
            for (File child : children) deleteTreeStrict(child);
        }
        if (!file.delete() && file.exists()) {
            throw new java.io.IOException("Could not delete downloaded resource file: " + file);
        }
    }

    private static void validateBundleAssets(File root, File index) throws Exception {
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
            if (!canonicalAsset.startsWith(canonicalRoot) || !asset.isFile()) {
                throw new IllegalStateException("Game bundle is missing a required local asset: " + reference);
            }
        }
    }

    private static String readUtf8File(File file) throws Exception {
        try (InputStream input = new FileInputStream(file);
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[8192];
            int count;
            while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
            return output.toString("UTF-8");
        }
    }

    private void persistServerPath(String path) {
        getContext().getSharedPreferences(com.getcapacitor.plugin.WebView.WEBVIEW_PREFS_NAME, Context.MODE_PRIVATE)
            .edit().putString(com.getcapacitor.plugin.WebView.CAP_SERVER_PATH, path).apply();
    }

    private static String sha256(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream input = new FileInputStream(file)) {
            byte[] buffer = new byte[32768]; int count;
            while ((count = input.read(buffer)) != -1) digest.update(buffer, 0, count);
        }
        StringBuilder hex = new StringBuilder();
        for (byte value : digest.digest()) hex.append(String.format(Locale.US, "%02x", value & 0xff));
        return hex.toString();
    }

    private static void unzipSafely(File archive, File destination) throws Exception {
        String root = destination.getCanonicalPath() + File.separator;
        Set<String> seenFiles = new HashSet<>();
        try (ZipInputStream zip = new ZipInputStream(new FileInputStream(archive))) {
            ZipEntry entry; byte[] buffer = new byte[32768]; long total = 0; int entryCount = 0;
            while ((entry = zip.getNextEntry()) != null) {
                if (++entryCount > 20000) throw new IllegalStateException("Bundle archive contains too many entries.");
                File output = new File(destination, entry.getName());
                String canonical = output.getCanonicalPath();
                if (!canonical.startsWith(root)) throw new SecurityException("Archive contains an unsafe path.");
                if (entry.isDirectory()) {
                    if (!output.mkdirs() && !output.isDirectory()) throw new IllegalStateException("Cannot create bundle folder.");
                } else {
                    if (!seenFiles.add(entry.getName())) throw new SecurityException("Bundle archive contains duplicate file paths.");
                    File parent = output.getParentFile();
                    if (parent != null && !parent.mkdirs() && !parent.isDirectory()) throw new IllegalStateException("Cannot create bundle folder.");
                    try (FileOutputStream out = new FileOutputStream(output)) {
                        int count;
                        while ((count = zip.read(buffer)) != -1) {
                            total += count;
                            if (total > 160L * 1024L * 1024L) throw new IllegalStateException("Extracted bundle is too large.");
                            out.write(buffer, 0, count);
                        }
                    }
                }
                zip.closeEntry();
            }
        }
    }

    private static void deleteTree(File file) {
        if (file == null || !file.exists()) return;
        if (file.isDirectory()) {
            File[] children = file.listFiles();
            if (children != null) for (File child : children) deleteTree(child);
        }
        file.delete();
    }
}
