# Android web bundle updates

Techy Clicker uses its own Capacitor 7 native `BundleUpdater` plugin. No Capgo dependency, OTA RSA key, update signature or session key is required.

## How updates work

1. GitHub Releases hosts the current `debug-latest/manifest.json` and resource ZIP; GitHub Pages is the fallback.
2. The Android app downloads the manifest over HTTPS.
3. For an existing compatible install, the native plugin reads the manifest's complete file index, hashes installed files and downloads only changed or missing files from the approved GitHub Pages origin. Unchanged files are hard-linked into the staged version when the filesystem supports it, with a safe copy fallback.
4. First installs and older APKs without file-index support use the verified ZIP fallback. ZIP paths, archive size, entry count and the root `index.html` are validated.
5. Both paths build a separate app-private staged directory. The active bundle is not changed until staging and asset validation succeed.
6. Activation switches Capacitor's local WebView server path. The previous server path remains available until the updated game finishes booting. If boot fails on a subsequent launch, the plugin rolls back. Shared hard-linked files are accounted for when estimating removable storage.

SHA-256 is an integrity check, not a digital signature. Anyone able to replace both the manifest and archive at the hosting origin could publish a different build. HTTPS protects the connection in transit, but this design intentionally does not provide cryptographic publisher authentication.

## Publish a web update

Increment the app's `version` in `package.json` for each update. From `web/` run:

~~~sh
npm install
npm test
npm run build
npm run bundle:publish
~~~

This creates `public/updates/techy-clicker-VERSION.zip` and `public/updates/manifest.json`. Commit and push the generated files:

~~~sh
git add package.json public/updates
git commit -m "Publish web bundle update"
git push
~~~

The Web Play GitHub Actions workflow creates the ZIP fallback plus a per-file SHA-256 index after its production build. It publishes the file index in both manifests and deploys the corresponding files to GitHub Pages before updating the shared Android release manifest. The Android app polls the manifest at launch, on foreground, when connectivity returns and every ten minutes.

## APK versus web updates

This update channel changes HTML, CSS, JavaScript and other files in the Vite web build. A new APK is still required for native Java/Kotlin changes, Capacitor plugin changes, Android permissions, package identity or APK signing changes.

The Android debug APK's persistent signing key is separate from this update mechanism. It only determines whether Android permits a new APK to install over an existing installation.

## Debug APK updates

The bootstrap confirmation dialog offers a separate **Check for app updates** action. It checks only the GitHub Release tag `debug-latest` and selects the published `techy-clicker-android-v…-build-…-….apk` asset. This flow is separate from the web-resource ZIP updater.

The native plugin downloads the APK into app-private storage and reports byte count, total size and measured transfer speed. Closing the APK dialog cancels that download without closing or changing the resource confirmation dialog. When GitHub provides an asset SHA-256 digest, the downloaded APK is checked against it.

Installation is handed to Android's package installer through a `FileProvider` content URI. On Android 8 and later, the app first checks the per-app **Install unknown apps** permission and opens Android Settings if it is not granted. Android still presents its own install confirmation; the app never silently installs or bypasses the system installer.

Bootstrap Settings and the main game's **App Updates** preferences share the same local preference record. **Wi-Fi only downloads** applies to first-time resource downloads, later resource updates and APK downloads. If Wi-Fi status cannot be confirmed, downloads are paused rather than started. **Automatically check app updates** checks quietly at startup and when the app returns to the foreground or connectivity is restored. If a newer Debug APK is available, the bootstrap opens its APK dialog; inside the game, an update notice appears and the About screen exposes the download action. Checking never downloads or installs an APK automatically.
