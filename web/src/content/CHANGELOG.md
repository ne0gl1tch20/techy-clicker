- Fixed mobile hold-to-buy pointer capture, prevented long-press text selection and made repeat purchases stop cleanly on release.

# Upgrade purchase responsiveness and hold-to-buy
- Upgrade purchases now debounce local IndexedDB persistence during rapid input, avoiding a queued full-save write for every repeat.
- Holding a generator, Gem, Core or tap upgrade button purchases immediately, then repeats with a short accelerating interval until release, cancellation, hiding the app or insufficient currency.
- Pointer-generated click events are suppressed after the hold action so the initial upgrade is never purchased twice.

## Currency store and simulated checkout
- Added a dedicated Currency Store page. Tapping the World Points or Gems balance in the top wallet opens the matching store panel.
- Added starter, value and mega bundles for both currencies. World Points bundles apply to the currently active world.
- Added a debug-build-only simulated checkout. Test prices are clearly marked as placeholders and no payment provider or real billing flow is called.
- Added keyboard-accessible wallet entry points and translated store copy across all 23 locale packs.
- Added regression coverage for wallet navigation, debug purchase guards and locale translations.

## Unified interface sizing and spacing
- Extended the shared design tokens across React-owned and legacy-rendered screens so page gutters, card geometry, typography, focus states and touch targets follow one consistent system.
- Consolidated the Mailbox stylesheet into one responsive layout instead of layered compact overrides, and connected its surfaces, borders, spacing and controls to the app-wide tokens.
- Added regression checks for stylesheet order, shared component contracts, mailbox responsiveness, reduced-motion handling and React localization-observer integration.
- No new player-facing copy or translation keys were introduced; existing 23-language dictionaries remain unchanged.

## Advanced Android notification engine
- Reworked native notification reconciliation around Android's pending-notification list, with a versioned local registry and stable IDs scoped to the active save slot.
- Quiet hours now defer eligible reminders until the configured local end time instead of clearing them; snoozes, expiration and outdated content are reconciled before delivery.
- Added localized Android channels, non-blocking startup reconciliation, Dev Menu diagnostics, a 10-second native test notification and daily check-in reminders scheduled for the next local midnight after a check-in is claimed.
- Kept event reward notices connected to their real game-state conditions and preserved the in-game Mailbox as a separate save-backed system.
- Added regression and 23-locale translation checks. Energy refill and finite production-completion reminders remain unregistered because those mechanics are not currently part of the game; remote push delivery remains unconfigured.

- Localized the More Settings heading and category descriptions in all 23 languages, and clarified the interface-language label to avoid repeating the section heading.
## Optional download-popup diagnostics
- Added a Dev menu switch to show live updater diagnostics inside the main HTML download popup.
- Kept the popup clean by default; enabling diagnostics is saved locally and remains restricted to debug builds.
- File paths and detailed per-file events remain confined to the diagnostics panel, never the normal progress line.

## Cleaner resource download progress
- Kept file paths and per-file preparation details out of the visible update status; those details are now recorded in developer diagnostics only.
- During active transfers, show one stable progress line with MB/s, percentage and downloaded MB / total MB. Connecting, verification and preparation use concise phase labels.

## Expanded world character collections
- Added 50 new original characters to each of Techy World, Candy World and Cosmic World, increasing the total roster from 230 to 380.
- Kept every Wish pool exclusive to its home world, with the existing rarity, perk, pity and duplicate-fragment systems unchanged.
- Reused existing localized role and description copy; character names remain proper names, so no new translation keys or English fallbacks were introduced.
- Updated roster-size and world-pool regression tests.

## Independent Objective Rank and download-rate fixes
- Restored the 12-level Objective Rank as its own seasonal progression, driven by Objective EXP rather than Save Rank.
- Objective roadmap rewards unlock every 100 Objective EXP; season rollover resets seasonal reward claims while keeping Save Rank untouched.
- Rehydrated settings SVG icons after React static-island mounting so Notifications and Data & System headings retain their icons.
- Fixed tailored-download throughput measurement to exclude manifest comparison, file hashing, staging and reuse time. Main HTML now reports active transfer throughput and uses KB/s for rates below 0.01 MB/s.

