# Techy Clicker · Capacitor + PixiJS

The `web/` application is the shared Web Play and Android game client. The Rust/Lua implementation on `main` remains intact.

## Stack
- Capacitor 7 for the Android WebView container and native bridges.
- PixiJS 8 for the interactive GPU-rendered processor stage.
- Vite 6 for browser development and production builds.
- IndexedDB via `idb` for offline-first local save data and preferences.
- Hand-authored SVG artwork bundled as ordinary web assets. There is no separate resource-pack downloader or manifest step.

## Current systems
- Home, Shop, Stats and More navigation. Settings opens from the More screen.
- Six generator tiers, tap upgrades, prestige, daily rewards and capped offline production.
- Permanent Core upgrades: Neural Link, Power Routing and Efficient Compute.
- Achievement milestones with one-time Tech Point rewards.
- Save schema v2 migration that preserves existing v1 progress.
- One shared Vite asset bundle for browser Web Play and the Android app.
- The processor stays centered while its orbit animates independently; taps give a short scale response.
- Runtime UI refresh is separated from the 4 Hz economy tick.
- Economy tests and GitHub Actions build validation.

## Local development
```sh
cd web
npm install
npm test
npm run dev
npm run build
```

## Android
```sh
cd web
npm install
npm run build
npm run android:add
npm run android:sync
npm run android:debug
```

The debug APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.

## CI
The **Capacitor Android APK** workflow runs tests, builds the web client, generates the Android project, syncs Capacitor and assembles an unsigned debug APK. Download the `techy-clicker-android-debug` artifact from the GitHub Actions run.

The APK build has passed in CI. Physical-device testing and a signed release build remain separate steps.

## Save behavior
Saves currently live in IndexedDB per browser/app installation. Shared game assets do not mean shared player saves; cross-device Web Play save synchronization needs a separate sync service or explicit export/import.


## Web Play publishing and cache updates

The Web Play site is built and published to GitHub Pages by `.github/workflows/web-play-publish.yml`. Every push to `main` or `capacitor/pixijs-foundation` that changes `web/**` runs the game tests and production build first. GitHub Pages deployment only runs after that validation job succeeds. Pull requests run validation without publishing.

The publish workflow stamps a unique build ID into `public/build-meta.json` and `public/sw.js`. The service worker checks for a new deployment when Web Play opens, when its tab regains focus, and periodically while it remains open. It fetches the latest HTML, caches versioned assets, removes old app caches after activation, and reloads an already-open game after an update takes control. Game saves remain local in IndexedDB and are not uploaded by this publishing process.

Settings includes a Developer menu only in debug builds. It reports the app/build version, build channel and ID, commit, build date, PixiJS and Capacitor versions, database schema and Web cache status. The Android debug workflow stamps its own debug build metadata into the APK.


### One-time GitHub Pages setup

The repository owner must enable Pages once because the workflow token cannot create the Pages site without repository administration access. Open repository Settings → Pages → Build and deployment, then set Source to **GitHub Actions**. After that, successful pushes publish automatically.


## Android live updates

Android uses a small custom Capacitor native plugin named `BundleUpdater`. It checks the GitHub Pages manifest at `/updates/manifest.json`, downloads a versioned ZIP, verifies its SHA-256 checksum, safely extracts it into app-private storage and switches Capacitor's supported local WebView server base path to the new folder. The previous bundle path is retained until the updated game completes startup. If startup does not confirm readiness after a retry, the native plugin restores the previous bundle.

This is an unsigned update channel. SHA-256 detects corruption or a mismatched archive; it is not a publisher signature. The manifest and archive are fetched over HTTPS from this repository's GitHub Pages site. This changes web assets only. Native Java/Kotlin code, Capacitor plugins, permissions and APK signing changes still require a new APK.

To publish a web-only update, increment the `version` in `package.json`, then run:

```sh
npm test
npm run build
npm run bundle:publish
git add package.json public/updates
git commit -m "Publish web bundle update"
git push
```

The Web Play workflow also publishes the generated manifest and ZIP to GitHub Pages after the production build passes. The Android app checks on launch, when it returns to the foreground, when connectivity returns and every ten minutes while open. The installed bundle is kept locally for offline play.
