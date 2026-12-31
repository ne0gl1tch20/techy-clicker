# Techy Clicker!

🎮 Techy clicker is a mobile-first incremental game for Android. You can tap to earn Tech Points, build automated production, grow your team and keep progressing through Prestige!

**Built with Capacitor, PixiJS, Three.js, React UI views and JavaScript.**

**[Open the Techy Clicker Discovery Hub](https://ne0gl1tch20.github.io/techy-clicker/)** for the landing page, searchable wiki and short no-save feature preview.

**[Play this game in browser!](https://ne0gl1tch20.github.io/techy-clicker/game/)**

## Play and progress

- 👆 Tap to earn Tech Points, then buy generators to produce them automatically.
- 🌩 Improve tap power, unlock permanent upgrades and Prestige for long-term bonuses.
- 👥 Recruit people, level up your team and expand your hiring slots.
- 💎 Collect daily Gems, claim milestones and explore seasonal events.
- 🎨 Customize the game with settings such as language, reduced motion and AMOLED appearance!
- 💾 Keep your progress in local save slots! Something special is, it generates offline!

The game also has a background, and yeah, day/night cycle can follow your clock or use a time you choose, while seasonal events can change the atmosphere behind the regular game interface!

## How updates work

The Android app starts with a very small size with no resources, or as you can call a **game**. On first launch, it guides you through your profile and save slot, asks before downloading the game resources, then downloads and verifies the resources.

Most game changes are web-resource updates, so they do not need an app update.  However, any updates that changes its in-app code (thats not part of resources) needs **YOU!** to check for updates in Settings > About page!

**In short, it's very similar to some of the games you can imagine!**

## Platform support

Techy Clicker shares one web game codebase across three runtimes:

- **Android:** Capacitor 7 application.
- **Chrome development:** Vite development server and browser build.
- **Windows desktop:** Tauri v2 with a Rust host and WebView2.

Windows development and packaging instructions are in [WINDOWS_DESKTOP.md](web/WINDOWS_DESKTOP.md). The Windows installer is produced with Inno Setup 6. Android and Chrome workflows remain separate and continue using their existing build commands.

## A quick look at the technology (peeks!) 👩‍💻

- **Capacitor 7** packages the web game as an Android app.
- **PixiJS 8** renders the interactive processor stage.
- **Three.js** renders the ambient 3D background.
- **IndexedDB** stores local game progress and settings.
- **GitHub Pages** hosts the static discovery hub and wiki; the full game is played in the official Android app.
- **GitHub Actions** runs tests, builds resources and makes any apps!

The project is played without internet. Game progress and settings are stored in your device, and the bundled resource you download remains there without an internet! connection. Please note that any resource updates need an active internet connection to download!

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
- More very soon!

**Watch out for resource updates! These might be new features, just as you wish!**

Suggest a new feature, mechanic or getting an error? Drop them in **Issues** section since my game is currently on beta-testing! LOVE!

If you encounter any signs of very non-cheerful tone in my documents, I am **VERY SORRY!!!** 😭

---

Thanks for checking out Techy Clicker! Enjoy! 🥰