## Objectives vertical Save Rank roadmap
- Rebuilt the Objectives reward track as a compact vertical three-lane roadmap: free rewards on the left, connected Save Rank nodes in the middle and paid rewards on the right.
- Roadmap levels now follow the active save's Save Rank progression rather than the old 12-level Objective EXP track.
- Added a one-time 1,000,000-Gem paid pass per save, with separate paid reward claims for every unlocked and future level.
- Preserved daily and weekly Objective EXP as a separate task progression system.

- Made resource transfer speed visible in the bootstrap with readable B/s, KB/s and MB/s values instead of rounded zeroes.
- Automatically remove obsolete resource versions after a successful game startup, retaining the active bundle and one rollback copy. Unchanged files remain shared through hard links.

- Simplified Quick Access generator actions to purchase-only buttons. Buying generators no longer bundles an automatic ×1.5 production upgrade; production upgrades remain separate in the shop.

- Made the global app topbar more compact: reduced its vertical footprint, brand mark and title typography, plus the Gems wallet padding, icon and balance text. Preserved safe-area spacing and the custom faceted gem icon.\n\n- Moved the Event Archive shortcut to a fixed top-right position directly below the app topbar, keeping it clear of the title and navigation controls.\n\n## Debug build and About screen reliability
- Resolve the installed Android APK channel through the native BundleUpdater before game-session diagnostics initialize. Debug APKs now keep the developer menu and updater diagnostics available even when the shared OTA game resources are stamped as Web.
- Reuse the resolved native build identity during Web Play sync so a second, delayed native bridge lookup cannot hide the developer entry again.
- Bound About version metadata lookups and fetch native app/resource status concurrently, so a stalled WebView bridge cannot leave the version panel waiting indefinitely.
- Ignore stale About refresh responses and avoid remounting static About React groups every time the screen is opened.

## About app updater React migration
- Migrated Debug APK update status, download progress, download and install actions into a React-owned About panel.
- The resource manager publishes app-update view models; APK checking, download progress events and Android package installation remain in the updater controller.

## Resource updater dialog React migration
- Replaced the static resource-update dialog with a React-owned progress and confirmation view.
- Resource updater logic now publishes progress phase, percent, status text and confirmation callbacks to React. Manifest checks, SHA-256 verification, native installation, activation and rollback remain outside React.
- Moved live updater diagnostics into the React dialog view without changing the bootstrap flow.

## Incremental React UI migration
- Migrated About version metadata and the About updater, bootstrap-preference and open-source presentation groups into React-owned UI islands. Existing IDs and updater actions remain connected to the resource/app update controllers.
- Migrated Settings presentation groups and the category menu into independent React-owned UI islands. Preference persistence, notification permissions, ambient previews and resource cleanup remain in the existing settings/controller modules.
- Migrated Developer menu presentation groups and diagnostics log list into React-owned UI islands. Developer commands, file exploration, save editing and test tools remain in their specialized controllers.

## Incremental React UI migration
- Migrated Team roster, Chill slots, hiring candidates and saved presets into React-owned presentation subtrees. Team calculations and hire, promote, rest, preset and expansion actions remain in the existing controllers.
- Migrated Wishes result cards and character collection cards into React-owned presentation subtrees. Wish rolls, pity, collection filters and character actions remain outside React.
- Migrated Shop generator, Gem Shop and Core upgrade cards, including Home generator cards, into React-owned presentation subtrees. Purchase validation, pricing, balances and game state remain in the existing economy/controller modules.
- Added a compatibility fragment adapter that preserves the existing DOM structure and delegated data attributes while React takes ownership of each migrated subtree. PixiJS, Three.js, live HUD counters, game loop and bootstrap remain outside React.

