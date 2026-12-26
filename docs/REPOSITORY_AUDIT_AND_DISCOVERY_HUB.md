# Repository audit and Discovery Hub

**Audit baseline:** `main` at `9b2731f86b784c40f800f7b84555000da20372b8` (2026-12-26).  
**Purpose:** Build a source-checked public landing page and wiki without replacing or competing with the Android game.

## Repository inventory

The recursive Git tree contained **306 tracked files**, including **265 under `web/`**.

| Area | Inventory |
|---|---:|
| Core game modules | 41 JavaScript files |
| UI modules | 35 JavaScript files |
| Minigame modules | 11 JavaScript files |
| Locale packs | 23 JSON files |
| Node test files | 62 |
| Playwright browser specs | 1 |
| Generator definitions | 10 |
| Worlds | 3 |
| Seasonal event definitions | 13 |
| Arcade games | 10 |

The repository also contains Android/Capacitor integration, build and release workflows, documentation/specifications, reference HTML prototypes, SVG/PNG artwork, and a legacy `old/` Rust/Cargo tree. The legacy tree and `reference/` prototypes are not the active runtime.

## Verified active architecture

- Vite builds the active JavaScript ES-module application.
- Capacitor 7 packages the game for Android.
- PixiJS 8 handles the 2D processor/game stage; Three.js supplies ambient 3D scenes.
- React 19 is used for selected UI views, alongside the existing renderer and controller modules.
- IndexedDB-backed local save data supports save slots and recovery flows.
- Core gameplay, progression, Wishes, teams, worlds, events, objectives, notifications, audio, minigames, navigation, UI and localization are separated into domain modules.
- Node's built-in test runner runs the automated unit/regression suite; Playwright covers the browser entry guard.

## Player-facing systems documented

1. Core loop, tapping and passive production.
2. Three currency families: Tech Points, Gems, and world-specific Candy/Cosmic Points.
3. Ten generators and Core, generator and Gem Shop upgrades.
4. Per-world Prestige and three world economies.
5. Save Rank up to 120, including the SR5 access milestone and SR10/SR20 world milestones.
6. Wishes, rarity rates, per-world pity and duplicate fragments.
7. Employees, collected characters and team bonuses.
8. Daily rewards, achievements and the 28-day Objective track.
9. Thirteen seasonal event definitions and the event archive/configuration systems.
10. Ten arcade minigames.
11. Save slots, backups, import/export, settings, profiles and notification controls.
12. Music, 2D/3D visuals, animations and cinematics.
13. Developer tools, localization, testing and architecture.

The public wiki distinguishes player-facing behavior from developer-only previews. It does not describe planned proposals as shipped features.

## Important platform boundary

The current app entry point is intentionally native-only. The existing Playwright integration test checks that ordinary browser access is rejected and displays the unsupported-environment message. Therefore the public landing page does **not** pretend that the full game can be played in a browser. Its primary action points to the latest Android release; the wiki and Try Me section are supporting material.

## Audit finding corrected during this work

The game engine defines generator upgrades as `×1.65` per level. The shop card label still said `×1.5`, and five translated encyclopedia values (German, Spanish, French, Italian and Brazilian Portuguese) also used the old factor. The visible shop label and those translations were aligned with the engine. A regression test now checks all 23 locale packs.

The English encyclopedia lookup key retains its historical source wording for localization compatibility; the actual English display value and the other locale values are checked separately.

## Website architecture

The public hub is plain HTML, CSS and JavaScript under `web/site/`. It has no backend, API, account system, analytics, cookies, player-save access or external font dependency. Wiki search filters bundled static content in the browser. Try Me is a bounded sample calculation (Mini Server base output 6 TP/sec, ×1.65 per sample upgrade level, maximum five preview levels); it does not save state or grant rewards.

The Pages workflow builds and tests the existing game bundle first, publishes the Android resource archive from that unmodified build, then assembles the static discovery site into the Pages artifact. The normal Android/Capacitor build path remains unchanged.

## Verification boundaries

This audit inventories the complete tracked tree and cross-checks the active runtime, data definitions, major domain modules, test structure, build workflows and platform guard. It does not claim a manual review of every historical proposal, every binary asset's visual content, or professional proofreading of every translated sentence. Automated locale key/placeholder checks remain the translation quality gate; physical Android testing remains separate from CI.
