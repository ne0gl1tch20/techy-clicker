# Active Implementation Plan

**Repository:** ne0gl1tch20/techy-clicker  
**Working branch:** main  
**Status:** Sections 1-4 complete. Section 5 in progress.  
**Purpose:** Track the agreed architecture and resource-system improvements. This is the active checklist; it does not authorize unrelated feature work.

## Agreed implementation order

1. **Audit and clean up the existing architecture.** Establish accurate module boundaries, remove stale documentation and make the current codebase easier to change without rewriting working systems.
2. **Improve the existing resource updater.** Build on the current manifest, SHA-256, staging, activation and rollback flow.
3. **Add file-level resource updates.** Replace only changed assets where safe, reducing duplicate storage during updates.
4. **Improve download efficiency and cleanup.** Add manifest comparison, optional compression improvements and safe removal of obsolete resources.
5. **Introduce React UI incrementally.** Keep PixiJS, Three.js, Capacitor, game logic and saves independent from React.
6. **Improve update experience and live UI behavior.** Add background download/apply handling and focused UI refreshes where they provide a real benefit.

Do not start a later section until its prerequisites and exit gate are satisfied.

---

# Section 1. Audit and clean up the existing architecture

**Status:** Complete  
**Scope:** Inspection, accurate documentation and low-risk structural cleanup. No broad rewrite.

## 1.1 Verified repository baseline

- The active Android/Web client is under web/ and uses Capacitor 7, Vite 6, JavaScript ES modules and PixiJS 8.
- Three.js is also installed for 3D scenes.
- The interface is currently HTML/CSS with JavaScript DOM rendering and event handling. React and React DOM are not dependencies.
- src/main.js is the application composition root. It imports and connects many existing modules.
- Existing code is already separated into areas including core/, data/, ui/, navigation/, interactions/ and database/.
- Save persistence uses IndexedDB through the database modules. Save schema metadata currently reports version 6.
- The Android resource updater already supports a manifest, ZIP download, SHA-256 verification, staging, activation and startup rollback.
- Resource bundles are currently stored in versioned directories. The updater does not yet perform changed-file-only replacement.
- Automated tests use Node's built-in test runner. Browser tests use Playwright.

## 1.2 Findings to address

- [x] Confirm the actual runtime stack and current module layout.
- [x] Confirm React is not currently installed or bootstrapped.
- [x] Confirm the existing updater's install and rollback model before proposing a replacement.
- [x] Identify stale documentation that describes an older implementation.
- [x] Review the application composition root and identify responsibilities that can be moved without changing behavior.
- [x] Check imported symbols for obvious unused imports. Four unused imports were removed from main.js.
- [x] Review the small utility modules for repository references. `core/daily-rewards.js` and `core/date-utils.js` are retained; no deletion is planned as part of this audit.
- [x] Record the boundaries between UI, game logic, persistence, native services and resource management.
- [x] Existing automated test suites cover the updater registration and startup paths; focused file-index and file-update assertions are added in Sections 2-3.

## 1.3 Composition-root review

`web/src/main.js` is a composition root, not a single monolithic game implementation. It wires together the session initializer, game loop, renderers, navigation, gameplay/settings interactions, persistence, developer tools, native updater, Web Play synchronization and optional services. Domain logic is already largely delegated to `core/`, while page and HUD rendering is delegated to `ui/`.

The file is still a large integration point (about 30 KB) and owns shared runtime state plus many dependency-injection callbacks. This is a future maintainability concern, but splitting it now would create broad cross-module churn. Keep it stable during this audit and consider extracting only cohesive boot/wiring groups in a later, separately tested refactor.

A source-level import usage scan found four unused imports in `main.js`: `canGrantGems`, `grantGems`, `EMPLOYEES` and `WISH_RATES`. These were removed. The corresponding functionality remains imported by the modules that actually use it. No modules were deleted.

## 1.4 Module responsibility map