## Production History\n- Added rolling hourly and daily Tech Point production records to Statistics, including period totals, peak production rates and a best-ever rate.\n- History is saved with the active save and starts tracking after this update; earlier periods are not fabricated.\n- Retains up to 48 hourly periods and 30 daily periods to keep save growth bounded.\n\n## Daily and weekly Objectives progression
- Added a dedicated Objectives page with daily check-in, Tech Core tapping and generator purchase goals, plus weekly milestones.
- Added a 12-level, 28-day reward roadmap with separate Objective EXP and claimable Gem rewards.
- Progress is saved locally, daily tasks reset each day and weekly tasks reset on Monday. Missed days do not create punitive streaks.
- Replaced the automatic daily Gem popup with an optional claim flow inside Objectives and a quiet ready-to-claim indicator.

## Three-dimensional ping pong Easter egg
- Added a lazy-loaded, fully playable Three.js ping pong match from About → App version → Preview 3D Ping Pong.
- Built a detailed table, net, paddles, ball, arena lighting, score display, rival paddle AI, rally physics, pause/resume and first-to-seven matches.
- Added touch and mouse drag controls for the player's paddle, responsive portrait/landscape camera framing, capped pixel ratio, low-power rendering and automatic pause when the app is backgrounded.
- The mini-game is isolated from the player's save data and is loaded only when Preview is tapped.

## Shared bootstrap settings in About
- Added Wi-Fi-only downloads and automatic app-update checks to About.
- About, regular Settings and the built-in bootstrap now use the same updater preference record. Controls synchronize when About opens and whenever a preference changes.

## Planetary roadmap, rocket travel and Wish cinematic polish
- Rebuilt Worlds as a zoomable and pannable 2D planetary roadmap with bounded camera movement, locked/unlocked planet states, contextual details and direct travel actions.
- Added a skippable 8-second Three.js rocket journey between unlocked planets, with origin/destination planet detail, engine effects, starfield travel and layered launch/cruise/arrival audio. Successful travel returns to the Home screen.
- Added a reduced-motion path and direct handoff when ambient 3D backgrounds are disabled. World unlock checks remain based on the existing Prestige-in-source-world rules.
- Enriched the 3D Wish reveal with orbiting planetary shards, an expanding energy portal and layered charge, portal, approach, impact, reveal and summary audio.

## World-specific Prestige progression
- Candy World unlocks at 10 Prestige earned in Techy World; Cosmic World unlocks at 25 Prestige earned in Candy World.
- Prestige earned in one world never advances another world's unlock requirement. Save Rank no longer unlocks worlds.
- Added the `unlockworld <home|candy|cosmic>` developer command for isolated world-access testing without granting Prestige.
- Removed command typeahead suggestions so the command field stays clear while the mobile keyboard is open.

## Handcrafted Save Rank world environments\n- Replaced the shared centered Save Rank stage with three separately composed Three.js environments: a detailed Techy research lab, an outdoor Candy valley and a Cosmic observatory.\n- Added deliberately offset foreground, middle-ground and distant landmarks, room architecture, windows, furniture, landscape elements and world-specific sky palettes.\n- Kept the center visually breathable for the Save Rank interface and preserved the existing low-power renderer, reduced-motion behavior and 2D overlay.\n\n## Independent world economies
- Techy World, Candy World and Cosmic World now have separate balances: Tech Points, Candy Points and Cosmic Points.
- Each world keeps its own generator counts, tap strength and tap-upgrade progression. First-time visits to Candy and Cosmic start at zero; returning restores that world's saved economy.
- Save Rank, Gems, team progression, Prestige and permanent Core/Gem upgrades remain global.
- Existing shared-economy saves preserve their current progress in Techy World and start alternate worlds fresh.
- Migrated saves to schema version 14 and added world-switching and migration regression tests.

## Unified Save Rank progression
- Removed the separate Save Slot Level track. Save Rank is now the single progression level and EXP pool.
- Converted the former Save Slot permanent bonuses into Save Rank milestone rewards.
- Migrated existing saves to schema version 13 without adding the duplicated EXP from the two former tracks together.
- Existing saves retain the higher earned progression, lifetime EXP and pending level-up reveals.
- Save slot management remains unchanged.

