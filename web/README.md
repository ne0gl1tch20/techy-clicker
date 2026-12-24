# Techy Clicker Web Client

The web/ directory contains the current Capacitor Android client and its shared web build. The game is an offline-first JavaScript application.

## Runtime stack

- **Capacitor 7** provides the Android WebView container and native plugin bridge.
- **Vite 6** builds the game and its bootstrap experience.
- **PixiJS 8** renders the interactive processor stage.
- **Three.js** powers selected 3D scenes.
- **IndexedDB**, accessed through idb, stores local game data and save slots.
- **JavaScript ES modules** organize game logic, data, UI rendering, navigation, interactions and persistence.

The current interface is built with HTML, CSS and JavaScript DOM rendering. React is not currently part of the application.

All current web-game artwork lives under `public/assets/`. Keep new seasonal, generator, interface and ambient assets in their matching subfolders; do not add runtime artwork under `src/assets/` or `public/resources/`. The root `resources/` directory belongs to the archived Rust client and is intentionally separate.

## Source layout

- src/core/: game systems, economy, progression, resource updates and runtime services.
- src/data/: game content and build metadata.
- src/ui/: page renderers, visual effects, audio and interface components.
- public/assets/: the single source of truth for runtime artwork, organized into generators/, seasonal/, ui/ and ambient/.
- src/navigation/: page navigation and Android back handling.
- src/interactions/: input and UI interaction bindings.
- src/database/: IndexedDB persistence and save-slot operations.
- bootstrap/: startup and first-launch/update flow.
- native/android/: custom Android native integration, including the resource updater.
- tests/: Node test-runner and browser integration tests.

src/main.js currently acts as the application composition root, wiring these modules together.

## Local development

From the web/ directory, run npm install, npm test, npm run dev and npm run build.

Useful additional checks: npm run test:bootstrap, npm run test:browser and npm run build:bootstrap:check.

## Android

From the web/ directory, run npm install, npm run android:sync and npm run android:debug.

The debug APK is written to web/android/app/build/outputs/apk/debug/app-debug.apk.

## Saves

Player saves are stored locally in IndexedDB and organized into save slots. The current save schema version is recorded in src/data/build-info.js. Game resource updates are separate from save data; updating web resources must not erase player saves.

## Android resource updates

The Android app uses the custom Capacitor plugin BundleUpdater. Its current update flow:

1. Checks the published resource manifest.
2. Downloads a versioned ZIP archive.
3. Verifies the archive's SHA-256 checksum.
4. Extracts into app-private staging storage and validates the bundle.
5. Activates the staged version.
6. Keeps the previous bundle available until startup is confirmed.
7. Rolls back to the previous bundle if the updated game fails its startup confirmation.

Resource versions are currently stored in separate versioned directories. Changed-file-only updates and lower-peak-storage installation are future improvements, not current behavior.

SHA-256 detects archive corruption or a checksum mismatch. It does not authenticate the publisher. Web asset updates do not replace native Android code, Capacitor plugins, permissions or APK signing changes; those require a new APK.

## Build and publishing

The package scripts in package.json define the supported build and test commands. GitHub Actions validates the game before publishing Web Play resources. Check the workflow run for the exact commit before treating a build or deployment as successful.

The debug Developer menu exposes build and resource information in debug builds. Build metadata is defined in src/data/build-info.js and stamped by the relevant build workflows.
