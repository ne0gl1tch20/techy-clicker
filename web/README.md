# Techy Clicker · Capacitor + PixiJS

The `web/` application is a parallel migration track. The Rust/Lua implementation on `main` remains intact.

## Stack
- Capacitor 7 for the Android WebView container and native bridges.
- PixiJS 8 for the interactive GPU-rendered processor stage.
- Vite 6 for local development and production builds.
- IndexedDB via `idb` for offline-first save data and preferences.
- Hand-authored SVG iconography and a SHA-256 verified core visual resource pack.

## Current systems
- Home, Shop, Stats and Settings screens with safe-area-aware, fixed navigation.
- Six generator tiers, tap upgrades, prestige, daily rewards and capped offline production.
- Permanent Core upgrades: Neural Link, Power Routing and Efficient Compute.
- Achievement milestones with one-time Tech Point rewards.
- Save schema v2 migration that preserves existing v1 progress.
- Resource manifest with SHA-256 verification before PixiJS loads the processor SVG.
- Runtime UI refresh separated from the 4 Hz economy tick to avoid rebuilding the whole screen every frame.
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
npx cap add android
npm run cap:sync
npx cap open android
```

The Android project has not yet been generated or device-tested in this migration branch. Run `npx cap add android` once before syncing.

## Next milestone
Add resource-pack download/update manifests, save export/import, additional achievements and Android CI APK packaging. Keep the Rust/Lua game untouched until parity is reviewed and accepted.
