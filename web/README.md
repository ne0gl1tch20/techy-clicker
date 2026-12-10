# Techy Clicker · Capacitor + PixiJS foundation

This is the new web-engine track. The existing Rust/Lua implementation remains untouched on `main`.

## Stack
- Capacitor 7: Android container and native bridge.
- PixiJS 8: GPU-accelerated 2D stage and effects.
- Vite 6: fast local development and production bundling.
- idb 8: small IndexedDB wrapper for structured local save/settings stores.
- Hand-authored SVG icon set and CSS UI; no icon-font or UI framework dependency.

## Architecture
- `src/core/economy.js`: deterministic economy and progression functions.
- `src/core/database.js`: IndexedDB persistence.
- `src/data/game-data.js`: generator definitions and default state.
- `src/ui/icons.js`: handpicked inline SVG icons.
- `src/main.js`: app orchestration, Pixi stage and screen rendering.
- `src/styles.css`: responsive, safe-area-aware interface.

## Run
From this directory: `npm install`, `npm run dev`, then `npm run build`.

For Android: `npx cap add android` once, then `npm run cap:sync` and open the generated Android project in Android Studio.

## Current milestone
- Home, Shop, Stats and extended Settings screens.
- Six original generator tiers and the Rust/Lua economy's click, generator, tap-upgrade, prestige and daily reward rules.
- IndexedDB save/settings persistence, 10-second autosave and up to 8 hours of offline earnings.
- PixiJS-rendered animated processor stage, custom SVG iconography, reduced-motion and particle settings.
- Status-bar separation and CSS safe-area handling for edge-to-edge Android devices.

Next: add automated economy/database tests, resource-pack manifest + integrity verification, achievements, permanent Core upgrades, and Android CI packaging.