- `core/game-session.js`: first-launch setup, settings/save loading, normalization and offline progress.
- `core/game-loop.js`: production ticks, periodic persistence and app lifecycle timing.
- `core/economy.js`, `core/team.js`, `core/wishes.js`, `core/events.js`, `core/objectives.js`, `core/progression.js`: domain rules and progression systems.
- `core/database.js` and `database/save-slots.js`: save persistence, slots and backups.
- `core/resource-update-manager.js`, `core/resource-cleanup.js`, `core/web-play-sync.js`: resource updates, cleanup and Web Play synchronization.
- `core/optional-services.js`: isolated startup of non-critical services.
- `ui/`: screen renderers, HUD rendering, visual effects, audio and presentation.
- `navigation/controller.js`: screen routing and Android back-stack behavior.
- `interactions/`: delegated input and settings/shell event bindings.
- `native/android/BundleUpdaterPlugin.java`: native-side staged resource installation and rollback.

## 1.5 Documentation cleanup

The existing web/README.md contains outdated descriptions of the runtime, save schema, resource delivery and game structure. Replace those descriptions with the verified current architecture and keep the setup instructions aligned with the actual package scripts.

## 1.6 Architecture cleanup rules

- Keep the current game playable throughout this section.
- Do not change save formats or migrate save data as part of a cosmetic refactor.
- Do not replace the updater while auditing it.
- Do not move PixiJS or Three.js rendering into React.
- Do not introduce React dependencies in this section.
- Do not delete existing modules as part of this audit. If a future deletion is ever proposed, require explicit approval after checking static, dynamic and external references plus tests.
- Prefer small, independently testable changes.
- Run the relevant tests and production build after code changes. Report only checks that actually ran and passed.

## 1.7 Section 1 exit gate

Section 1 is complete only when:

1. The repository documentation describes the current implementation accurately.
2. The main application composition root and module responsibilities have been reviewed.
3. Any agreed low-risk cleanup is complete, with no known behavior regression.
4. Relevant automated tests and the production build pass.
5. Remaining architectural debt is written down as explicit follow-up work rather than silently folded into later sections.

Validation: Web engine tests, production build and bootstrap build passed. Web Play browser tests, resource publishing and GitHub Pages deployment passed in workflow run `50000946250`.

**Section 1 is not permission to rewrite the application.** If a proposed cleanup risks gameplay, saves, startup or updates, stop and document the issue before changing it.

### End of Section 1

Section 1 is **complete**. The validated Web Play deployment finished successfully in workflow run `50000946250`.

---

## Work log

- Initial repository inspection completed against main at commit 4b360390fad8c604bb6b6e642f7a7028073ac883.
- Confirmed existing modular structure and updater behavior.
- Identified web/README.md as stale and corrected it.
- The utility modules `core/daily-rewards.js` and `core/date-utils.js` were briefly removed, then restored on `main` at commits `f02a476` and `6f09278`. They remain in the repository. No module deletion is counted as completed work.
- Final-head Web engine validation passed for `6f09278c64accc39aa3b745b289f0a692a3af857` (tests, production build and bootstrap build). Web Play publish run `50000946250` completed successfully, including Playwright browser tests, resource publishing and GitHub Pages deployment.


---

# Section 2. Improve the existing resource updater

**Status:** Complete  
**Scope:** Harden the current native updater and keep the existing ZIP installation path as a compatibility fallback.

- [x] Keep the existing manifest, SHA-256 verification, staging, activation and rollback architecture.
- [x] Reject ZIP archives with duplicate file paths or excessive entry counts.
- [x] Verify a declared archive content length before accepting the downloaded ZIP.
- [x] Increase the manifest limit to accommodate a bounded per-file index.
- [x] Keep file downloads restricted to the approved HTTPS GitHub Pages origin.
- [x] Keep first-install and older-APK compatibility through the existing ZIP installer.
- [x] Updater tests, full game tests, browser integration tests and production builds passed.
- [x] Add a dedicated Android native compile-only workflow. It runs Gradle's Java compile task without assembling an APK or starting an emulator.

### End of Section 2

Section 2 is **complete**. The existing full-bundle installer remains available. File-level updates are an additional path, not a replacement for the compatibility installer.

---

# Section 3. Add file-level resource updates

**Status:** Complete  
**Scope:** Publish a complete per-file resource index and stage a new bundle by reusing unchanged installed files while downloading only changed or missing files.

