# Android web bundle updates

Techy Clicker uses its own Capacitor 7 native `BundleUpdater` plugin. No Capgo dependency, OTA RSA key, update signature or session key is required.

## How updates work

1. GitHub Pages hosts `updates/manifest.json` and versioned ZIP files.
2. The Android app downloads the manifest over HTTPS.
3. The native plugin downloads the ZIP and verifies its SHA-256 hash.
4. It rejects unsafe ZIP paths, oversized archives and archives without a root `index.html`.
5. It extracts into app-private storage and switches Capacitor's local WebView server to that directory.
6. The previous server path remains available until the updated game finishes booting. If boot fails on a subsequent launch, the plugin rolls back.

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

The Web Play GitHub Actions workflow also creates the versioned archive after its production build and includes it in the Pages deployment. The Android app polls the manifest at launch, on foreground, when connectivity returns and every ten minutes.

## APK versus web updates

This update channel changes HTML, CSS, JavaScript and other files in the Vite web build. A new APK is still required for native Java/Kotlin changes, Capacitor plugin changes, Android permissions, package identity or APK signing changes.

The Android debug APK's persistent signing key is separate from this update mechanism. It only determines whether Android permits a new APK to install over an existing installation.
