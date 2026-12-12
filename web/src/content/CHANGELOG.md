# Techy Clicker changelog

**Project history:** December 6–12, 2026  
**Reviewed:** 545 commits, from the initial commit through the current `main` revision. Repeated implementation, test and fix commits are consolidated below. Rust-only implementation work is intentionally excluded.

## 0.3.0 · Major web game update

### Core gameplay and economy
- Built the technology-themed incremental game around Tech Points (TP), manual tapping and passive production.
- Added six production generators, escalating purchase costs, tap-strength upgrades, prestige resets and permanent Core progression.
- Added offline progress, fractional idle production, automatic saving and persistent local game state.
- Added compact number formatting from K through Vgn and corrected fractional production-rate display.
- Added a production breakdown that shows the actual sources of TP generation, including employee and Gem bonuses.
- Set the Auto Tapper base production to **1 TP per second**.

### Gems and rewards
- Added Gems as a persistent second currency with a wallet visible throughout the game.
- Added a seven-day daily Gem reward streak and a reward calendar.
- Added the Gem Store with permanent tap, income and discount upgrades.
- Added animated Gem collection and wallet feedback.
- Added five arcade minigames: **Gem Rush**, **Number Sprint**, **Reaction Strike**, **Memory Grid** and **Crystal Breaker**.
- Minigame rewards scale with active playtime and score, are granted once per completed session and are capped at 25 Gems per run.

### Team progression
- Added a persistent employee roster with recruitment, promotion levels and individual perks.
- Added hiring-capacity expansion and save normalization for unlocked slots.
- Added team bonuses to tapping and production, with employee contributions shown in the production breakdown.
- Team progression survives prestige resets.

### Events and seasonal systems
- Added the Events screen, calendar-based seasonal themes and developer event controls.
- Added seasonal stage lighting, orbit effects, particles and themed visual treatments.
- Added seasonal passive-production bonuses and a Beta Testing reward track.
- Made seasonal effects default on, respect the reduced-motion preference and pause while the app is backgrounded.
- Reduced particle rendering cost for mobile devices.

### Player identity, saves and music
- Added a three-step first-launch flow: create a profile, choose a save slot and start playing.
- Added editable player names, bios, avatars, banners and profile pictures.
- Added multiple isolated save slots, slot switching, duplication, import/export and recoverable backups.
- Added Base64 text save import and export.
- Added a background Music Studio with local audio import, embedded MP3 metadata, playlists, seeking, repeat, shuffle and mixer controls.
- Added native audio focus handling and background playback preferences.

### Interface and presentation
- Built a responsive, touch-first interface for mobile and desktop-sized screens.
- Added Home quick-access generator cards and a reorganized More hub.
- Added original generator artwork in SVG and PNG formats, plus a PixiJS processor stage.
- Added animated TP counters, floating tap rewards, purchase feedback, Gem-flight effects and seasonal animations.
- Added AMOLED mode, compact numbers, haptics, particles and reduced-motion settings.
- Improved safe-area handling, scrolling, screen transitions, button feedback and small-screen layouts.

### Android app and resource delivery
- Established the Capacitor Android app runtime with PixiJS as the web game renderer.
- Added a lightweight bootstrap screen that checks, downloads and installs the game bundle before launch.
- Added checksum-verified resource bundles, manifest size metadata, download progress, retry states and bounded update checks.
- Added automatic resource update checks on launch and app resume, plus WebView reload after bundle activation.
- Added native profile persistence and native audio integration.
- Added Android back navigation between game screens and an exit confirmation on Home.
- Added a resource-cleanup action that removes downloaded game bundles while preserving save slots, profile and settings, then closes the app and routes the next launch through bootstrap.

### Developer tools and release pipeline
- Added a debug-only developer menu with build metadata, runtime logs, OTA diagnostics, a command line and a JSON save editor.
- Added debug commands for testing TP, Gems and daily rewards.
- Added build number, commit SHA, build channel and build-date metadata to Android and Web Play artifacts.
- Added GitHub Actions workflows for Android debug APKs, the one-time release APK and GitHub Pages Web Play publishing.
- Added APK artifact cleanup so older generated APKs do not clutter the latest workflow release.
- Added CI dependency caching, workflow scoping and non-emulator web-engine validation.

### Reliability and regression coverage
- Added automated tests for the economy, daily rewards, teams, events, launcher/bootstrap flow, audio studio and native updater registration.
- Hardened startup so optional graphics, storage, audio and update services cannot block core game controls.
- Fixed updater timeouts, resource cleanup edge cases, save migration, navigation regressions, number overflow and mobile rendering issues.
- Added regression checks for Android back behavior, resource deletion and save preservation, build metadata, menu navigation and arcade interactions.

## Project foundation

- Started as an incremental-game experiment, then moved the active game to a web-first Capacitor + PixiJS architecture.
- Kept the game offline-first: saves and imported music are local, while the Android bootstrap can fetch verified game resources.
- Added project documentation for resource updates, asset hosting, save slots, music and the 0.3.0 update.
- Added an About page with third-party license information and a direct GitHub source-code link.

## Scope note

This changelog describes the active web game, Android/Capacitor app, shared resources, tests and release tooling. Rust-only source changes and the archived legacy Rust implementation are not included.