## World-exclusive teams, Wish pools and orbital reveal
- Each world now stores its own team roster, levels, resting members and hiring slots. Existing team progress migrates to Techy World and remains protected through Prestige.
- Added 65 Candy World and 65 Cosmic World characters alongside the existing Techy World collection, giving every world its own 60+ character Wish pool.
- Wish pulls, pity counters, active character bonuses and team eligibility are world-scoped. Characters cannot be wished for, activated or hired outside their home world.
- Added individual world-themed character emblems for Wish cards, collection entries, result summaries and team portraits.
- Rebuilt the Wish reveal as a fixed orbital viewpoint: a shooting star crosses the starfield, strikes the active world's planet and triggers a surface flash, expanding shockwave and particle burst before the character reveal.
- Added separate Techy, Candy and Cosmic planet palettes, atmosphere, surface detail, rings and companion moons. The scene keeps a reduced-motion path and WebGL fallback.
- Migrated saves to schema version 15 and added world-team, character-pool and wish-isolation regression coverage.

# Generator production upgrades
- Added a separate upgrade for every generator tier. Each purchase multiplies that tier's production by ×1.5, with escalating costs.
- Upgrade levels persist independently in each world and reset with that world's generator progress on Prestige.

# Techy Clicker changelog

## Event Archive
- Added a bottom-left archive shortcut to the Events screen.
- Seasonal events are recorded when the active event changes or is disabled, retaining their icon, name, dates and description.
- Added an Event Archive screen with an empty state before the first event ends.
- Archive history is stored locally and does not affect event rewards or save progression.


## Generator Encyclopedia
- Added a searchable catalog under More for all six generator tiers.
- Each entry shows live ownership, actual production contribution, next-unit cost, base output and cost growth.
- Production and purchase values reuse the existing economy calculations and update from the active save.
- Clarified that all six tiers are currently available in the Shop; unowned tiers are not falsely shown as locked.


## Ambient 3D overlay and curated meshes
- Preserved the middle plane's existing 45% opacity and enabled a 12px backdrop blur between the Three.js canvas and the 2D interface.
- Added a build-time downloader for six curated Poly Haven CC0 1.0 glTF models: a potted plant, retail display shelves, portable cassette player, pocket watch, postcard set and wooden lantern.
- Models are downloaded at 1K resolution, bundled with their glTF buffers and textures, and loaded locally. The running game does not hotlink third-party model servers.
- Added a per-model manifest and source/license credits. Procedural objects remain as graceful fallbacks when downloaded assets are unavailable.
- Added a dedicated animated Statistics environment with chart bars, trend line, data points and metric dial.
- Web validation and Web Play workflows now fetch the selected CC0 models before building.

## Purpose-built 3D page environments
- Replaced generic decorative shapes with distinct procedural environments for Home, Shop, Team, Worlds, Achievements, Statistics, Save Rank, Wishes, Events, Mailbox, More, Settings, Profile, Save Slots, Music, Minigames, Changelog, About, Licenses and Developer.
- Added recognizable page-specific objects and subtle idle animations such as rotating world gates, floating wish capsules, moving shop displays, character podiums, mailbox letters, chart elements, arcade cabinets and turning book pages.
- Preserved world-specific atmosphere and lighting while keeping each page's object materials and visual identity intact.
- Reuses shared low-poly geometry and materials, keeps only the active page environment visible, avoids runtime asset downloads and retains reduced-motion and background-tab pause behavior.
- Added coverage asserting every major page resolves to a unique environment.

## Adaptive 3D environments
- Upgraded the existing Three.js background to adapt its sky palette and distant environment landmarks to Techy, Candy and Cosmic worlds and the active game page.
- Added a Settings preview with world and scene selectors, a clean-view mode and Escape-to-close. Previewing never teleports or changes save data.
- Reused the existing low-power renderer, capped pixel ratio, limited geometry and retained reduced-motion, background-tab pause and WebGL fallback behavior.
- Added tests for world palette and page environment selection.