- [x] Generate a deterministic file index containing each resource path, byte size and SHA-256 digest.
- [x] Include the approved GitHub Pages file base URL and file index in both release and Pages manifests.
- [x] Compare installed files against the manifest before downloading.
- [x] Reuse unchanged files through hard links where supported, with a copy fallback.
- [x] Download changed or missing files individually and verify each file's declared size and SHA-256 digest.
- [x] Keep the old active bundle untouched until the staged file set passes validation.
- [x] Account for shared hard-linked files when estimating removable storage.
- [x] Publish the shared Android release manifest only after the corresponding GitHub Pages deployment completes.
- [x] File-index tests, updater tests, full game tests, browser integration tests and production builds passed.
- [x] Android native source compiled in the dedicated non-emulator, compile-only workflow.

### End of Section 3

Section 3 is **complete**. The complete file index is published, changed files are downloaded and verified, unchanged files are reused where hard links are supported, activation remains staged/rollback-capable and CI passed.


- Section 2 and Section 3 implementation: commit `b4764a9f15a5ea9e60c5eddf4306d472c4f4d0f7`; file-index tests: `d016407d39721ffa66d77b07cdf3f9ece30816d6`; publishing regex correction: `7c28e3ca14bf6bd9207a2383d786cb121d78194a`.
- Web engine validation run `50002445304` passed: full Node test suite, production build and bootstrap build.
- Web Play publish run `50002445285` passed: game tests, Playwright browser tests, production build, file-indexed bundle generation, GitHub Pages deployment and shared Debug release resource publication.
- Android native compile-only run `50002850125` passed: bootstrap/native updater tests, Capacitor sync and `compileDebugJavaWithJavac`. No APK was assembled and no emulator was started.
- The APK workflow remains manual-only. Older installed APKs without the new native `installFiles` method continue using the full ZIP updater; file-level downloads become available after installing an APK containing this native plugin.
- No existing project modules were deleted. Section 4 has not been started.

---

# Section 4. Improve download efficiency and cleanup

**Status:** Complete  
**Scope:** Reuse the file-level update path from Section 3 and make obsolete-resource cleanup safe, accurate and non-disruptive.

- [x] Keep manifest comparison and changed-file-only downloads from Section 3 as the download-efficiency baseline. No duplicate manifest or archive layer was added.
- [x] Prevent old-resource cleanup from running while a full-bundle or file-level installation is active by acquiring the same native single-flight installation lock.
- [x] Expose a native `cleanupBusy` state and disable the cleanup control while an update is in progress.
- [x] Preserve the active bundle, explicit rollback version, newest older safety copy and staged version.
- [x] Recalculate reclaimable storage across the complete removable set. Shared hard-linked files count as reclaimable only when every link belongs to a removable entry.
- [x] Fail closed when inode metadata cannot be inspected instead of overstating the storage that cleanup will free.
- [x] Remove abandoned staging folders and partial ZIP downloads only after cleanup acquires the installation lock.
- [x] Keep cleanup isolated from IndexedDB saves, player profiles, settings and imported music.
- [x] Avoid adding a second compressed archive layer. It would undo independent file delivery and per-file verification; revisit transport compression only if measurements show a remaining bottleneck.
- [x] Run the complete automated tests, production and bootstrap builds, browser integration tests, Web Play publishing and Android Java compile-only validation.

### End of Section 4

Section 4 is **complete**. Resource cleanup cannot race an active update, reclaimable-byte estimates account for shared hard links, and protected bundles remain untouched. No save data or existing source modules were deleted. Section 5 is tracked separately below and is not part of Section 4.

- Section 4 implementation: `726f05b7ca29c05764de8b0139bb928c787bd623`; regression-test correction: `8e4d50ce900d92118eb16589425991ab469a84b2`.
- Engine validation run `50006288117` passed: 915 tests, production build and bootstrap build.
- Web Play publish run `50006288069` passed: game tests, Playwright browser tests, production build, GitHub Pages deployment and shared Debug release resource publishing.
- Android compile-only run `50006438602` passed: bootstrap/native updater tests, Capacitor sync and `compileDebugJavaWithJavac`. No APK was assembled and no emulator was started.
- Compile-only workflow label update: `cd53d537ce6dae473901ce30c56d9ef5419e09d9`.


