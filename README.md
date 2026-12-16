# Techy Clicker

🎮 Techy clicker is a mobile-first incremental game for Android. You can tap to earn Tech Points, build automated production, grow your team and keep progressing through Prestige!

**Built with Capacitor, PixiJS, ThreeJS and JavaScript.**

## Play and progress

- 👆 Tap to earn Tech Points, then buy generators to produce them automatically.
- 🌩 Improve tap power, unlock permanent upgrades and Prestige for long-term bonuses.
- 👥 Recruit people, level up your team and expand your hiring slots.
- 💎 Collect daily Gems, claim milestones and explore seasonal events.
- 🎨 Customize the game with settings such as language, reduced motion and AMOLED appearance!
- 💾 Keep your progress in local save slots! Something special is, it generates offline!

The game also has a background, and yeah, day/night cycle can follow your clock or use a time you choose, while seasonal events can change the atmosphere behind the regular game interface!

## Where the game runs

| Version | What it does |
| --- | --- |
| **Android** | A small native Capacitor app hosts the game and handles Android features such as haptics, audio and resource updates. |
| **Browser** | The same web game runs on the web without needing the Android wrapper. |

## How updates work

The Android app starts with a very small size with no resources, or as you can call a **game**. On first launch, it guides you through your profile and save slot, asks before downloading the game resources, then downloads and verifies the resources.

Most game changes are web-resource updates, so they do not need an an app update.  However, any updates that updates its in-app code needs to update.

## A quick look at the technology 👩‍💻

- **Capacitor 7** packages the web game as an Android app.
- **PixiJS 8** renders the interactive processor stage.
- **Three.js** renders the ambient 3D background.
- **IndexedDB** stores local game progress and settings.
- **GitHub Pages** hosts browser builds and downloadable game resources.
- **GitHub Actions** runs tests, builds resources and makes any apps!

The project is played without internet. Game progress and settings are stored in your device, and the bundled resource you download remains there without a internet! connection. Please note that any resource updates need an active internet connection to download!

## Project notes! 📝

- [Changelog](CHANGELOG.md) for grouped feature updates and fixes.
- [Android resource updater setup](web/OTA_UPDATES.md) for signing and publishing OTA bundles.
- [Commit history](https://github.com/ne0gl1tch20/techy-clicker/commits/main) for the full source history.

## Whats more? 🤔
- Save Ranks!
- Worlds!
- Background Music Studio!
- Seasonal Content!
- LOTS OF PROGRESSION YOU MIGHT DISCOVER.

---

Thanks for checking out Techy Clicker! Enjoy! 🥰