## Character collection browsing
- Added live character search plus ownership, rarity and role filters for the 100-character collection.
- Added a localized empty state and translated all filter labels across the 23 supported languages.
- Kept collection filters session-only; character ownership, Wish economy and save data are unchanged.

## Wish collection expansion
- Expanded the character database from 63 to 100 unique characters across 3★, 4★ and 5★ rarities.
- Added regression coverage for character ID uniqueness, valid rarity/perk types, starter selection membership and the starter pack's one-time claim behavior.
- Corrected the Wish Shop's displayed rarity odds to match the wish engine: 3★ 90%, 4★ 9%, 5★ 1%.
- Added economy and pity regression checks for Wish ×1 / ×10 costs, the ten-pull 4★ guarantee, pity limits and insufficient-Gem handling.

## Interface localization coverage
- Expanded the English source dictionary with additional static interface labels, accessibility text, game data, minigame descriptions, team roles, seasonal event copy, dynamic dialogs and update-status messages.
- Added every English dictionary key to all 23 locale packs so interface lookup has consistent key coverage and can no longer silently omit entries.
- Untranslated entries are retained as explicit English fallbacks and counted separately by localization coverage diagnostics. This is key coverage, not a claim that all 23 translations are finished.
- Tightened localization tests to require every dictionary key in every locale pack.

## Localization audit accuracy
- Localization coverage now distinguishes genuinely translated entries from strings that silently fall back to English.
- Coverage diagnostics report missing keys and English-identical fallback entries separately, preventing incomplete locale packs from appearing fully translated.

**History reviewed:** 545 commits on main. The changelog scope begins at the Capacitor + PixiJS foundation commit (483e088330) and excludes Rust-only implementation and build commits. Related implementation commits, tests and follow-up fixes are grouped by feature so the player-facing changes are readable.

## 0.3.0 · Team, seasons and expanded progression

### Localization and bootstrap consistency
- Extended all 23 JSON locale packs with translations for core gameplay labels and home/shop/team navigation, including Tech Points, tapping, quick access, network growth and team entry points.
- Expanded all 23 locale packs with translations for the complete first-launch profile and save-slot setup, including profile identity, save-slot creation/import and the final start step.
- Added an isolated production build for the download-only bootstrap and included it at `/bootstrap/` in the published Web Play site without overwriting the main game's build output.
- Added CI coverage for the bootstrap build and deployment packaging so its HTML, shared JSON locale packs and assets are checked with the main resource release.
- Added 20 translated bootstrap interface phrases to all 23 JSON locale packs, including first-download guidance, download status, progress labels and retry actions.
- Connected the download-only bootstrap to the same JSON localization runtime and device-language detection used by the main game; added regression checks for static bootstrap copy and locale-pack coverage.
- Completed Vietnamese locale metadata (`vi-VN`, `Vietnamese`, `Tiếng Việt`) and its localized test sentence so locale validation covers all 23 packs.
- Fixed Thai locale metadata and added its native display name and localized locale-test sentence, restoring the 23-locale metadata validation.
- Aligned the download-only bootstrap launcher with the main game's shared color, typography, brand-mark, panel, border and focus tokens while retaining its compact responsive download flow.
- Added regression coverage to keep bootstrap styling synchronized with the main HTML application's design tokens and mobile behavior.


### Localization
- Added consistent locale metadata to all 23 JSON packs: regional `locale_code`, English `locale_language`, native-language display name (`locale_native_name`) and a localized `test` string for the Dev menu.
- Expanded localization tests to validate every locale's metadata, non-empty test string, dictionary key parity, value types and advertised language inventory.
- Added locale metadata fields (`locale_code`, `locale_language`) and a locale test string; English identifies itself as `en-US` / `English` and exposes `This is the test locale.` in Dev Settings.
- Improved regional locale-tag resolution and fixed translation of text nodes that are reused by dynamic game screens.
- Added JSON locale packs for 23 languages: English, Filipino, Spanish, French, German, Brazilian Portuguese, Japanese, Korean, Simplified and Traditional Chinese, Indonesian, Thai, Vietnamese, Russian, Arabic, Hindi, Turkish, Italian, Dutch, Polish, Ukrainian, Bengali and Malay.
- Added a language selector to Settings with automatic device-language detection and a saved per-device preference.
- Added a reusable localization runtime that translates static and dynamically rendered interface text from JSON dictionaries, keeps English as a safe fallback and applies right-to-left layout for Arabic.
- Kept localization offline; no translation service or network request is required at runtime.