---

# Section 5. Introduce React UI incrementally

**Status:** In progress  
**Scope:** Migrate isolated presentation surfaces to React while preserving the existing game runtime and all player data. This is not a rewrite of the application shell.

## 5.1 React foundation and first UI island

- [x] Add React and React DOM as application dependencies. The bootstrap remains independent and does not load React.
- [x] Add the first React-owned UI island: the Changelog article contents.
- [x] Add the second React-owned UI island: the static Source Licenses entries, preserving every existing library description and license URL.
- [x] Add a third React-owned island for the Statistics dashboard. Existing controller code still calculates every value and formats/localizes it; React only renders the supplied view model.
- [x] Keep the existing Markdown parser and its HTML escaping behavior. React receives only the parser output; no gameplay data or save state is moved into React.
- [x] Mount React only inside the existing `#changelog-content` element. The surrounding navigation shell and page visibility remain unchanged.
- [x] Add regression tests that enforce the React boundary and protect the existing game runtime imports and startup hooks.
- [x] Run the complete Node test suite (920 passed), production build and bootstrap build. Web engine validation run `50013176097` passed.
- [x] Run the complete Node test suite (921 passed, 0 failed), production build and bootstrap build. Web engine validation run `50014335879` passed.
- [x] Playwright browser integration tests passed in Web Play run `50014335904`.
- [x] Production web build, checksum bundle publishing, Web Play upload and GitHub Pages artifact preparation passed in run `50014335904`.

## 5.2 Migration rules

- Keep PixiJS and Three.js rendering outside React.
- Keep economy, progression, teams, wishes, events, achievements, save persistence, IndexedDB, resource updates and native Capacitor services in their existing modules.
- Do not move game state into React or introduce a second source of truth. Future React islands receive explicit props and callbacks from existing controllers.
- React may own only the DOM subtree mounted by its own root. Existing imperative renderers and delegated event handlers must not mutate that subtree.
- Migrate one self-contained screen or component at a time. Preserve existing DOM IDs, accessibility behavior, localization and CSS contracts unless a separately tested change is required.
- Do not delete or replace existing modules as part of the migration.
- Do not change save schemas, game rules, startup order or update behavior for UI framework adoption.
- Do not migrate the home screen, gameplay HUD, PixiJS stage or high-frequency live counters until a measured design proves React will not add unnecessary render work.
- Keep the Android APK workflow manual-only. Web validation may run automatically; no APK build or emulator test is part of this section.

## 5.3 Section 5 exit gate

Section 5 is complete only when the agreed UI surfaces have been migrated incrementally, no duplicate React/imperative ownership remains, all existing gameplay and persistence systems remain independent, and the full automated test/build/browser validation passes. A dependency install or a single React island alone does not complete this section.

### End of Section 5

Section 5 remains **in progress**. Steps 1-15 now have React-owned presentation surfaces. Controllers continue to own progression, event acknowledgement, reward delivery, profile persistence, save/backup operations and audio playback. PixiJS/Three.js rendering, gameplay, native services, the bootstrap and navigation shell remain outside React.

## 5.4 Full-repository migration inventory and remaining sequence

A repository-wide pass of `web/index.html`, `web/src/main.js`, navigation, interaction modules, page renderers, specialized UI controllers, styles and tests found 23 top-level screens. The current three React islands cover Changelog content, Source Licenses content and the Statistics dashboard. The remaining migration is deliberately screen-by-screen, not a rewrite of the application shell.

**Fixed plan: 22 steps total. Steps 1-15 are complete; 7 remain.**

