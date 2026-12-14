# Techy Clicker

A mobile-first incremental game for Android and the browser. Tap to earn Tech Points, build automated production, grow your team and keep progressing through Prestige.

**Built with Capacitor, PixiJS and JavaScript.** The Android app and browser edition use the same game engine.

## Play and progress

- Tap to earn Tech Points, then buy generators to produce them automatically.
- Improve tap power, unlock permanent upgrades and Prestige for long-term bonuses.
- Recruit specialists, level up your team and expand your hiring slots.
- Collect daily Gems, claim milestones and explore seasonal events.
- Customize the game with settings such as language, reduced motion and AMOLED appearance.
- Keep your progress in local save slots, with backups and up to 8 hours of offline progress.

The game also has an animated 3D ambient background. Its day/night cycle can follow your phone's local time or use a time you choose, while seasonal events can change the atmosphere behind the regular game interface.

## Where the game runs

| Version | What it does |
| --- | --- |
| **Android** | A small native Capacitor app hosts the game and handles Android features such as haptics, audio and resource updates. |
| **Browser** | The same web game runs on the web without needing the Android wrapper. |

## How updates work

The Android app starts with a lightweight bootstrap. On first launch, it guides you through your profile and save slot, asks before downloading the game resources, then downloads and verifies the bundle.

After verification, the app prepares the staged game engine by loading its JavaScript modules and warming up WebGL shaders when the device supports it. It then activates the resources and opens the main game.

Most game changes are web-resource updates, so they do not need a new APK. Changes to native Android code, plugins or permissions do need a new APK. The app keeps its current game available while an update is being prepared.

For the Android updater setup, see [web/OTA_UPDATES.md](web/OTA_UPDATES.md).

## Run the browser version locally

You need Node.js and npm installed.

```sh
cd web
npm install
npm run dev
```

To run the tests and create a production build:

```sh
npm test
npm run build
```

## Build the Android app

Run these commands from the `web/` directory. If the Android platform has already been added to the project, skip the `npx cap add android` command.

```sh
cd web
npm install
npx cap add android
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```

The debug APK is created by Gradle. You can also use the **Capacitor Android APK** GitHub Actions workflow to build a test APK.

## A quick look at the technology

- **Capacitor 7** packages the web game as an Android app.
- **PixiJS 8** renders the interactive processor stage.
- **Three.js** renders the ambient 3D background.
- **IndexedDB** stores local game progress and settings.
- **GitHub Pages** hosts browser builds and downloadable game resources.
- **GitHub Actions** runs tests, builds Web Play resources and creates Android debug APKs.

The project is offline-first. Game progress and settings are stored locally, and the bundled game remains available without a network connection. Updates need an internet connection to download.

## Project notes

- [Changelog](CHANGELOG.md) for grouped feature updates and fixes.
- [Android resource updater setup](web/OTA_UPDATES.md) for signing and publishing OTA bundles.
- [Commit history](https://github.com/ne0gl1tch20/techy-clicker/commits/main) for the full source history.

---

Thanks for checking out Techy Clicker.