### Company and team progression
- Added a persistent employee system with six recruitable specialists, individual roles and perks.
- Added employee promotion and levels, expandable hiring capacity up to eight slots, and team bonuses that feed into production.
- Team members, levels and unlocked hiring slots persist through Prestige and save migrations.
- Added employee roster cards, candidate hiring controls, team capacity and team-power summaries.
- Added a live production breakdown that attributes Tech Point generation to generators and team automation.

### Seasonal events
- Added a dedicated Events page, seasonal event configuration and developer controls.
- Added six distinct seasonal themes with unique visual treatments, stage glows and ambient effects.
- Added seasonal passive-production bonuses and visible bonus details.
- Added beta-testing milestones with claim-once Gem rewards.
- Added reduced-motion support, mobile-GPU optimizations and background-tab pausing for seasonal effects.
- Improved event navigation, settings migration and event-state refresh behavior.

### Economy and interface
- Expanded progression with generator quick access on Home, compact generator cards and production summaries.
- Added animated value changes, purchase feedback, tap feedback and a persistent animated Gems wallet.
- Added a Gem Store with permanent upgrades and saved upgrade levels.
- Added a seven-day daily Gems reward schedule and reward presentation.
- Added compact number formatting for very large Tech Point balances, including suffixes through Vgn, plus accurate fractional production-rate display.
- Set Auto Tapper base production to **1 Tech Point per second** and corrected related economy tests.
- Added a true-black AMOLED appearance option and persisted its preference.
- Added dedicated Tech Point artwork, original SVG game artwork and generated PNG artwork for game resources.
- Refined More menu ordering, icons, mobile layouts and seasonal visual performance.

## 0.2.x · Launcher, saves, music and live updates

### First-launch experience and resource delivery
- Introduced a small bootstrap-only Android launcher, separate from the downloaded game engine.
- Added a guided first-launch flow for player profile, save-slot selection and final start confirmation.
- Added explicit resource-download confirmation, live progress, download speed and clearer connection, retry and failure states.
- Added resource verification and startup handoff so the game starts after the selected profile and save slot are ready.
- Kept startup responsive when optional services, profile restoration or update checks are slow or unavailable.
- Added timeout and retry handling for stalled OTA manifest and bundle downloads.
- Added automatic update checks on launch, app resume, focus and network reconnection.
- Added versioned Web Play caching and GitHub Pages publishing for browser builds.
- Added checksum-verified Android web-bundle updates, activation/reload handling and rollback-aware updater state.
- Kept native plugin, permission and Android code changes on the APK-build path while HTML, CSS and JavaScript game changes can ship as web resources.
- Added app/resource update controls and version reporting in About.

### Player identity and save management
- Added persistent player profiles with editable display names, bios, avatars and profile pictures.
- Added save-slot creation, selection, switching, deletion, backup and restore.
- Added isolated IndexedDB save slots with migration from legacy save data and active-slot restoration.
- Added atomic save backups and safer local save persistence.
- Added native Android confirmation dialogs for destructive reset actions.
- Added a downloaded-resource cleanup action that removes downloaded game bundles while preserving player saves and launcher data, resets the app to the bootstrap path and closes the Android app.
- Added Android Back navigation between in-game screens and an exit confirmation on Home.

### Background Music Studio
- Added a local music library with imported tracks, metadata display and named playlists.
- Added playlist selection, track seeking, playback controls, mixer sliders and volume settings.
- Added embedded audio-tag parsing, repeat-aware shuffle queues and reuse of library tracks across playlists.
- Added Android audio-share intents and import into private app storage.
- Added background playback, Android audio-focus handling, pause/resume recovery and interruption-race handling.
- Improved missing-control handling, corrupt-file behavior, metadata reads and audio event wiring.