- [x] **1. Changelog content** — React renders the parsed changelog inside its existing mount point.
- [x] **2. Source Licenses content** — React renders the five existing license entries and links.
- [x] **3. Statistics dashboard** — React renders the controller-provided statistics view model.
- [x] **4. More menu** — React owns the navigation-card content; routing, profile editor, events and settings actions remain controller callbacks.
- [x] **5. Achievements** — React renders category/progress/claim elements from a controller-built view model; achievement status and reward delivery remain in the existing renderer and gameplay controller.
- [x] **6. Objectives** — React renders daily/weekly task and season-roadmap elements from the objective summary; objective calculations, claims and persistence remain in core/controller callbacks.
- [x] **7. Generator Encyclopedia** — React renders searchable generator cards from a controller-built view model; search events and world/economy calculations remain controller-owned.
- [x] **8. Save Rank** — migrate rank progress, milestone roadmap and detail presentation; reveal queue and progression remain external.
- [x] **9. Worlds** — migrate world cards and selection UI; keep world rules, map controller, travel cinematic and world switching external.
- [x] **10. Events** — migrate seasonal and beta event presentation; event configuration, read acknowledgement and reward claims remain callbacks.
- [x] **11. Event Archive** — migrate the read-only archive list using a supplied view model.
- [x] **12. Notifications / Mailbox** — migrate filters, message cards and claim/read controls; notification state and reward delivery remain external.
- [x] **13. Profile** — migrate profile form and preview; image processing and profile persistence stay in the profile controller.
- [x] **14. Save Slots** — migrate slot and backup cards; IndexedDB, import/export, restore and reset operations stay in database/controller modules.
- [x] **15. Music Studio** — migrate library and player controls; audio playback, decoding and imported-file handling remain in the audio subsystem.
- [x] **16. About and updater panel** — migrate version/status/progress presentation; APK and resource update operations remain in native/resource controllers.
- [x] **17. Settings** — migrate settings groups incrementally; preference persistence, notification permissions, ambient preview and destructive resource actions remain external.
- [x] **18. Developer menu** — migrate diagnostics and command presentation; developer commands, file explorer, save editor and test labs remain specialized controllers.
- [x] **19. Team** — migrate roster, candidates, presets and layout presentation; hiring, upgrades, rest and team calculations remain in core.
- [x] **20. Wishes** — migrate wish balances, filters, collection and result cards; wish rolls stay in core and the Three.js reveal stays in its cinematic module.
- [x] **21. Shop** — migrate generator, gem-shop and upgrade cards; purchase validation, costs, economy and live game state stay in core/controller callbacks.
- [x] **22. Home screen UI** — migrate only suitable low-frequency page presentation. Keep the PixiJS stage, tap handling, game loop and high-frequency counters outside React unless profiling proves a safe approach.

### Explicit non-migration boundaries

- The launcher/bootstrap flow remains independent of React.
- The bottom navigation, screen routing, Android back stack and modal/native lifecycle remain controller-owned.
- PixiJS stage rendering, Three.js ambient scenes and wish cinematics, minigame runtime, audio playback, game loop, economy, progression, save/database systems, resource updater and Capacitor services are not React responsibilities.
- A React island may host a dedicated imperative mount point, but React and the imperative controller must never mutate the same DOM subtree.
- Existing CSS contracts, IDs used by external controllers, accessibility labels, localization and reduced-motion behavior must be retained.
- Each step requires a view-model/callback boundary, focused regression tests, full Node tests, production and bootstrap builds, then Playwright browser validation. Keep APK builds manual-only and do not use emulators.

### Final Section 5 exit gate

After Step 22, audit every screen and mount point again. Confirm no migrated subtree is still mutated by an imperative renderer, no duplicate state source exists, every intentionally external engine has a stable mount boundary, all screen navigation and Android back behavior work, and all automated/browser/build checks pass. Only then mark Section 5 complete.

**Current position:** Steps 1-22 are implemented. Latest verification on `6eae4ace6dc079dd5a61f1d439209f488e612c32` passed 941 Node tests, the browser runtime-guard test (1/1), production Vite build, GitHub Pages publish and shared resource-bundle publish. The final Section 5 exit gate remains open for an actual native-app interaction smoke test; no emulator or APK build was used.


### Steps 4-7 implementation log

