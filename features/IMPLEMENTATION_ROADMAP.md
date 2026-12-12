# Proposal Implementation Roadmap

**Source proposal:** [More Menu & Long-Term Progression Proposal](./MORE_MENU_AND_PROGRESSION_PROPOSAL.md)  
**Tracking issue:** [#6](https://github.com/ne0gl1tch20/techy-clicker/issues/6)  
**Implementation branch:** `feature/proposal-implementation`  
**Base commit:** `7622e68b07baad5e9c86091a6e39114954329eeb`

## Current implementation status

- **Batch 0:** Save schema v6 migration and notification inbox foundation implemented.
- **Batch 0.5:** Capacitor Local Notifications integration and Android permission flow implemented; physical device/emulator validation remains outstanding.
- **Batch 1:** More navigation, Achievements-card and Events-card attention indicators implemented with persisted state.
- **Batch 2:** Achievement claims implemented with categories, measurable progress, explicit dual-reward claims and duplicate-claim protection.
- **Batch 3:** Central Save Rank EXP service, rank thresholds, overflow, action-based EXP awards with daily caps, Prestige EXP and confirmation, addsr, and SR10/SR20 world unlock presentation implemented.
- **Batch 4:** Grouped Statistics dashboard and Wish Shop/character collection implementation are present. Translation coverage remains a release gate: the last observed run measured 80.5–83.6% against the required 90%; the latest workflow for the current branch commit is being checked.
- **Batch 5 (in progress):** Added a deterministic, isolated animation preview catalogue with 20 entries across nine categories and the `testanimation` developer command. Added category filtering, replay, reduced-motion preview and catalogue/isolation tests. Added a real queued Save Rank level-up reveal with SR10/SR20 unlock messaging, persisted pending reveals per save, sequential Continue handling and reduced-motion support. Remaining: add focused automated tests for the live reveal queue, validate interruptions on-device and complete the wider animation suite.

Last fully validated web engine and Web Play commit before Batch 4: `4f82ea755574ca483fda950d403a061a32ad088b` (tests, production build and download-only bootstrap all passed). Batch 4 build validation remains pending until locale coverage is restored to 90%. Native Android notification delivery still needs device/emulator validation.

This roadmap turns the approved proposal into reviewable implementation batches. The source proposal remains authoritative for feature behavior and acceptance criteria.

## Repository baseline inspected

- Runtime: Vite, JavaScript ES modules, PixiJS 8 and Capacitor 7.
- Persistence: IndexedDB in `web/src/core/database.js`, with save slots stored separately and normalized from `DEFAULT_SAVE`.
- Save schema: `DEFAULT_SAVE` currently has schema version 6; IndexedDB database version is 5.
- Achievements: `web/src/data/game-data.js` currently defines ten achievements. Achievements now track locked, in-progress, claimable and claimed states with per-achievement Gems + Save Rank EXP rewards. Legacy completed IDs migrate as already claimed to prevent duplicate rewards.
- Events: `web/src/core/events.js` already contains seasonal events and beta milestones. Its event metadata currently lives in localStorage under a global key, separate from per-slot IndexedDB saves.
- Navigation: the bottom navigation currently has Home, Shop, Team and More. Events is currently a destination inside More, not a bottom-navigation tab. The unread-event indicator therefore belongs on the Events destination card in More unless the navigation design is explicitly expanded later.
- Arcade: `web/src/core/minigames.js` currently contains five minigames.
- Localization: 23 JSON locale packs with parity tests.
- Existing tests use Node's built-in test runner via `npm test`.

## Implementation order and gates

### Batch 0: Architecture and migration foundation
- Map save mutation paths, event metadata, navigation rendering and current test coverage.
- Define a versioned, idempotent save migration for achievement claim states and Save Rank EXP.
- Keep existing completed achievement IDs recognized. Do not silently grant new rewards during migration or let legacy rewards be claimed twice.
- Decide which notification state is per-save and which is app-wide before implementing badges.
- Establish the in-game notification center foundation, including deduplication, delivery caps, quiet hours, snooze/dismiss controls and event content read versions.
- Keep reminders and engagement nudges optional, truthful and non-coercive.
- Add native Android notification delivery as a separate opt-in layer using Capacitor Local Notifications. Handle Android 13+ runtime permission only after explicit player intent, pre-permission explanation, denial/revocation, channel preferences, cold-start notification taps, cancellation, deduplication and inbox fallback.
- Keep in-game inbox preferences separate from OS notification permission and verify notification behavior on Android devices/emulators.
- Add focused unit tests for migration and state normalization.

**Exit gate:** old saves and imported saves normalize without losing progress; migrations are repeatable and tested.

### Batch 0.5: Native Android notification delivery
- Add the Capacitor Local Notifications plugin compatible with Capacitor 7 and update the package lockfile.
- Add a distinct Android-notifications setting; do not conflate it with the in-game inbox toggle.
- Request Android 13+ notification permission only after explicit opt-in and a short explanation. Handle denied, permanently denied and revoked states without nagging.
- Add Android notification channels, persistent schedule reconciliation, cancellation of stale notices, per-save isolation and cold-start/deep-link handling.
- Keep the in-game inbox fully functional without OS permission or native delivery.
- Test API 32 and below, API 33+, permission changes, quiet hours, daily caps, deduplication, timezone changes, save switching and notification taps.

**Exit gate:** system delivery is opt-in, permission-safe and state-consistent; inbox behavior remains independent.

### Batch 1: Attention indicators
- Add a red circular (!) indicator to the More bottom-navigation item while any achievement reward is claimable.
- Add a red circular (!) indicator to the Events destination card in More while newly published event content remains unread.
- Persist event read state by event/content identifier. Opening the Events list alone must not clear unread details; reading/acknowledging the actual event content does.
- Keep indicators correct after navigation, reload, app restart and save-slot switching.
- Add accessible labels and locale keys in all 23 packs.

**Exit gate:** indicator state is derived from persisted state and automated tests cover claimable/unread transitions.

### Batch 2: Achievement claims and reward services
- Introduce centralized, atomic reward transactions for Gems and Save Rank EXP.
- Convert achievement completion into a claimable state; require explicit Claim.
- Show exact rewards and prevent duplicate claims after rapid taps, reloads or interrupted saves.
- Add categories, progress and claim feedback.

**Exit gate:** each claim grants both rewards once or grants neither.

### Batch 3: Save Rank EXP and Prestige
- Add centralized EXP awards for validated gameplay actions and Prestige.
- Rank up only when EXP thresholds are reached; preserve overflow.
- Add isolated developer command `addsr <amount>`.
- Unlock Worlds/Candy World at SR10 and Cosmic World at SR20.

**Exit gate:** thresholds, reset boundaries, repeated-action safeguards and old-save migration pass tests.

### Batch 4: More progression systems
- Add Wishes and character collection with transparent odds and duplicate conversion.
- Integrate character abilities with the existing employee/team model.
- Redesign Stats with reliable current/lifetime/best metrics.

**Exit gate:** economy transactions, collection persistence and team bonus stacking are tested.

### Batch 5: Animation and developer tools
- Add save-slot level-up reward presentation.
- Build the full-game `testanimation` catalogue and isolated minigame test controls.

**Exit gate:** interruptions, reduced motion, repeated triggers and test-save isolation pass.

### Batch 6: Arcade expansion
- Improve all five existing minigames.
- Add Circuit Connect, Factory Flow, Signal Sequence, Data Sort and Core Keeper.

**Exit gate:** ten games have tutorials, fair difficulty, reliable input/results, localization and anti-farming checks.

### Batch 7: Integrity and updater security
- Centralize validation for economy, claims, wishes, prestige and minigame rewards.
- Verify every downloaded resource file in both bootstrap and main HTML update paths.
- Keep offline play and last-known-good resources available.

**Exit gate:** malformed, modified, duplicate and interrupted transactions/updates are rejected safely.

### Batch 8: Release validation
- Run all unit and integration tests.
- Validate all 23 locales and mobile layouts.
- Enforce combined uncompressed production JavaScript below 500 KB.
- Build Web Play and Android debug artifacts and inspect workflow results.

**Exit gate:** release workflows complete successfully and the tested commit matches the proposed release.

## Working rules

- Implement one batch at a time in small commits on the implementation branch.
- Do not change `main` directly during feature development.
- Do not replace existing systems without preserving their save data and behavior.
- Do not claim a test, build, workflow or security property passed unless its result was observed.
- Client-side anti-cheat is a deterrent and consistency layer, not tamper-proof security.
- Keep all core gameplay offline-first.
