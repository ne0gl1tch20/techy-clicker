# Techy Clicker Android Client & Web Resources

The `web/` directory contains the active Capacitor Android client, its shared game-resource build, automated tests and the static GitHub Pages discovery hub. The game is an offline-first JavaScript application; the public website is a separate static companion.

## Runtime stack

- **Capacitor 7** provides the Android WebView container and native plugin bridge.
- **Vite 6** builds the game and its bootstrap experience.
- **PixiJS 8** renders the interactive processor stage.
- **Three.js** powers ambient 3D scenes.
- **React 19** renders selected UI views; the rest of the application continues to use its existing DOM renderers and controllers.
- **IndexedDB** stores local game data and save slots.
- **JavaScript ES modules** organize game logic, data, UI rendering, navigation, interactions and persistence.

The game supports three delivery environments: the Capacitor Android app, Chrome/Web Play on GitHub Pages, and the Windows desktop host. Chrome is an approved browser for the published Web Play route at https://ne0gl1tch20.github.io/techy-clicker/game. Browser saves use that browser's local storage and remain separate from Android app-private saves unless transferred through the game's save-transfer tools. The GitHub Pages discovery hub and wiki are separate static companion pages.

## Source layout

- `src/core/`: economy, progression, worlds, events, notifications, minigames and runtime services.
- `src/data/`: game definitions, content and build metadata.
- `src/ui/`: page renderers, visual effects, audio and React UI views.
- `src/styles/`: modular game styles.
- `src/locales/`: 23 JSON locale packs.
- `src/navigation/` and `src/interactions/`: navigation and input bindings.
- `src/database/`: IndexedDB persistence and save-slot operations.
- `public/assets/`: runtime artwork, organized by generators, seasonal themes and UI.
- `bootstrap/`: startup and first-launch/update flow.
- `native/android/`: custom Android native integration, including the resource updater.
- `minigames/`: lazily loaded arcade scenes.
- `tests/`: Node regression tests and Playwright browser integration.
- `site/`: static landing page, searchable wiki and no-save Try Me sandbox.
- `scripts/assemble-discovery-site.mjs`: assembles the public site into the Pages artifact after the game resource archive is generated.

`src/main.js` is the application composition root. The legacy Rust/Cargo project is archived under the repository's `old/` directory and is not the active client.

## Local development

From this directory:

```sh
npm install
npm test
npm run dev
npm run build
```

Useful additional checks:

```sh
npm run test:bootstrap
npm run test:browser
npm run build:bootstrap:check
npm run site:assemble
```

`site:assemble` is for the GitHub Pages publishing artifact. It overwrites the generated `dist/index.html` with the static landing page after the production game bundle and Android resource archive have already been built. It does not change the normal Capacitor Android build output.

## Android

From this directory, run `npm run android:sync` and `npm run android:debug`. The debug APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.

## Saves

Player saves are stored locally in IndexedDB and organized into save slots. Resource updates are separate from save data; updating web resources must not erase player saves.

## Android resource updates

The Android app uses the custom Capacitor plugin `BundleUpdater`. Its update flow checks the published manifest, downloads a versioned ZIP, verifies SHA-256, stages and validates the archive, activates it and retains rollback capability until startup is confirmed. Resource updates do not replace native Android code, Capacitor plugins, permissions or APK signing changes; those require a new APK.

## GitHub Pages discovery hub

The public site is plain HTML, CSS and JavaScript. It has no backend, API, account system, analytics, cookie use or player-save integration. Wiki search filters bundled static guide content locally. Try Me is a bounded sample calculation and does not award rewards or modify a game save.

The landing page and wiki content live in `site/`. Update the guides when the corresponding game systems change, and keep descriptions aligned with the active source and tests. The primary site action opens the browser game; the Android and Windows native builds remain available from the GitHub Releases page.

## Build and publishing

GitHub Actions validates the game before assembling and publishing the static discovery hub. The checksum resource archive is generated from the unmodified game build before the Pages landing page replaces the public entry document. Check the workflow run for the exact commit before treating a build or deployment as successful.