- React owns the More menu action subtree. Existing IDs, labels, destinations and layout controls are preserved. Navigation, profile editing, events and settings use explicit callbacks.
- Achievements, Objectives and Generator Encyclopedia mount as independent React roots. Existing controllers supply plain display models; React components declaratively render the visible screen subtrees. The old string renderers remain available only as compatibility/test paths and no longer write to these visible React roots.
- Objective and achievement claim handlers, generator search, economy calculations and persistence remain outside React. No save schema, game rules, PixiJS/Three.js stage, game loop or bootstrap code was changed.
- Added React boundary regression tests for all four migrated surfaces. CI validation for this commit is required before marking these steps fully validated.


### Steps 8-15 implementation log

- **8. Save Rank:** React now owns the rank progress overview, milestone roadmap and milestone detail panel. The existing controller still owns progression thresholds, world milestone calculations, reduced-motion behavior and the reveal queue. Live progress props are memo-keyed so the roadmap and overview do not rerender on every unchanged HUD tick.
- **9. Worlds:** React owns the map's world-node cards and selected/unlocked state. The map camera, pointer/pinch interactions, world requirements, travel cinematic and actual world switching remain in the world controller.
- **10-11. Events and Event Archive:** React owns seasonal/beta event presentation and the read-only archive. The event controller supplies view models, acknowledges visible content and persists read state; reward claiming remains in gameplay/core handlers.
- **12. Mailbox:** React owns filters and message cards. Notification state, read/dismiss actions, reward claims and notification delivery remain outside React.
- **13. Profile:** React owns the profile form, avatar/banner selection and preview. Image compression, account-ID copying and profile persistence remain in the profile interaction module.
- **14. Save Slots:** React owns slot cards, backup rows, previews and action controls. Slot switching, import/export, backup restore/create/delete and reset remain in the existing database manager.
- **15. Music Studio:** React owns the track list and player controls. Audio focus, playback, imported-file decoding, playlist persistence and native shared-audio handling remain in the audio manager.
- Added regression coverage for all eight steps and updated existing UI tests to assert the new React-owned subtrees rather than the retired string-renderer markup.
- Latest Web engine validation run `50040278196` passed on commit `6eae4ace6dc079dd5a61f1d439209f488e612c32`: 941 Node tests, browser runtime-guard test (1/1), production build and download-only bootstrap build. Web Play publish run `50040278091` also passed, including GitHub Pages and shared resource-bundle publishing. Existing APK release assets were left untouched. No APK was built and no emulator was used.


### Steps 19-22 implementation log

- Team roster, Chill slots, candidates and saved presets now render through React-owned fragments. Team calculations, hiring, promotions, resting, preset persistence and delegated actions remain in their existing modules.
- Wishes result cards and character collection cards now render through React-owned fragments. Wish rolls, pity counters, filter state, active-character selection and upgrades remain controller/core-owned. The Three.js reveal remains untouched.
- Shop generator, Gem Shop and Core upgrade cards now render through React-owned fragments. Home generator cards use the same boundary; the PixiJS stage, tap loop and live HUD remain imperative.
- Added regression assertions and changelog entries. Steps 19-22 are implemented and passed automated validation on the latest commit; the native-app smoke-test portion of the Section 5 exit gate remains open.


### Steps 16-18 implementation log

- About version metadata and updater/preference/source groups now mount as React-owned presentation islands. APK and resource update operations, progress state and preference storage remain with the existing controllers.
- Settings groups mount independently through the React fragment adapter before the settings controller organizes categories and binds existing controls. The category menu is separately React-owned. Persistence and native permissions remain external.
- Developer menu groups mount independently through React; the diagnostics log list remains its own React view. Commands, file explorer, save editor and test labs remain external.
- Existing DOM IDs, data-action attributes and CSS structure are preserved. The resource updater confirmation/progress dialog and Debug APK status/download progress are now model-driven React views. Native updater operations remain in their controller; the Section 5 exit gate remains open only for native-app interaction verification.


### About updater progress refinement

- Replaced the static resource-update dialog markup with a React-owned dialog view. The resource updater now publishes phase, progress, status, visibility and confirmation callbacks as a view model.
- Download/decline actions remain controller callbacks; manifest lookup, checksum validation, installation, activation, rollback and reload remain in the native updater manager.
- Live debug log entries are supplied as React props. The bootstrap remains independent of React.

- About Debug APK status and download progress now use a controller-supplied React view model; Android package installation remains external.