### Developer and app tooling
- Added a developer menu with runtime diagnostics, logs, command controls and a raw JSON save editor.
- Added build metadata to Web Play resources and Android APKs, including app version, build number, channel, build ID, commit SHA and build timestamp.
- Added persistent debug APK signing so subsequent debug builds can install as updates.
- Split Android debug APK builds from one-time release builds and made the debug workflow manual-only.
- Added workflow caching, build validation, packaging checks and cleanup of older APKs created by the workflow while preserving externally uploaded release assets.
- Added About and source-license screens, including a direct link to the project source.
- Added mobile safe-area, touch interaction, responsive layout and reduced-motion improvements.

## Core game foundation

### Incremental gameplay
- Built the current mobile-first incremental game on Capacitor and PixiJS for Android and browser play.
- Added manual tapping, Tech Points, six generator tiers, idle production and offline progress.
- Added tap-strength upgrades, Prestige, Cores and permanent Core upgrades.
- Added achievements, lifetime statistics, production-rate tracking and local autosave.
- Added an animated PixiJS processor stage, generator artwork, tap feedback and responsive game navigation.
- Added optional Android haptics and configurable sound, visual effects and reduced-motion behavior.
- Added an offline-first local data model backed by IndexedDB.

### Build, delivery and quality
- Added Web Play build, test and GitHub Pages publishing workflows.
- Added Capacitor Android debug APK build automation and a separate release workflow.
- Added automated economy, launcher, save, team, event, music and native-updater regression tests.
- Added non-emulator checks for Android updater registration, APK metadata and bootstrap-only packaging.
- Added asset hosting and resource-pack documentation, plus the app's runtime and build-tool license references.

## Version and build identity

These identifiers describe different things and must never be substituted for one another:

| Identifier | Meaning | Rule |
| --- | --- | --- |
| **App version** | Public product release, such as 0.3.0 | Semantic Versioning. Patch for fixes, minor for backward-compatible features, major for breaking changes. Stored in web/package.json. |
| **Build number** | A single CI build sequence number | Use the GitHub Actions run_number. It increases independently of the app version and is never appended to the version string. |
| **Commit SHA** | Exact source revision used to build | Store the full 40-character github.sha. It is immutable and identifies the source, not the build. |
| **Build ID** | Human-readable unique build label | Combine channel, build number and short SHA, for example web-123-a1b2c3d or android-124-a1b2c3d. |
| **Resource version** | Version of the downloadable HTML/CSS/JS game bundle | A separate resource-only SemVer sequence (currently 1.0.BUILD_NUMBER), independent from app version. |

A release changes the app version only when the product release changes. Every CI run gets its own build number and commit SHA, even when the app version stays the same. A Web Play update does not imply that a new Android APK was built.

## Source history

