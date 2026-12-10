# Techy Clicker

A mobile-first incremental clicker built with **Capacitor + PixiJS**. The same game engine powers the Android app and the browser build.

## Gameplay

- Tap to earn Tech Points, then automate production with six generator tiers.
- Upgrade tap power and unlock permanent Core upgrades.
- Prestige for Cores and permanent progression bonuses.
- Claim daily rewards and unlock milestones.
- Track lifetime production, taps, generators and progression.
- Automatic local saves and up to 8 hours of offline progress.

## App architecture

- **PixiJS 8** renders the interactive processor stage.
- **Capacitor 7** packages the web engine as a native Android app.
- **IndexedDB** stores local game progress and settings.
- **GitHub Pages** hosts the browser build.
- **GitHub Actions** tests and builds the web engine, publishes checked Web Play builds and creates Android debug APKs.

The app is offline-first. Browser builds check GitHub Pages for updates when the app starts, regains focus or reconnects to the internet. Updated web assets are cached for offline use. Android builds use bundled assets and receive updates through a new APK build.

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