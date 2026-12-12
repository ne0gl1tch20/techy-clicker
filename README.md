# Techy Clicker

A mobile-first incremental clicker built with **Capacitor + PixiJS**. The same game engine powers the Android app and the browser build.

## Gameplay

- Tap to earn Tech Points, then automate production with six generator tiers.
- Upgrade tap power and unlock permanent Core upgrades.
- Prestige for Cores and permanent progression bonuses.
- Claim daily rewards and unlock milestones.
- Track lifetime production, taps, generators, employee contributions and progression.
- Recruit six specialists, promote employees, expand the team to eight slots and keep the entire team through Prestige.
- Celebrate six distinct seasonal events with unique visual effects, including New Year fireworks.
- View a live production breakdown that includes generator output and team automation.
- Automatic local saves and up to 8 hours of offline progress.

## Major update 0.3.0

This update introduces the employee management system, permanent team progression, seasonal celebrations and a more complete production breakdown. Expanded hiring slots, employee levels and hires survive Prestige and are retained when saves are loaded. Statistics now live under More while Team has a dedicated primary navigation tab.

The browser edition is the primary release target for this update. No new APK is required because this release changes the web game only.

## App architecture

- **PixiJS 8** renders the interactive processor stage.
- **Capacitor 7** packages the web engine as a native Android app.
- **IndexedDB** stores local game progress and settings.
- **GitHub Pages** hosts the browser build.
- **GitHub Actions** tests and builds the web engine, publishes checked Web Play builds and creates Android debug APKs.
- **Capacitor Updater** downloads authenticated Android HTML/CSS/JavaScript bundles from GitHub Pages. Native plugin changes still require a new APK.
- **Persistent APK signing** keeps the debug APK certificate stable across GitHub Actions builds, allowing future APKs to install as updates.

The app is offline-first. Browser builds check GitHub Pages for updates when the app starts, regains focus or reconnects to the internet. Android builds check a signed OTA manifest on startup, focus and reconnect, download an encrypted bundle, verify its signed checksum and queue it for the next app restart. The bundled app remains available offline. Native plugin, permission or Android code changes still require a new APK.

See [web/OTA_UPDATES.md](web/OTA_UPDATES.md) for the Termux setup. APK signing uses a persistent JKS keystore stored as GitHub Actions secrets. OTA bundle signing uses a separate RSA key whose private half stays on your device and whose public half is embedded in the app.

## Development

```sh
cd web
npm install
npm test
npm run build
npm run dev
```

## Android

The Android project is generated and synchronized from `web/` using Capacitor:

```sh
cd web
npm install
npx cap add android
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```

The GitHub Actions workflow **Capacitor Android APK** builds and uploads a debug APK artifact for testing.