- [Complete commit history on main](https://github.com/ne0gl1tch20/techy-clicker/commits/main)
- [Capacitor + PixiJS foundation commit](https://github.com/ne0gl1tch20/techy-clicker/commit/483e088330)


## Arcade 2.5D presentation pass
- Reworked the shared minigame session shell with clearer score/time/streak panels and game-specific arena identity across all ten Arcade titles.
- Added layered 2.5D playfield surfaces, tactile raised controls, distinct color treatments for circuit, factory, signal, data-sort and Core Keeper boards, and stronger success/failure feedback.
- Kept gameplay DOM-driven and the existing shared Three.js renderer intact; no additional WebGL contexts, renderers or heavy per-frame effects were introduced.
- Added responsive sizing and reduced-motion fallbacks for the new presentation layer.


## Arcade interaction feedback pass
- Added compact floating score/action callouts and arena-level success/failure pulses across the ten Arcade games.
- Added optional light device vibration on successful actions where the browser supports it, with reduced-motion and unsupported-device fallbacks.
- Improved visible keyboard focus and disabled-control states for touch and keyboard accessibility.


## Arcade stage difficulty progression
- Made the five original Arcade games scale with their unlocked stage: Gem Rush gains a controlled shard increase, Number Sprint introduces larger arithmetic earlier, Reaction Strike tightens its randomized signal window, Memory Grid starts later stages with longer patterns, and Crystal Breaker starts faster.
- Kept all difficulty values bounded for mobile play and added regression tests for stage progression and invalid stage inputs.
- Crystal Breaker now gives explicit feedback when a falling crystal is missed, not only when the player taps the wrong lane.


## Arcade reactive 3D environments
- Connected gameplay feedback to each minigame's existing Three.js scene: successful and failed actions now trigger a brief scene pulse and directional tilt.
- Kept the effect on the shared ambient renderer with no extra WebGL context, renderer or per-game animation loop; the scene returns to rest automatically.
- Added regression coverage for scene event hooks and the single-renderer architecture.


## Save Slot Comparison
- Added a side-by-side progress comparison to the save-slot selection screen.
- Compare Save Rank, Tech Points, Gems, total generators, Prestige, playtime and last-played time across every slot.
- Unsupported saves are clearly marked and are never loaded or modified by the comparison.
- Comparison data is read-only and does not alter save contents.


## Localization rule: static main-screen copy
- Added localized “Generator Encyclopedia” labels to all 23 supported language packs.
- Extended localization regression tests so every non-exempt static phrase on the main screen must exist in every locale pack.
- Added an explicit no-English-fallback assertion for the Generator Encyclopedia label in all non-English locales.


## Main-screen localization follow-up
- Added the missing generator-catalog description to the English source and translated it across all 23 supported locales.
- Kept the static main-screen localization regression test strict so future visible copy must be represented in every locale pack.


## Main-screen localization coverage
- Added the missing Production Database and Event Archive interface copy to the English source dictionary and all 22 other locale packs.
- Extended localization regression coverage to require actual translations for the generator catalog and event archive copy, not just the presence of dictionary keys.


## Save recovery, complete team presets and event archive history
- Kept backup restore and its automatic pre-restore safety snapshot in one IndexedDB read/write transaction. A failed or interrupted restore aborts both writes, leaving the current slot untouched.
- Added regression coverage that checks backup validation, checksum capture, transaction ordering, rollback and error propagation.
- Team presets now capture the active owned character alongside active and resting members. Applying a preset restores only characters still owned in the current world, skips unavailable entries safely and preserves legacy presets that predate character snapshots.
- The Event Archive now records the event badge, seasonal decoration and a reward snapshot with claimed, earned-but-unclaimed and missed outcomes. Archive history is bounded to the latest 60 completed events.
- Added translated archive labels, reward-status copy and active-character preset labels to all 23 locale packs, with regression checks for complete translated coverage.

- Fixed generator price overflow handling so extreme ownership levels no longer crash Home rendering or purchase previews; unavailable prices are safely disabled.


## Narrative seasonal events

- Added a reusable seasonal story experience to Events, with character dialogue, chapter quests, event-specific currency and claimable chapter rewards.
- Added two persistent story chapters for Winter/Christmas, Halloween, Summer, New Year, Spring and Autumn.
- Narrative progress and earned event currency are stored independently from the main game save and remain available when players revisit an event.
- Existing seasonal visuals, beta milestones and Event Archive remain in place.

- Added event-exclusive keepsake exchanges, permanent story badges and Mailbox notices when chapter rewards are claimed.


## Calendar celebrations and annual greetings

- Added unique two-chapter Valentine, Easter and Techy Clicker Anniversary stories with character dialogue, distinct objectives, keepsakes and permanent event progress.
- Seasonal story chapter rewards now grant active-world points as well as event currency.
- Added once-per-year New Year, Valentine's Day, Easter, Halloween, December 6 anniversary and Christmas greetings. Delivery flags use the shared JavaScript-managed settings record; the existing Christmas flag and legacy migration are preserved.
- Localized all annual greeting titles, messages and actions across the 23 supported locale packs.
- Added automated coverage for the new story objectives, calendar dates, greeting persistence and localization dictionary coverage.
