## Pending · New Year fireworks celebration state
- On January 1 through January 5, open directly into the Happy New Year fireworks state instead of showing a countdown with hundreds of hours remaining.
- Hide the countdown clock after midnight and keep the fireworks celebration active until the local New Year event ends at January 6, 12:00 AM.
- Preserve the December 31 countdown to local midnight and add regression coverage for the seasonal transition and expiry.

## Pending · Mobile and desktop UI polish
- Refine the live game shell with a layered glass HUD, clearer resource wallet, calmer stage framing, and more deliberate navigation surfaces.
- Improve Home quick-access generator cards with stronger hierarchy, larger purchase targets, and consistent spacing across phone, tablet, and desktop layouts.
- Tune narrow phones, short screens, and landscape phones independently while preserving the existing gameplay layout, Pixi stage, save flow, and reduced-motion preference.

## Pending · New Year celebration and Chrome fullscreen fix
- Keep the Events countdown shortcut available throughout the full December 26 to January 5 New Year celebration window.
- Force the celebration scene above all browser game layers with a true viewport-sized fixed overlay, preventing game UI from showing through at the edges in Chrome.
- Add regression coverage for the complete seasonal window and fullscreen stacking.

# Techy Clicker Changelog

## Pending · New Year celebration layout
- Expand the countdown and Happy New Year screen to the full dynamic viewport, accounting for device safe areas and allowing content to scroll instead of clipping on short screens.
- Increase the headline and countdown sizing on phones and larger displays, while adding a compact landscape layout for short-height screens.
- Add regression coverage for viewport sizing, safe-area padding, responsive typography and compact layouts.

## Pending · New Year countdown cleanup
- Remove an undeclared `testMode` assignment from countdown cleanup so closing the celebration cannot throw a `ReferenceError`.
- Add a regression assertion that the countdown module never assigns to an undeclared test-mode variable.

## Pending · SR120 Gem overflow rewards
- Increase max Save Rank overflow conversion to 1 Gem per 10 EXP, carrying any EXP remainder below 10 toward the next Gem.
- Apply the same conversion during live EXP awards and save normalization so SR120 rewards remain consistent and cannot be duplicated on reload.
- Add regression coverage for partial remainders, follow-up overflow awards, and one-time save migration.

## Pending · Live production previews
- Recalculate each generator card's before/after `/s` production preview during live refreshes, so generator purchases and upgrades update the projected values immediately in both Shop and Home quick access.
- Refresh the preview gain and percentage from the latest save state without rebuilding mounted cards or React quick-access UI.
- Add regression coverage for the live production-preview refresh path.

## Pending · Pet portrait SVG rendering
- Give every generated pet portrait instance its own SVG gradient IDs, preventing duplicate IDs when the same pet appears in Pets, Wish > Cards, and Wish reveal/summary views at once.
- Keep each ear, face and body paint reference scoped to its own SVG definitions so the full portrait renders consistently in every card renderer.
- Add regression coverage for repeated portraits, unique paint IDs and self-contained SVG gradient references.

Hey! Here's what's new in each build. I keep the notes focused on the stuff you'll actually notice while playing. Want the deeper technical details? You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).\n\n## Pending · New Year Countdown
- Added a temporary 🎆 Watch Countdown shortcut to Events on December 31, opening an immersive Three.js countdown to local midnight.
- Midnight triggers the same animated fireworks celebration and synthesized Web Audio effects used by the 10-second Dev Menu preview: `testui newyear_countdown`.
- Reused the existing localized New Year greeting, added reduced-motion handling, and kept the countdown isolated from player progression and save data.\n- Expanded Nimmy's gameplay chatter into separate 5-line pools for generator purchases, upgrades, tap upgrades, objectives, achievements, Wishes, world changes, Prestige and offline returns; increased tap reactions to 10. Each pool cycles without repeating until exhausted. Direct generator-upgrade and tap-upgrade purchases now emit the events Nimmy listens for, and all dialogue uses existing localized source strings.\n
- Corrected Teams capacity: every save starts with 4 purchased hiring slots.
- SR5 unlocks expansion up to 8 slots, and SR10 raises the limit to 12. Neither rank grants free slots.
- Added a separate one-slot-at-a-time expansion button paid with Gems. Hiring candidates still costs Gems, returning Chill teammates stays free, and employee promotions still use Tech Points.
- Migrated the previous automatic 8/12-slot grants back to the 4-slot base while preserving existing employees, levels and team presets.
- Grandfathered already-filled legacy rosters above the new rank cap, so existing teammates stay active without granting any additional expansion slots.
- Fixed purchased Team slots persisting correctly after expansion; the expansion flow no longer mutates an outdated in-memory team snapshot.
- Increased the slot-expansion test balance so all four rank-5 purchases are affordable; the test now reaches the capacity limit instead of failing early from insufficient Gems.
- Added Nimmy's five-tap help mode: she pauses, her speech bubble says hello, and a localized React help panel temporarily takes over the Home quick-access dock. The scrollable, context-aware topic buttons navigate to game systems; closing help restores the original action bar and all three generator shortcuts. Her speech bubble tracks her movement and flips to the roomier side to stay inside screen bounds. - Corrected the Nimmy localization regression check: new dialogue must have translated values, while shared navigation terms are checked for locale registration without rejecting valid identical words such as French “Production”.
- Separated Nimmy's idle, tap and event chatter into independent no-repeat pools, so tapping can never trigger purchase/upgrade lines and purchases cannot borrow help or idle dialogue.
- Fixed the five-tap help bubble guard so Nimmy's welcome line is actually allowed to appear while help mode is open.
- Expanded Nimmy's chatter with a no-repeat dialogue shuffle and added 12 scrollable FAQs covering generators, costs, Wishes, duplicates, teams, tapping, objectives, Prestige, Save Rank and offline progress. Her help panel now opens with her own little voice instead of a generic “Need a hand?” prompt.
## Pending · React localization foundation
- Aligned the generator-upgrade regression test with the existing shared live-refresh path for both generator upgrades and generator purchases; no gameplay behavior changed.
- Made generator BUY respond immediately on press and stay smooth while held: repeat timing matches the primary boost/tap control, while purchases refresh the live HUD and shop cards instead of triggering a full screen render each time.
- Gave the Currency Store a premium celestial-vault makeover: richer layered lighting, a framed crystal balance hero, distinct Starter/Value/Mega tier colors, glossy offer cards and sharper purchase-button feedback. Kept the simulated-only purchase guard, existing prices and mobile/reduced-motion behavior intact.
- Added a dedicated three-person group icon for Teams in the bottom navigation, fixing the missing icon glyph instead of showing the generic CPU fallback.
- Fixed the missing localized Player History heading in the Statistics Memory Museum across all 23 supported languages.
- Added a React-owned Statistics Memory Museum that presents real player metrics as a compact overview and earned achievements as collectible memory exhibits. The museum is display-only and derives its memories from the existing achievement conditions, so it does not invent dates or alter save data.
- Added a dedicated UI Test Lab to the Dev Menu with interactive button, card, input, tab and state previews, theme and device-width controls, and a safe demo-only test runner.
- Kept every preview isolated from the live save, currencies, purchases and progression; resetting the lab only resets its own preview state.
- Added all 30 missing resource-storage interface translations across the 22 non-English locale packs, including cleanup states, confirmations, protected-version labels and error messages.
- Updated two stale regression assertions to match the localized DELETE ALL label and the playlist confirmation currently used by Music Studio.
- Fixed locale-audit edge cases in German and French version labels and completed the Filipino Base64 save label.
- Localized all 22 Nimmy Home-pet chat lines across all 23 locales, including idle chatter, tap reactions, purchase/upgrade feedback, objectives, achievements, Wishes, world changes, Prestige and offline returns; added an all-locale regression check.
- Localized save-slot reset/delete/import prompts, Base64 import dialogs, playlist management confirmations, audio import errors and repeat-mode labels across all 23 locales; dynamic errors now retain their interpolation values.
- Added regression coverage for save-slot and Music Studio dialog copy so those actions cannot silently fall back to English.
- Added an automated source-key audit for all 529 static HTML text nodes and 67 accessibility attributes so new visible copy cannot silently ship without an English dictionary entry.
- Added translations for 31 previously missing accessibility labels covering account copy, event calendars, resource balances, generator controls, team layouts, search, mailbox filters, Nimmy and Save Rank unlock descriptions across all 23 locales.
- Added regression coverage to ensure those accessible control labels never fall back to English in any supported locale.
- Added translations for the remaining Nimmy first-run/replay/tutorial-screen labels and the Valentine calendar event label across all 23 locales, with dedicated regression coverage.
- Fixed the DOM localization runtime so explicit `data-i18n` elements actually translate from their declared English source key instead of being skipped by the text-node observer.
- Added regression coverage for explicit `data-i18n` element translation, preventing static Settings labels from silently remaining English.
- Filled the missing Settings tutorial and downloaded-resource copy across all 22 non-English locales, including the initial Nimmy setup guidance and resource-storage status labels.
- Translated the Settings sound-test heading in all 22 non-English locales instead of leaving the English label visible.
- Localized the ambient 3D background preview dialog, including world/scene selectors, scene names, clean-view controls and its explanatory copy across all 23 locales.
- Added regression coverage for the complete Settings tutorial/resource copy and every ambient preview control, plus all-locale sound-test heading checks.
- Registered and translated eight save-slot validation and compatibility errors across all 22 non-English dictionaries, including safe-duplicate and unsupported-version messages.
- Extended localization regression coverage to require translated save-slot validation and compatibility copy in every supported locale.
- Added the nine missing Profile Editor account and image-feedback messages to all 22 non-English dictionaries, including matching `{error}` interpolation.
- Added a strict localization regression test that requires every locale to have the exact English key set and identical interpolation variable names.
- Added a dedicated all-locale regression check for Profile Editor account-copy, image validation, decoding, compression and save feedback.
- Migrated Save Rank milestone details, Save Rank progress and About Versions React views to `useTranslation`, including translated reward/status labels and current-rank/EXP labels across all 23 locales.
- Connected the Save Rank roadmap and World Map node React views to `useTranslation`, including dynamic node names, status labels, milestone labels and rewards.
- Corrected an Objective EXP source-key mismatch across all 22 translated dictionaries so every locale uses the exact English source key and the existing locale-parity checks remain meaningful.
- Migrated the Home quick bar, Wish goals, Achievements, Events, Event Archive, Notification Center and Event Calendar React views to subscribe directly to `useTranslation` instead of depending on injected legacy translation callbacks.
- Added regression coverage to keep those React screens connected to the shared i18next instance.
- Finished routing the Objective Rank and Premium Pass copy through `useTranslation`, including interpolation for levels and Objective EXP, progress explanations, reward lanes, ownership and purchase labels.
- Added translated Premium Pass and roadmap copy across all 23 locale dictionaries, with a regression test for missing translations and interpolation placeholders.
- Corrected the prior broad replacement in the Home quick bar and Wish card so those components continue using their injected legacy translation callback.
- Localized the React Objective Rank roadmap headings and daily/weekly labels through react-i18next, with translated entries added across all 23 locale dictionaries.
- Added regression coverage to verify every new Objective Rank label exists in English and is translated in all 22 non-English locales.
- Corrected the React Objectives regression assertion to recognize the `useTranslation` hook's `translate` function, matching the actual React implementation.
- Added i18next and react-i18next as the shared translation foundation for React screens.
- Loaded all 23 existing locale dictionaries into one i18next instance, keeping the flat English source keys and the existing legacy translation bridge intact.
- Connected the React Objectives task cards and rank roadmap to `useTranslation`, so those views subscribe to language changes instead of relying on a one-time imported translation function.
- Kept the vanilla UI compatibility layer in place while the remaining screens are migrated, avoiding a risky all-at-once rewrite.
- Added architecture regression checks for the shared resources, runtime setup and React hook usage.

## Pending · Objectives status localization
- Routed the Objectives task and reward states through the shared localization runtime, so CLAIMED, READY, IN PROGRESS, LOCKED and GEMS use each selected locale instead of fixed English labels.
- Fixed the legacy task renderer's localization callback shadowing bug and applied the same localized status/reward labels to the React Objectives task cards.
- Routed the LOCKED state through the locale dictionaries in both Objectives renderers, and extended the regression check to cover the React status labels too.
- Also localized the level-roadmap claim states and the unclaimed reward preview, so the same status wording stays consistent across both renderers.
- Kept objective progress, claim eligibility and reward behavior unchanged.
- Added regression coverage to keep these labels translated across all 23 locale packs.

## Pending · Compact player QoL tools
- Added a universal Quick Search overlay with keyboard shortcuts and searchable navigation, generators, characters and key settings.
- Combined offline earnings with a welcoming return recap after three or more days away, keeping the production breakdown collapsed by default.
- Expanded generator purchase comparisons with the production gain and percentage improvement, alongside the existing before/after projection.
- Added adjustable interface scale and an optional compact layout without adding another permanent navigation section.
- Localized the new player-facing copy across all 23 supported languages and added regression coverage for the new flows.


## Pending · Shared page-heading layout
- Fixed the shared page-heading layout so back buttons always sit on their own row above the kicker and page title.
- Applied the rule in the shared design-system stylesheet, covering both React-rendered views and legacy HTML screens.
- Added regression coverage for the developer screen heading and React heading structure.

## Pending · Compact Event Calendar shortcut
- Added a compact floating Event Calendar button immediately to the left of the Event Archive shortcut on the Events screen.
- Open a small, scrollable seasonal schedule panel showing all 13 event themes, their date ranges and the currently featured event.
- Keep the panel attached to the screen with safe-area spacing, outside-click and Escape dismissal, mobile sizing and reduced-motion support.
- Added regression coverage for launcher placement, calendar panel wiring and navigation visibility.

## Pending · Temporary APK update cleanup
- Remove downloaded APK installer files from app-private storage when the full game launches through `main.html`; these are temporary handoff files, not permanent app data.
- Clear the saved APK path and in-memory reference after cleanup, and reserve the APK download lock so cleanup cannot race an active transfer.
- Run cleanup in the background so it never delays game startup, and add regression coverage for the native cleanup and launch hook.

## Pending · Releases-first resource updater
- Made the Dev Menu manifest check use the same GitHub Releases-first source as the Android updater, and show the published resource version beside the installed bundle version.
- Shortened each native manifest-source timeout so a slow Releases response reaches the Pages fallback sooner.
- Changed the Releases manifest to advertise the verified ZIP archive only. Android now downloads game resources from the GitHub Releases asset first instead of silently switching to Pages-hosted per-file downloads; Pages remains the fallback source.
- Fixed the first-install version comparison so the updater checks against the resource version already bundled in the APK instead of treating the built-in game as version 0.0.0.
- Added regression checks for the Releases archive path, version comparison display and native manifest timeouts.

## Pending · Node test compatibility
- Replaced Vite-only `import.meta.glob()` locale discovery with explicit JSON module imports, so the same 23 locale dictionaries load in both Vite and Node's native test runner.
- This fixes the shared `glob is not a function` crash that stopped the Arcade and minigame test files before their tests could run.

## Pending · Arcade active-time summary
- Show active gameplay time in a clear `MM:SS` format on every Arcade result screen, using the existing active-time tracker and recorded `activeSeconds` result field.
- Add the active-time label across all 23 locale dictionaries.
- Add regression coverage for active-time formatting.

## Pending · Android resource version alignment
- Generate every Web Play resource version directly from its CI build number using `1.0.<BUILD_NUMBER>`, so build `6727` publishes resource version `1.0.6727`.
- Stamp the same generated version into the resource bundle metadata and Release manifest, then verify it against the Web Play build number before publishing.
- Make Android APK metadata read the currently published Releases manifest instead of using the stale static resource version, while keeping the older-manifest protection.
- Add regression coverage for the Web Play build-number mapping and Android published-version lookup.
- Update the bootstrap workflow regression test to expect build-derived resource versions instead of the old static `game-version.json` source.
- Fix shell quoting in the final Web Play version verification command so its JavaScript runs correctly in CI.

## Build 6517 · Team tab localization fix
- Added the missing English source strings and translations for the compact Team tabs: Hired, resting count, Candidates, Recruitment and Saved setups.
- Filled the five missing phrases across all 23 locale packs so the static-interface localization check can validate the Team screen.

## Build 6516 · Team hub quality-of-life
- Brought Hired employees, Chill slots, Available candidates and Team presets into one compact, switchable tab bar with detailed inline SVG icons and clear labels.
- Moved Expand hiring capacity directly into the Hired panel, beside the roster it affects.
- Kept roster actions, employee progress, preset controls and hiring logic on their existing controller paths; only the presentation is reorganized.

## Current build identity

- **App version:** 0.3.0
- **Web Play CI build number:** 8603
- **Resource bundle version:** 1.0.8603
- **Website version:** 1.0.0
- **Build ID:** `web-8603-7519ef0`
- **Channel:** Web
- **Source commit:** [`7519ef0`](https://github.com/ne0gl1tch20/techy-clicker/commit/7519ef093e1b0aad0c2976b05145655923387796)
- **CI result:** Web Play build #8603 was published after validation on 2027-01-02.

The app version and website version remain separate identifiers. Starting with the next Web Play CI build, each resource bundle will use `1.0.<Web Play build number>`. The discovery website is versioned separately in `web/site-version.json`.

**History reviewed:** Older entries are kept as a feature archive because they were not originally recorded with reliable build-number metadata. New Web Play builds are now logged individually below.

## Latest Arcade rebuild
- Expanded the playable Arcade from 10 to 13 games with 2048 tile-merging, Guess the Number streak scoring and a touch-friendly Dino Run.
- Reworked the Arcade landing page into a responsive game-card hub with individual visual treatments, progress summaries and clearer score-plus-active-time Gem reward messaging.
- Added deterministic 2048 and number-guess engines plus a lightweight obstacle-runner simulation; all three new games use the shared HUD, stage progression, result and reward flow.
- Made Gem payouts strictly score-and-active-time based: 1 Gem per 20 active seconds plus 1 Gem per 80 points, capped at 25 per run. Failed runs still receive earned score/time Gems; Dev test runs remain reward-free.
- Added an explicit reward breakdown to each result screen and made Guess the Number award score for correct guesses, with an increasing consecutive-correct streak bonus.
- Added compact 2D gameplay styling for small screens, touch controls and reduced-motion preferences. Three.js scenes remain decorative and reuse the existing shared renderer.

## Latest UI and collection updates
- Fix Nimmy's missing mint body by removing duplicate SVG paint/filter IDs from dynamic pet instances and sizing the inline mascot consistently in its tutorial hosts.
- Unlock Nimmy automatically for existing saves with a completed launcher profile, without requiring the optional tutorial to be replayed.
- Turn Nimmy from the tutorial's dialogue mascot into a tiny Home-only pet, using one detailed SVG design for the tutorial and companion. Nimmy now wanders above the quick-access dock, reacts to taps and shares small helper bubbles.
- Nudge the TAP TO GENERATE button box 6px downward while keeping it horizontally centered; leave the Pixi processor and particle origin in place.
- Restore tap-burst particles as native PixiJS Graphics objects emitted from the processor center, with a bounded particle count and reduced-motion/settings support.
- Keep the three Home generator purchase cards pinned directly above the bottom navigation, even while the Home screen scrolls.
- Dock the compact Home action line above the three purchase cards as one attached quick-access group, with safe-area spacing and responsive sizing.
- Reserve scroll space below Home content so the fixed quick-access dock never covers tappable content.
- Keep the Home dock hidden on every other page and restore it when navigating back Home.
- Preserve the Home objective shortcut, purchase quantity selector, ALL SYSTEMS action and the `$` Production shortcut.
- Repair the duplicated React screen-view source and keep the production shortcut's click action intact.

## Build #6507 · v0.3.0 (2026-12-26)

- Fix Nimmy's missing mint body in the tutorial dialogue and Home pet.
- Existing players with completed initial setup now get Nimmy without replaying the optional tutorial.
- Add regression checks for SVG rendering safety and existing-save unlock behavior.
- Resource bundle: `1.0.6507`.
- Source: [`afe2379`](https://github.com/ne0gl1tch20/techy-clicker/commit/afe23794be1f3a7385b4c5e5a79d4ad907088764).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build history

<!-- BUILD_HISTORY -->

## Build #8603 · v0.3.0 (2027-01-02)

- Cover hourly 2D and 3D weather rendering paths
- Resource bundle: `1.0.8603`.
- Website: `1.0.0`.
- Source: [`7519ef0`](https://github.com/ne0gl1tch20/techy-clicker/commit/7519ef093e1b0aad0c2976b05145655923387796).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8517 · v0.3.0 (2027-01-02)

- Polish Malay weather translations
- Resource bundle: `1.0.8517`.
- Website: `1.0.0`.
- Source: [`d324b8c`](https://github.com/ne0gl1tch20/techy-clicker/commit/d324b8cc45ee88324ad8bd2f50ea1efc9d95a71f).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8458 · v0.3.0 (2027-01-02)

- Align Weather preview and More menu copy
- Resource bundle: `1.0.8458`.
- Website: `1.0.0`.
- Source: [`2e56d0e`](https://github.com/ne0gl1tch20/techy-clicker/commit/2e56d0e33c602a3b025816e9844df9860c895654).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8442 · v0.3.0 (2027-01-02)

- Add cloud-rain icon for Weather menu
- Resource bundle: `1.0.8442`.
- Website: `1.0.0`.
- Source: [`fbb3be4`](https://github.com/ne0gl1tch20/techy-clicker/commit/fbb3be488ef166eebc591413d06ca22dfc312455).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8410 · v0.3.0 (2027-01-02)

- test: fix expanded Save Rank scene assertions
- Resource bundle: `1.0.8410`.
- Website: `1.0.0`.
- Source: [`a04ed90`](https://github.com/ne0gl1tch20/techy-clicker/commit/a04ed9094c92ffc34a895c4ca60e522efc127f1e).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8404 · v0.3.0 (2027-01-02)

- Match deduplicated attention state updates in regression test
- Resource bundle: `1.0.8404`.
- Website: `1.0.0`.
- Source: [`5ecc805`](https://github.com/ne0gl1tch20/techy-clicker/commit/5ecc8057cfe5d79712350f3f20382d9936466f33).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8398 · v0.3.0 (2027-01-01)

- Preserve existing countdown contract while adding celebration state
- Resource bundle: `1.0.8398`.
- Website: `1.0.0`.
- Source: [`c69f86a`](https://github.com/ne0gl1tch20/techy-clicker/commit/c69f86a5916ffd7551d112079b7de2f5e80c012d).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8391 · v0.3.0 (2026-12-31)

- Fix New Year particle count test assertion
- Resource bundle: `1.0.8391`.
- Website: `1.0.0`.
- Source: [`545e064`](https://github.com/ne0gl1tch20/techy-clicker/commit/545e064928eef11e31d830ca940591ee5bd68f4d).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8385 · v0.3.0 (2026-12-31)

- Extend New Year countdown celebration and add final countdown beeps
- Resource bundle: `1.0.8385`.
- Website: `1.0.0`.
- Source: [`56cfa0d`](https://github.com/ne0gl1tch20/techy-clicker/commit/56cfa0de1ce1917aadf9544234e3a5ebb46920c1).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8384 · v0.3.0 (2026-12-31)

- Center home stage glow and clip overflow
- Resource bundle: `1.0.8384`.
- Website: `1.0.0`.
- Source: [`42a0a8d`](https://github.com/ne0gl1tch20/techy-clicker/commit/42a0a8dc03c8b9a2f831df8ed7c21b555461fe28).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8383 · v0.3.0 (2026-12-31)

- Document responsive mobile and desktop polish
- Resource bundle: `1.0.8383`.
- Website: `1.0.0`.
- Source: [`12f7f79`](https://github.com/ne0gl1tch20/techy-clicker/commit/12f7f79deb59a1d989bc492cf911325809cfba7a).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8380 · v0.3.0 (2026-12-30)

- Test New Year countdown visibility and fullscreen overlay
- Resource bundle: `1.0.8380`.
- Website: `1.0.0`.
- Source: [`0438020`](https://github.com/ne0gl1tch20/techy-clicker/commit/0438020b3863632ea7f28a6978b275f8ff9dbdea).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8376 · v0.3.0 (2026-12-30)

- Add New Year countdown responsive layout regression test
- Resource bundle: `1.0.8376`.
- Website: `1.0.0`.
- Source: [`ccc2af0`](https://github.com/ne0gl1tch20/techy-clicker/commit/ccc2af05821338b2e94e995416ceceef52860b45).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8374 · v0.3.0 (2026-12-30)

- test: guard New Year countdown cleanup
- Resource bundle: `1.0.8374`.
- Website: `1.0.0`.
- Source: [`275c614`](https://github.com/ne0gl1tch20/techy-clicker/commit/275c61497f05136cfb5abf0c392cce19086909a3).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8372 · v0.3.0 (2026-12-30)

- test: cover 10-to-1 SR120 gem conversion
- Resource bundle: `1.0.8372`.
- Website: `1.0.0`.
- Source: [`85a6904`](https://github.com/ne0gl1tch20/techy-clicker/commit/85a6904b6e41c270141c5f7af63996ce135b4a99).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8324 · v0.3.0 (2026-12-30)

- Fix updater preview test dependency injection
- Resource bundle: `1.0.8324`.
- Website: `1.0.0`.
- Source: [`861e3cb`](https://github.com/ne0gl1tch20/techy-clicker/commit/861e3cbb71fa33eaa7164ce673c149aff9c754fc).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8317 · v0.3.0 (2026-12-30)

- Test real resource update popup command
- Resource bundle: `1.0.8317`.
- Website: `1.0.0`.
- Source: [`5c3bf4a`](https://github.com/ne0gl1tch20/techy-clicker/commit/5c3bf4a1c2e5792c6b736e22682cd0c06b1e54fd).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8314 · v0.3.0 (2026-12-30)

- Cover save text import ping pong Easter egg trigger
- Resource bundle: `1.0.8314`.
- Website: `1.0.0`.
- Source: [`38c213e`](https://github.com/ne0gl1tch20/techy-clicker/commit/38c213ea922fee189bdee24fa33c36c1fbc450fd).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8311 · v0.3.0 (2026-12-30)

- Expand developer UI and animation previews
- Resource bundle: `1.0.8311`.
- Website: `1.0.0`.
- Source: [`0d3093f`](https://github.com/ne0gl1tch20/techy-clicker/commit/0d3093f02b2073f4253ece4d3f0528780ae50c1c).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8310 · v0.3.0 (2026-12-30)

- Fix custom toast command parsing
- Resource bundle: `1.0.8310`.
- Website: `1.0.0`.
- Source: [`9482def`](https://github.com/ne0gl1tch20/techy-clicker/commit/9482def847547d63741547b5a386651dc88334c9).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8307 · v0.3.0 (2026-12-30)

- Fix direct animation preview keyframe syntax
- Resource bundle: `1.0.8307`.
- Website: `1.0.0`.
- Source: [`2506636`](https://github.com/ne0gl1tch20/techy-clicker/commit/2506636620d7450f969f95964406e1dfc6a7864f).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8299 · v0.3.0 (2026-12-30)

- Correct locale fixture path in Chrome reset test
- Resource bundle: `1.0.8299`.
- Website: `1.0.0`.
- Source: [`de92f7f`](https://github.com/ne0gl1tch20/techy-clicker/commit/de92f7f0bfd32ffca00bad37dbf67ef7a67c0021).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8282 · v0.3.0 (2026-12-30)

- Test Chrome-specific settings and reset guidance
- Resource bundle: `1.0.8282`.
- Website: `1.0.0`.
- Source: [`a244c34`](https://github.com/ne0gl1tch20/techy-clicker/commit/a244c349fd6553a5dd7e3375f935c412b2c4838e).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8277 · v0.3.0 (2026-12-30)

- Handle quoted regional locale identifiers in localization tests
- Resource bundle: `1.0.8277`.
- Website: `1.0.0`.
- Source: [`929507e`](https://github.com/ne0gl1tch20/techy-clicker/commit/929507eed6d8557a06c1671ae5505c6dd0f6be4f).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8266 · v0.3.0 (2026-12-30)

- Test Wish History viewport coverage and stacking
- Resource bundle: `1.0.8266`.
- Website: `1.0.0`.
- Source: [`126a39b`](https://github.com/ne0gl1tch20/techy-clicker/commit/126a39b96e49bb1d0d848b2733dbc20a6754708f).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8261 · v0.3.0 (2026-12-30)

- Test Wish History viewport fit behavior
- Resource bundle: `1.0.8261`.
- Website: `1.0.0`.
- Source: [`b50e447`](https://github.com/ne0gl1tch20/techy-clicker/commit/b50e4473b6420d5238b110dc907a5a4f2e947e6c).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8259 · v0.3.0 (2026-12-30)

- Set Wish History accessibility labels on startup
- Resource bundle: `1.0.8259`.
- Website: `1.0.0`.
- Source: [`a9ba684`](https://github.com/ne0gl1tch20/techy-clicker/commit/a9ba684446e2451c3ac949df3e037f36b2ce9071).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8172 · v0.3.0 (2026-12-29)

- Localize Objectives screen heading and subtitle
- Resource bundle: `1.0.8172`.
- Website: `1.0.0`.
- Source: [`09397e3`](https://github.com/ne0gl1tch20/techy-clicker/commit/09397e3daeae5c7257599c232d9c3f7f080e842d).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8169 · v0.3.0 (2026-12-29)

- Test achievement toast interpolation
- Resource bundle: `1.0.8169`.
- Website: `1.0.0`.
- Source: [`d34bec4`](https://github.com/ne0gl1tch20/techy-clicker/commit/d34bec4151e150302b752015a3a3d082b58531d6).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8167 · v0.3.0 (2026-12-29)

- Refresh the wallet immediately after spinning
- Resource bundle: `1.0.8167`.
- Website: `1.0.0`.
- Source: [`24ab1dd`](https://github.com/ne0gl1tch20/techy-clicker/commit/24ab1dd45ce91b97386fe290f273b365d87cad26).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8135 · v0.3.0 (2026-12-29)

- Test upgrade objective progress and legacy claim migration
- Resource bundle: `1.0.8135`.
- Website: `1.0.0`.
- Source: [`ca779ec`](https://github.com/ne0gl1tch20/techy-clicker/commit/ca779ecd905c20e5fcc258c3dcdca63350c789e6).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8085 · v0.3.0 (2026-12-29)

- Isolate platform storage in first-launch slot regression test
- Resource bundle: `1.0.8085`.
- Website: `1.0.0`.
- Source: [`dd1576c`](https://github.com/ne0gl1tch20/techy-clicker/commit/dd1576cdc6b57995e89fe7550ccc917640f34e5a).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8082 · v0.3.0 (2026-12-29)

- Align Beta reward regression expectation
- Resource bundle: `1.0.8082`.
- Website: `1.0.0`.
- Source: [`5d44f35`](https://github.com/ne0gl1tch20/techy-clicker/commit/5d44f35ecbcae3f8c146058d6c1a08aa96585278).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8078 · v0.3.0 (2026-12-29)

- Assert Wishes remains in primary navigation
- Resource bundle: `1.0.8078`.
- Website: `1.0.0`.
- Source: [`9e7a039`](https://github.com/ne0gl1tch20/techy-clicker/commit/9e7a0396870ecd2c57155864a61468d5b36658c7).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8075 · v0.3.0 (2026-12-29)

- Update More layout promo placement test
- Resource bundle: `1.0.8075`.
- Website: `1.0.0`.
- Source: [`04cb09a`](https://github.com/ne0gl1tch20/techy-clicker/commit/04cb09a17aeebc4037fb0ca0ca3bc3cf55ea69cf).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8065 · v0.3.0 (2026-12-29)

- fix: localize Chrome install promotion and tighten detection
- Resource bundle: `1.0.8065`.
- Website: `1.0.0`.
- Source: [`ffa4e8e`](https://github.com/ne0gl1tch20/techy-clicker/commit/ffa4e8eb5ab3e98ed56e2ba1d4ade67b2eb53660).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8054 · v0.3.0 (2026-12-29)

- test(windows): align updater copy assertion
- Resource bundle: `1.0.8054`.
- Website: `1.0.0`.
- Source: [`96a0b7a`](https://github.com/ne0gl1tch20/techy-clicker/commit/96a0b7a7b284b37fb0cac9b422b44e344c21cb94).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8045 · v0.3.0 (2026-12-29)

- fix(windows): unify save storage under app identity
- Resource bundle: `1.0.8045`.
- Website: `1.0.0`.
- Source: [`251d0b3`](https://github.com/ne0gl1tch20/techy-clicker/commit/251d0b35b16d2aaab500f955c3a620013c39d045).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8044 · v0.3.0 (2026-12-29)

- Use registered Android save storage plugin for writes and deletes
- Resource bundle: `1.0.8044`.
- Website: `1.0.0`.
- Source: [`604d781`](https://github.com/ne0gl1tch20/techy-clicker/commit/604d7814062d51d49a1e48f11befac2e71ba8325).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8043 · v0.3.0 (2026-12-29)

- Test backup snapshot comparison layout
- Resource bundle: `1.0.8043`.
- Website: `1.0.0`.
- Source: [`2db6e40`](https://github.com/ne0gl1tch20/techy-clicker/commit/2db6e40936679c86f51d07478bc32d69ad356d89).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8041 · v0.3.0 (2026-12-29)

- Fix stale Windows Bluetooth COM regression assertion
- Resource bundle: `1.0.8041`.
- Website: `1.0.0`.
- Source: [`00819ff`](https://github.com/ne0gl1tch20/techy-clicker/commit/00819ffc917a6a84348a78d6499e4a6ac5884629).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8029 · v0.3.0 (2026-12-29)

- Clarify COM apartment ownership comment
- Resource bundle: `1.0.8029`.
- Website: `1.0.0`.
- Source: [`900d23a`](https://github.com/ne0gl1tch20/techy-clicker/commit/900d23a058d296dc95e6df54163f408e4106e12d).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8024 · v0.3.0 (2026-12-29)

- Keep registered save plugin from affecting browser backend detection
- Resource bundle: `1.0.8024`.
- Website: `1.0.0`.
- Source: [`f01092a`](https://github.com/ne0gl1tch20/techy-clicker/commit/f01092ace7724a26a4f5fef26393a382af0a3c8d).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8021 · v0.3.0 (2026-12-29)

- Test Windows command ACL coverage
- Resource bundle: `1.0.8021`.
- Website: `1.0.0`.
- Source: [`8157be0`](https://github.com/ne0gl1tch20/techy-clicker/commit/8157be0c407eceaa9c4c0fc2f600b041cfa04118).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8019 · v0.3.0 (2026-12-29)

- Fix Windows BLE GATT event argument access and handler borrowing
- Resource bundle: `1.0.8019`.
- Website: `1.0.0`.
- Source: [`df7c9b9`](https://github.com/ne0gl1tch20/techy-clicker/commit/df7c9b91aaea68a842be2b5fb3ccf8b5e8721e4f).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #8018 · v0.3.0 (2026-12-29)

- Specify Windows GATT write event handler types for Rust compilation
- Resource bundle: `1.0.8018`.
- Website: `1.0.0`.
- Source: [`0bf2841`](https://github.com/ne0gl1tch20/techy-clicker/commit/0bf284145c70f9f84d9a4e56a1a54f1ec623d478).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7995 · v0.3.0 (2026-12-29)

- Check cross-device localization source in the sharing module
- Resource bundle: `1.0.7995`.
- Website: `1.0.0`.
- Source: [`971643d`](https://github.com/ne0gl1tch20/techy-clicker/commit/971643d9a3662833052a15f5ae8b996e9a430581).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7990 · v0.3.0 (2026-12-29)

- Align Windows Wi-Fi offer expiry with signaling timeout
- Resource bundle: `1.0.7990`.
- Website: `1.0.0`.
- Source: [`dbb45cd`](https://github.com/ne0gl1tch20/techy-clicker/commit/dbb45cd7968ad82d951a48349be06f250315ae8f).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7988 · v0.3.0 (2026-12-29)

- Use unique Windows mDNS identities and expire pending requests
- Resource bundle: `1.0.7988`.
- Website: `1.0.0`.
- Source: [`4e4e546`](https://github.com/ne0gl1tch20/techy-clicker/commit/4e4e5467418795f767a8e4b578affc3f954aff01).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7924 · v0.3.0 (2026-12-29)

- Test live save mirroring to platform storage
- Resource bundle: `1.0.7924`.
- Website: `1.0.0`.
- Source: [`781dcb8`](https://github.com/ne0gl1tch20/techy-clicker/commit/781dcb8dfd77a95f47338e69ead47720e15047dc).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7921 · v0.3.0 (2026-12-29)

- Preserve valid local active save selection during hydration
- Resource bundle: `1.0.7921`.
- Website: `1.0.0`.
- Source: [`7671f00`](https://github.com/ne0gl1tch20/techy-clicker/commit/7671f00f83a2fc5a9a7a51dcbbbbba3905fbb2a2).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7914 · v0.3.0 (2026-12-29)

- Explain Bluetooth and Wi-Fi availability by runtime
- Resource bundle: `1.0.7914`.
- Website: `1.0.0`.
- Source: [`e3460de`](https://github.com/ne0gl1tch20/techy-clicker/commit/e3460dec40e5e861bf65b295bc1968aa98b3be24).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7853 · v0.3.0 (2026-12-28)

- Test native Windows OTA manifest diagnostics
- Resource bundle: `1.0.7853`.
- Website: `1.0.0`.
- Source: [`4f0789f`](https://github.com/ne0gl1tch20/techy-clicker/commit/4f0789fac82a86654c1efee42fb62774de1cd5f1).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7851 · v0.3.0 (2026-12-28)

- Fix moved resource version in Windows reload
- Resource bundle: `1.0.7851`.
- Website: `1.0.0`.
- Source: [`25f2721`](https://github.com/ne0gl1tch20/techy-clicker/commit/25f27210baeb37a87944a05f389c8d8322498525).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7850 · v0.3.0 (2026-12-28)

- Test Windows resource host reuse and reload
- Resource bundle: `1.0.7850`.
- Website: `1.0.0`.
- Source: [`b4988d8`](https://github.com/ne0gl1tch20/techy-clicker/commit/b4988d8ffe05c91f47ea942a77e97e5fcc8b2409).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7848 · v0.3.0 (2026-12-28)

- test(windows): cover local webview IPC capability origins
- Resource bundle: `1.0.7848`.
- Website: `1.0.0`.
- Source: [`cb79763`](https://github.com/ne0gl1tch20/techy-clicker/commit/cb79763fc4a3a15f1a050159e0f45113912c0add).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7846 · v0.3.0 (2026-12-28)

- refactor: share platform-safe resource storage access
- Resource bundle: `1.0.7846`.
- Website: `1.0.0`.
- Source: [`ab9b78c`](https://github.com/ne0gl1tch20/techy-clicker/commit/ab9b78c18cc22a04a0743180623c90e3b5cfd559).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7835 · v0.3.0 (2026-12-28)

- Rerun Windows verification with explicit ACL capability
- Resource bundle: `1.0.7835`.
- Website: `1.0.0`.
- Source: [`171355e`](https://github.com/ne0gl1tch20/techy-clicker/commit/171355ee657c33977d38c493e8664595e709ad42).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7834 · v0.3.0 (2026-12-28)

- Test explicit Windows bootloader ACL permission
- Resource bundle: `1.0.7834`.
- Website: `1.0.0`.
- Source: [`1271a37`](https://github.com/ne0gl1tch20/techy-clicker/commit/1271a37046a775c338645b1ccd155ada2a47e5c7).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7831 · v0.3.0 (2026-12-28)

- Clarify Windows bootloader app permission
- Resource bundle: `1.0.7831`.
- Website: `1.0.0`.
- Source: [`b892841`](https://github.com/ne0gl1tch20/techy-clicker/commit/b89284164b3652aaf51f5be7fea4254629116dfd).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7828 · v0.3.0 (2026-12-28)

- test(windows): assert resource commands are allowed by capability
- Resource bundle: `1.0.7828`.
- Website: `1.0.0`.
- Source: [`f770680`](https://github.com/ne0gl1tch20/techy-clicker/commit/f770680083a6cc0ca6d13e37366f78d29c007f17).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7826 · v0.3.0 (2026-12-28)

- fix(windows): store scheduled task names as strings
- Resource bundle: `1.0.7826`.
- Website: `1.0.0`.
- Source: [`1e96109`](https://github.com/ne0gl1tch20/techy-clicker/commit/1e96109ea523b5b1de112782f667814a281805ac).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7825 · v0.3.0 (2026-12-28)

- test(windows): scope path filter assertion to push trigger
- Resource bundle: `1.0.7825`.
- Website: `1.0.0`.
- Source: [`7ca0c0c`](https://github.com/ne0gl1tch20/techy-clicker/commit/7ca0c0ca9f0c3cb75e287cbd49e9054261d7f07e).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7818 · v0.3.0 (2026-12-28)

- Match the Windows toast app identity literal in its test
- Resource bundle: `1.0.7818`.
- Website: `1.0.0`.
- Source: [`4cc621a`](https://github.com/ne0gl1tch20/techy-clicker/commit/4cc621a0cbab89de2392afa3d40d6e8ad5f333c4).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7765 · v0.3.0 (2026-12-28)

- Fix platform-aware resource cleanup test matcher
- Resource bundle: `1.0.7765`.
- Website: `1.0.0`.
- Source: [`ca3b44e`](https://github.com/ne0gl1tch20/techy-clicker/commit/ca3b44ec0898cb8f70425e42837e0acddc43833e).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7752 · v0.3.0 (2026-12-28)

- Fix Windows workflow filename assertions
- Resource bundle: `1.0.7752`.
- Website: `1.0.0`.
- Source: [`b16cb29`](https://github.com/ne0gl1tch20/techy-clicker/commit/b16cb2982eda10a677ae0acd9e6dbd3ce6fc8565).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7746 · v0.3.0 (2026-12-28)

- Merge branch 'main' of https://github.com/ne0gl1tch20/techy-clicker
- Resource bundle: `1.0.7746`.
- Website: `1.0.0`.
- Source: [`f75522f`](https://github.com/ne0gl1tch20/techy-clicker/commit/f75522f981d91a3cf10d33310bcd7a294dafc77a).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7717 · v0.3.0 (2026-12-28)

- Start Wi-Fi connection timeout after answer exchange
- Resource bundle: `1.0.7717`.
- Website: `1.0.0`.
- Source: [`558e4c3`](https://github.com/ne0gl1tch20/techy-clicker/commit/558e4c3b71dd907ea7e2fc0c7cb2601c9d7a5ea5).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7707 · v0.3.0 (2026-12-28)

- Assert Windows Debug updater visibility and actions
- Resource bundle: `1.0.7707`.
- Website: `1.0.0`.
- Source: [`8505f52`](https://github.com/ne0gl1tch20/techy-clicker/commit/8505f52d8ab81d3b74ae01e9762c234a3e6d4576).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7689 · v0.3.0 (2026-12-28)

- Expose Dev Menu in Windows Debug runtime
- Resource bundle: `1.0.7689`.
- Website: `1.0.0`.
- Source: [`a58c070`](https://github.com/ne0gl1tch20/techy-clicker/commit/a58c0708576389f745783e92e63b4003b9ecc8c2).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7688 · v0.3.0 (2026-12-28)

- Align Windows packaging tests with Debug artifacts
- Resource bundle: `1.0.7688`.
- Website: `1.0.0`.
- Source: [`21727d3`](https://github.com/ne0gl1tch20/techy-clicker/commit/21727d37a0b68513945e68eca2d74a5976a4bd3f).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7686 · v0.3.0 (2026-12-28)

- Document persistent Windows origin and sharing boundaries
- Resource bundle: `1.0.7686`.
- Website: `1.0.0`.
- Source: [`94a9484`](https://github.com/ne0gl1tch20/techy-clicker/commit/94a94845a39040f0507682e05db2b0be4e39b6c8).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7680 · v0.3.0 (2026-12-28)

- test: validate every embedded ICO image
- Resource bundle: `1.0.7680`.
- Website: `1.0.0`.
- Source: [`6712937`](https://github.com/ne0gl1tch20/techy-clicker/commit/67129370002436c0644f5506319f8b13f2444fe7).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7674 · v0.3.0 (2026-12-28)

- Align Windows packaging tests with npm exec commands
- Resource bundle: `1.0.7674`.
- Website: `1.0.0`.
- Source: [`83868dd`](https://github.com/ne0gl1tch20/techy-clicker/commit/83868dd41d4fb3337e4b17e630beb4c72857be7d).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7647 · v0.3.0 (2026-12-28)

- Support multi-slot Wi-Fi packages and already-open channels
- Resource bundle: `1.0.7647`.
- Website: `1.0.0`.
- Source: [`db638c9`](https://github.com/ne0gl1tch20/techy-clicker/commit/db638c938a6fd14fb2216502a70642c1ccd39e62).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7642 · v0.3.0 (2026-12-28)

- Cover desktop Wish action positioning and spacing
- Resource bundle: `1.0.7642`.
- Website: `1.0.0`.
- Source: [`175ffcb`](https://github.com/ne0gl1tch20/techy-clicker/commit/175ffcb133c5bebad815a6716628d799b3384180).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7640 · v0.3.0 (2026-12-28)

- Test compact desktop Wish pull controls
- Resource bundle: `1.0.7640`.
- Website: `1.0.0`.
- Source: [`9235c67`](https://github.com/ne0gl1tch20/techy-clicker/commit/9235c6748f9529d085e8c1a31670575eb9f9d465).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7638 · v0.3.0 (2026-12-28)

- feat: improve desktop Wish and gameplay layouts
- Resource bundle: `1.0.7638`.
- Website: `1.0.0`.
- Source: [`62fcb27`](https://github.com/ne0gl1tch20/techy-clicker/commit/62fcb27cc91d7883243e77af6434b4ea76f76ee4).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7637 · v0.3.0 (2026-12-28)

- Align browser integration test with supported HTTP runtime
- Resource bundle: `1.0.7637`.
- Website: `1.0.0`.
- Source: [`db28fdf`](https://github.com/ne0gl1tch20/techy-clicker/commit/db28fdffa53eb574f32ed8af580bf315ed2b1fdf).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7624 · v0.3.0 (2026-12-28)

- Cover localized preferred-time label source
- Resource bundle: `1.0.7624`.
- Website: `1.0.0`.
- Source: [`e7eeaee`](https://github.com/ne0gl1tch20/techy-clicker/commit/e7eeaee12e6d67c56b4cca1438d27c5f85a86a29).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7581 · v0.3.0 (2026-12-28)

- Test notification prioritization and daily delivery limits
- Resource bundle: `1.0.7581`.
- Website: `1.0.0`.
- Source: [`28a416a`](https://github.com/ne0gl1tch20/techy-clicker/commit/28a416aa245077e9ea69ce11ded3a189f23bf554).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7573 · v0.3.0 (2026-12-28)

- Test Quick Search acquired character filtering
- Resource bundle: `1.0.7573`.
- Website: `1.0.0`.
- Source: [`751f46b`](https://github.com/ne0gl1tch20/techy-clicker/commit/751f46b8bbe1247596074eba3abd7c17bd3d5e4d).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7571 · v0.3.0 (2026-12-28)

- Add Teams grid and list CSS regression test
- Resource bundle: `1.0.7571`.
- Website: `1.0.0`.
- Source: [`2049e07`](https://github.com/ne0gl1tch20/techy-clicker/commit/2049e079879511e53e8e6c54ac44cf314e3323f2).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7566 · v0.3.0 (2026-12-27)

- Fix Pets view production build syntax
- Resource bundle: `1.0.7566`.
- Website: `1.0.0`.
- Source: [`180c7b1`](https://github.com/ne0gl1tch20/techy-clicker/commit/180c7b1919bb1a08ab87dcda0a0e842f5ca281aa).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7550 · v0.3.0 (2026-12-27)

- fix: localize pet pity panel copy
- Resource bundle: `1.0.7550`.
- Website: `1.0.0`.
- Source: [`2dc5cc9`](https://github.com/ne0gl1tch20/techy-clicker/commit/2dc5cc9c54ba2fefb231358c6ef1ee858101dd5f).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7545 · v0.3.0 (2026-12-27)

- refactor: make pet cards inherit Teams UI
- Resource bundle: `1.0.7545`.
- Website: `1.0.0`.
- Source: [`6ef7923`](https://github.com/ne0gl1tch20/techy-clicker/commit/6ef79238ead9619620fdfe76a1dc08d12ea8a6cb).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7544 · v0.3.0 (2026-12-27)

- feat: combine character and pet wishes
- Resource bundle: `1.0.7544`.
- Website: `1.0.0`.
- Source: [`81a5c39`](https://github.com/ne0gl1tch20/techy-clicker/commit/81a5c39ecbb0c4eceb4ca0a6af1a66866a2f6dc5).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7543 · v0.3.0 (2026-12-27)

- fix: align pet expansion and localization checks
- Resource bundle: `1.0.7543`.
- Website: `1.0.0`.
- Source: [`0108119`](https://github.com/ne0gl1tch20/techy-clicker/commit/0108119072232c84a096dac17ffdbf6c81790dca).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7541 · v0.3.0 (2026-12-27)

- Keep purchase refresh sequence intact while notifying Nimmy
- Resource bundle: `1.0.7541`.
- Website: `1.0.0`.
- Source: [`d4736e8`](https://github.com/ne0gl1tch20/techy-clicker/commit/d4736e8536d976c0f643f1f34095c0326c010a34).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7532 · v0.3.0 (2026-12-27)

- test: verify isolated Nimmy dialogue pools
- Resource bundle: `1.0.7532`.
- Website: `1.0.0`.
- Source: [`d5b4723`](https://github.com/ne0gl1tch20/techy-clicker/commit/d5b47239a12e91ca691cbd888cc81bb89d695448).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7528 · v0.3.0 (2026-12-27)

- feat: give Nimmy a unique chatter and player FAQ
- Resource bundle: `1.0.7528`.
- Website: `1.0.0`.
- Source: [`b71ad9e`](https://github.com/ne0gl1tch20/techy-clicker/commit/b71ad9ee311dd240716a9accd13672b649450fb0).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7527 · v0.3.0 (2026-12-27)

- test: accept shared localized Nimmy topic labels
- Resource bundle: `1.0.7527`.
- Website: `1.0.0`.
- Source: [`980cdcb`](https://github.com/ne0gl1tch20/techy-clicker/commit/980cdcb9733cbe3bfc66e52c9881509a05b460b3).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7524 · v0.3.0 (2026-12-27)

- test: fund all team slot expansion cases
- Resource bundle: `1.0.7524`.
- Website: `1.0.0`.
- Source: [`3a42dca`](https://github.com/ne0gl1tch20/techy-clicker/commit/3a42dca252cc235e2cb673c8705b0a8382247e7d).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7520 · v0.3.0 (2026-12-27)

- test: align Teams checks with expanded hiring slots
- Resource bundle: `1.0.7520`.
- Website: `1.0.0`.
- Source: [`5b102f5`](https://github.com/ne0gl1tch20/techy-clicker/commit/5b102f5bc4ee7cd9f1b5c85a4c40f0718cf19010).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7518 · v0.3.0 (2026-12-27)

- docs: record Web Play build 7511 (v0.3.0)
- Resource bundle: `1.0.7518`.
- Website: `1.0.0`.
- Source: [`e839b53`](https://github.com/ne0gl1tch20/techy-clicker/commit/e839b53d0e6093a367fe449f362779805487229e).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7511 · v0.3.0 (2026-12-27)

- Log generator refresh regression test correction
- Resource bundle: `1.0.7511`.
- Website: `1.0.0`.
- Source: [`05bccdb`](https://github.com/ne0gl1tch20/techy-clicker/commit/05bccdbb1a0b93db07576f494cb44756cbeeb721).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7438 · v0.3.0 (2026-12-27)

- Log premium currency store redesign in web changelog
- Resource bundle: `1.0.7438`.
- Website: `1.0.0`.
- Source: [`ef2a3ad`](https://github.com/ne0gl1tch20/techy-clicker/commit/ef2a3adbdd5c98fefa21114ae783ff117153d3be).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7435 · v0.3.0 (2026-12-27)

- Log Teams navigation icon in web changelog
- Resource bundle: `1.0.7435`.
- Website: `1.0.0`.
- Source: [`73120f4`](https://github.com/ne0gl1tch20/techy-clicker/commit/73120f4b2a32df08ebdbd423d588ce93955b3f2e).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7432 · v0.3.0 (2026-12-27)

- Fix and document Statistics Museum localization
- Resource bundle: `1.0.7432`.
- Website: `1.0.0`.
- Source: [`b872a7c`](https://github.com/ne0gl1tch20/techy-clicker/commit/b872a7cf43209fccd7010e9f9f401fe7a9e0362a).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7403 · v0.3.0 (2026-12-27)

- Fix UI lab import assertion
- Resource bundle: `1.0.7403`.
- Website: `1.0.0`.
- Source: [`762b52f`](https://github.com/ne0gl1tch20/techy-clicker/commit/762b52fb0351b3151058de6a38db4a0fe9afdbd5).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7398 · v0.3.0 (2026-12-27)

- Avoid identical French fallback for resource version label
- Resource bundle: `1.0.7398`.
- Website: `1.0.0`.
- Source: [`d6aa9d8`](https://github.com/ne0gl1tch20/techy-clicker/commit/d6aa9d8a89749a1db4943a9a4b86116819e4f43d).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #7304 · v0.3.0 (2026-12-27)

- Fix escaped regular expressions in HTML localization audit
- Resource bundle: `1.0.7304`.
- Website: `1.0.0`.
- Source: [`744e942`](https://github.com/ne0gl1tch20/techy-clicker/commit/744e9423d839cbc0b4d2413e25208bffe87e3718).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6959 · v0.3.0 (2026-12-27)

- Extend React i18next coverage to Save Rank detail views
- Resource bundle: `1.0.6959`.
- Website: `1.0.0`.
- Source: [`903235b`](https://github.com/ne0gl1tch20/techy-clicker/commit/903235b1b83b42491fc79b228db56ec97337871a).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6855 · v0.3.0 (2026-12-27)

- Fix React Objectives localization assertion
- Resource bundle: `1.0.6855`.
- Website: `1.0.0`.
- Source: [`afd5bca`](https://github.com/ne0gl1tch20/techy-clicker/commit/afd5bca42df6af349527e253b1aa8bea1ca324b3).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6850 · v0.3.0 (2026-12-27)

- Localize React Objectives roadmap labels
- Resource bundle: `1.0.6850`.
- Website: `1.0.0`.
- Source: [`617075f`](https://github.com/ne0gl1tch20/techy-clicker/commit/617075feda71a733e5f1803511481c9ddafe145c).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6839 · v0.3.0 (2026-12-27)

- Scale shared controls, spacing and text tokens together
- Resource bundle: `1.0.6839`.
- Website: `1.0.0`.
- Source: [`9e36a2b`](https://github.com/ne0gl1tch20/techy-clicker/commit/9e36a2bcf01a0875da45747fe1b37e460be88a0d).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6750 · v0.3.0 (2026-12-27)

- test: cover shared page heading order
- Resource bundle: `1.0.6750`.
- Website: `1.0.0`.
- Source: [`654ac67`](https://github.com/ne0gl1tch20/techy-clicker/commit/654ac671a670541a08861c3121d1463077f18a6d).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6748 · v0.3.0 (2026-12-27)

- Fix event calendar launcher stylesheet
- Resource bundle: `1.0.6748`.
- Website: `1.0.0`.
- Source: [`2b7085f`](https://github.com/ne0gl1tch20/techy-clicker/commit/2b7085f7aa15b72ab300057e65fc98daa04783fc).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6738 · v0.3.0 (2026-12-26)

- Fix temporary APK cleanup regression test regexes
- Resource bundle: `1.0.6738`.
- Website: `1.0.0`.
- Source: [`0a10193`](https://github.com/ne0gl1tch20/techy-clicker/commit/0a10193c766640bfdf6b555d23fd407d1aa30f7d).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6733 · v0.3.0 (2026-12-26)

- Fix shell quoting in Web Play version verification
- Resource bundle: `1.0.6733`.
- Website: `1.0.0`.
- Source: [`9913dd9`](https://github.com/ne0gl1tch20/techy-clicker/commit/9913dd9b8e67efdc8cb5420aaeaa955eb091bd5e).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6727 · v0.3.0 (2026-12-26)

- Correct Releases archive regression assertion
- Resource bundle: `1.0.6509`.
- Website: `1.0.0`.
- Source: [`032ecc6`](https://github.com/ne0gl1tch20/techy-clicker/commit/032ecc6aaaed33e604bc62d6acb1069927fe181d).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6718 · v0.3.0 (2026-12-26)

- Make locale loading compatible with Node tests
- Resource bundle: `1.0.6509`.
- Website: `1.0.0`.
- Source: [`af6d714`](https://github.com/ne0gl1tch20/techy-clicker/commit/af6d7141ffc8b9411d335a29706d046a736f5efc).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6692 · v0.3.0 (2026-12-26)

- test(updater): correct semver assertion
- Resource bundle: `1.0.6509`.
- Website: `1.0.0`.
- Source: [`0965d3a`](https://github.com/ne0gl1tch20/techy-clicker/commit/0965d3a6d92e27ae16131442762a3025f1b60fa2).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6688 · v0.3.0 (2026-12-26)

- Keep compact diagnostics labels short and locale-neutral
- Resource bundle: `1.0.6509`.
- Website: `1.0.0`.
- Source: [`b34a555`](https://github.com/ne0gl1tch20/techy-clicker/commit/b34a555e5cd77e106767514193ea6a7fa8e05db9).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6683 · v0.3.0 (2026-12-26)

- Document low-power ambient asset fallback
- Resource bundle: `1.0.6509`.
- Website: `1.0.0`.
- Source: [`4247008`](https://github.com/ne0gl1tch20/techy-clicker/commit/4247008f0d776da11ec4e1d182a2c381b6a11eac).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6553 · v0.3.0 (2026-12-26)

- Log emoji-free animated Dino Run visuals
- Resource bundle: `1.0.6509`.
- Website: `1.0.0`.
- Source: [`ff2f7f6`](https://github.com/ne0gl1tch20/techy-clicker/commit/ff2f7f6a18cf032192fb67c73d2fa791795cc0ec).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6551 · v0.3.0 (2026-12-26)

- Match Dino Run jump animation to gameplay timing
- Resource bundle: `1.0.6509`.
- Website: `1.0.0`.
- Source: [`be782f0`](https://github.com/ne0gl1tch20/techy-clicker/commit/be782f0de5bfdcecf7d80dfb7987640bc69763fe).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6547 · v0.3.0 (2026-12-26)

- Tune Arcade game clear conditions and timers
- Resource bundle: `1.0.6509`.
- Website: `1.0.0`.
- Source: [`cadb980`](https://github.com/ne0gl1tch20/techy-clicker/commit/cadb9800b8f902eec886a32d92c40e7f1a0cc291).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6520 · v0.3.0 (2026-12-26)

- Fix Team tab localization across all locales
- Resource bundle: `1.0.6508`.
- Website: `1.0.0`.
- Source: [`d7b25cf`](https://github.com/ne0gl1tch20/techy-clicker/commit/d7b25cfaa9d628b8fd250e04baf5d02233327df5).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6515 · v0.3.0 (2026-12-26)

- Separate the discovery website from versioned game resources and give each its own version identity.\n\n- Fix the Pages assembly regression test to build its fixture in dist/game/, matching the packaged production layout.\n- Assert the game entry point and assets remain untouched while the root discovery site is assembled.\n
- Resource bundle: `1.0.6508`.
- Website: `1.0.0`.
- Source: [`b6223b5`](https://github.com/ne0gl1tch20/techy-clicker/commit/b6223b513d1dea719dfa0d9467df2220932a5f92).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6503 · v0.3.0 (2026-12-26)

- Polish Nimmy arrival and speech bubbles
- Resource bundle: `1.0.6503`.
- Source: [`f227e81`](https://github.com/ne0gl1tch20/techy-clicker/commit/f227e81136fc5d3e592a1ecb199534902ad505a1).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6489 · v0.3.0 (2026-12-26)

- fix: use localized About section heading
- Resource bundle: `1.0.6489`.
- Source: [`5b913b8`](https://github.com/ne0gl1tch20/techy-clicker/commit/5b913b846ffe77b6dc223b291b8d36cf60cab9b4).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6484 · v0.3.0 (2026-12-26)

- docs: tidy wiki tone changelog entry
- Resource bundle: `1.0.6484`.
- Source: [`a295ecb`](https://github.com/ne0gl1tch20/techy-clicker/commit/a295ecb7cca1afdb797e47eb6a0af4008255e123).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6483 · v0.3.0 (2026-12-26)

- Give the Wiki a friendlier README-style voice, with more conversational explanations and less formal documentation wording.
- Resource bundle: `1.0.6483`.
- Source: [`ae020b5`](https://github.com/ne0gl1tch20/techy-clicker/commit/ae020b5508e8ae795de3e67c0fbdfefbd090f70e).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6474 · v0.3.0 (2026-12-26)

- Add a static discovery hub and searchable wiki for the game, plus a short no-save Try Me preview.
- Resource bundle: `1.0.6474`.
- Source: [`f68994c`](https://github.com/ne0gl1tch20/techy-clicker/commit/f68994c14de908766c2d51d01ea933280b2994c5).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6469 · v0.3.0 (2026-12-26)

- Update beta counter build metadata
- Resource bundle: `1.0.6469`.
- Source: [`f1ccc98`](https://github.com/ne0gl1tch20/techy-clicker/commit/f1ccc986424fcee772b48a8bafa2462428ebd995).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6465 · v0.3.0 (2026-12-26)

- Log Worlds map drag and planet positioning fixes
- Resource bundle: `1.0.6465`.
- Source: [`547d529`](https://github.com/ne0gl1tch20/techy-clicker/commit/547d52954f2ca302fc22f56f8148688fe5183b6c).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6458 · v0.3.0 (2026-12-26)

- Log ornate seasonal and beta event banners
- Resource bundle: `1.0.6458`.
- Source: [`5d405b2`](https://github.com/ne0gl1tch20/techy-clicker/commit/5d405b2be3351abd9cc80fb3a7ec6567b396a6f1).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6454 · v0.3.0 (2026-12-26)

- Move changelog introduction to the top
- Resource bundle: `1.0.6454`.
- Source: [`2c7bc07`](https://github.com/ne0gl1tch20/techy-clicker/commit/2c7bc07f00f059513e8a9d06d19860702136b53a).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6453 · v0.3.0 (2026-12-26)

- Align ambient veil changelog build number
- Resource bundle: `1.0.6453`.
- Source: [`4ac3932`](https://github.com/ne0gl1tch20/techy-clicker/commit/4ac393270f6b51035c82963ac44d192d1df9f5e5).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6448 · v0.3.0 (2026-12-26)

- Log Chapter Quest layout fix
- Resource bundle: `1.0.6448`.
- Source: [`b40b03b`](https://github.com/ne0gl1tch20/techy-clicker/commit/b40b03b8ef9703ef2788c866ed8c387178887f5a).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6446 · v0.3.0 (2026-12-26)

- Respect Reduce Motion in seasonal effects
- Resource bundle: `1.0.6446`.
- Source: [`a9d86cb`](https://github.com/ne0gl1tch20/techy-clicker/commit/a9d86cb3f9cc403e812865367cc64f5e01c5d6a3).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6441 · v0.3.0 (2026-12-26)

- Test full dollar ring before the bounce
- Resource bundle: `1.0.6441`.
- Source: [`477c9be`](https://github.com/ne0gl1tch20/techy-clicker/commit/477c9bef84488885524bc692d7a6899091b93be6).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6426 · v0.3.0 (2026-12-26)

- Fix the Home `# Techy Clicker Changelog

Hey! Here's what's new in each build. I keep the notes focused on the stuff you'll actually notice while playing. Want the deeper technical details? You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Current build identity

- **App version:** 0.3.0
- **Web Play CI build number:** 6426
- **Resource bundle version:** 1.0.6426
- **Build ID:** `web-6426-82ae12c`
- **Channel:** Web
- **Source commit:** [`82ae12c`](https://github.com/ne0gl1tch20/techy-clicker/commit/82ae12cb2a3df4bb8c46805cd3e801d565369f72)
- **CI result:** Web Play build #6426 was published after validation on 2026-12-26.

The app version, CI build number, resource bundle version and source commit are separate identifiers. The resource bundle version follows the Web Play build number; it is not appended to the app version.

**History reviewed:** Older entries are kept as a feature archive because they were not originally recorded with reliable build-number metadata. New Web Play builds are now logged individually below.

## Latest UI and collection updates
- Nudge the TAP TO GENERATE button box 6px downward while keeping it horizontally centered; leave the Pixi processor and particle origin in place.
- Restore tap-burst particles as native PixiJS Graphics objects emitted from the processor center, with a bounded particle count and reduced-motion/settings support.
- Keep the three Home generator purchase cards pinned directly above the bottom navigation, even while the Home screen scrolls.
- Dock the compact Home action line above the three purchase cards as one attached quick-access group, with safe-area spacing and responsive sizing.
- Reserve scroll space below Home content so the fixed quick-access dock never covers tappable content.
- Keep the Home dock hidden on every other page and restore it when navigating back Home.
- Preserve the Home objective shortcut, purchase quantity selector, ALL SYSTEMS action and the `$` Production shortcut.
- Repair the duplicated React screen-view source and keep the production shortcut's click action intact.

## Build history



 shortcut's one-second circular progress so it fills smoothly, resets cleanly, and gives one small bounce at the end of each cycle.
- Add a regression test for the progress stroke and end-of-cycle bounce timing.
- Update reduced-motion Pixi assertions
- Resource bundle: `1.0.6426`.
- Source: [`82ae12c`](https://github.com/ne0gl1tch20/techy-clicker/commit/82ae12cb2a3df4bb8c46805cd3e801d565369f72).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6423 · v0.3.0 (2026-12-26)

- Put the TAP TO GENERATE hitbox dead-center inside the Pixi stage, without a safe-area offset pulling it sideways.
- Bring back real PixiJS tap-burst particles around the processor. They respect the particle toggle and reduced-motion setting, and the burst stays capped during rapid tapping.
- Add regression coverage for stage centering and native Pixi particle emission.
- Resource bundle: `1.0.6423`.
- Source: [`67e04ad`](https://github.com/ne0gl1tch20/techy-clicker/commit/67e04adff58b50ee12b11e8c469e917c3d4cd2c1).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).


## Build #6416 · v0.3.0 (2026-12-25)

- Test safe-area centering for tap target
- Resource bundle: `1.0.6416`.
- Source: [`cfa2cb6`](https://github.com/ne0gl1tch20/techy-clicker/commit/cfa2cb6350d722e4436b00092d069d46807bbe16).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6414 · v0.3.0 (2026-12-25)

- test: correct Home dock markup assertion regex
- Resource bundle: `1.0.6414`.
- Source: [`1a90d7d`](https://github.com/ne0gl1tch20/techy-clicker/commit/1a90d7d30a7347ed74b2b3ecb22904fb5f77f839).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6407 · v0.3.0 (2026-12-26)

- Restore the React screen views module and keep the Home Production shortcut working.
- Resource bundle: `1.0.6407`.
- Source: [`812807f`](https://github.com/ne0gl1tch20/techy-clicker/commit/812807fa0ad62f1302a637db5004d91558e1fcfa).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6384 · v0.3.0 (2026-12-25)

- Remove duplicated React view tail.
- Resource bundle: `1.0.6384`.
- Source: [`5ada7e2`](https://github.com/ne0gl1tch20/techy-clicker/commit/5ada7e21c2a2c877a0134355f3184ef05036100f).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6377 · v0.3.0 (2026-12-25)

- Verify excluded paths are absent from resource ZIP.
- Resource bundle: `1.0.6377`.
- Source: [`b1e1631`](https://github.com/ne0gl1tch20/techy-clicker/commit/b1e1631048db55a20d449e3552330e96bd51cbb2).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6370 · v0.3.0 (2026-12-25)

- Fix escaped New Year apostrophe in Encyclopedia.
- Resource bundle: `1.0.6370`.
- Source: [`add1256`](https://github.com/ne0gl1tch20/techy-clicker/commit/add1256cd56b52f591b97efda316be0c412ff4c3).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).


## Build #6351 · v0.3.0 (2026-12-25)

- test: cover consistent locked Wish card sizing
- Resource bundle: `1.0.6351`.
- Source: [`8637c25`](https://github.com/ne0gl1tch20/techy-clicker/commit/8637c25b9d71cab54ce4bbb91227379ca0b81f91).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6347 · v0.3.0 (2026-12-25)

- test: tighten Wish panel stray-content guard
- Resource bundle: `1.0.6347`.
- Source: [`7cd5f8d`](https://github.com/ne0gl1tch20/techy-clicker/commit/7cd5f8d92acdd3df3f2af54e765709b31ea92374).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6344 · v0.3.0 (2026-12-25)

- Fix Nimmy tutorial panel centering on mobile
- Resource bundle: `1.0.6344`.
- Source: [`556f422`](https://github.com/ne0gl1tch20/techy-clicker/commit/556f422ba107b767812acce7489525ecde0ee950).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Pending Web Play build · v0.3.0 (2026-12-25)
- Make locked and unlocked Wish collection cards share the same minimum sizing and grid-row stretching; remove the locked-only square aspect ratio so mixed rows stay consistent.
- Remove the Teams step from Nimmy's initial walkthrough because Teams unlocks at Save Rank 5; the progress counter now reflects the remaining four steps.
- Add regression tests for mixed locked/unlocked card sizing and the four-step Nimmy walkthrough.

- Remove an accidental `>` character between the Wish pull heading and its explanatory text.
- Add a Wish markup regression test so stray text cannot reappear in that gap.
- Fix Nimmy's tutorial panel drifting off the right edge when its entrance animation overrides the dialog transform.
- Center the panel with opposing viewport insets and automatic margins, independently of animated transforms, while retaining safe-area-aware width limits.
- Add a regression test covering horizontal centering and bounded width so the animation cannot break the mobile layout again.


## Build #6343 · v0.3.0 (2026-12-25)

- Fix newline assertions in changelog tests
- Resource bundle: `1.0.6343`.
- Source: [`8cd9973`](https://github.com/ne0gl1tch20/techy-clicker/commit/8cd99732b3d6c12545b75ca020297eae1003a715).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Pending Web Play build · v0.3.0 (2026-12-25)

- Fix Web Play build-history stamping so older changelog files without an insertion marker are handled automatically.
- Add regression coverage for missing markers, fallback history headings and duplicate build entries.
- Fix history-marker insertion spacing so archived build headings stay in the right place.
- Normalize Windows and Unix line endings before stamping, keep only one history marker, and reject malformed build numbers.
- Expand regression coverage for CRLF files, duplicate markers and unsafe build-number input.
- Keep Save Rank reward reveals inside the phone viewport and make long reward lists scroll independently while CONTINUE stays visible.
- Remove the redundant rank-range summary and explanatory EXP-overflow paragraph; keep the animated SR counter and individual reward reveals.
- Add regression coverage for bounded popup layout, scrollable rewards and the simplified reveal content.
## Build #6324 · v0.3.0 (2026-12-25)

- Fix Wish controls wrapper markup
- Resource bundle: `1.0.6324`.
- Source: [`9a1d775`](https://github.com/ne0gl1tch20/techy-clicker/commit/9a1d775c75749a3902a14b07b393bd26ebf58ab9).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6320 · v0.3.0 (2026-12-25)

- test: inspect full Wish screen animation keyframes
- Resource bundle: `1.0.6320`.
- Source: [`1a46fc7`](https://github.com/ne0gl1tch20/techy-clicker/commit/1a46fc7f9121889adbb1767a5b598022ed901441).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6316 · v0.3.0 (2026-12-25)

- style: document shared SVG event banner styling
- Resource bundle: `1.0.6316`.
- Source: [`3a68a59`](https://github.com/ne0gl1tch20/techy-clicker/commit/3a68a59d145bc032ec3f856a2b1daecf27b0cf51).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6309 · v0.3.0 (2026-12-25)

- Fix PixiJS banner scale regression assertion
- Resource bundle: `1.0.6309`.
- Source: [`880b2b7`](https://github.com/ne0gl1tch20/techy-clicker/commit/880b2b7cc133d17441e50b6a3c84fc3847dac4ca).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6296 · v0.3.0 (2026-12-25)

- Fix archived event regression test syntax
- Resource bundle: `1.0.6296`.
- Source: [`dd66b38`](https://github.com/ne0gl1tch20/techy-clicker/commit/dd66b383d16f9cd7a4e52d1020a736e6f0474e7d).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Pending Web Play build · v0.3.0 (2026-12-25)

- Make archived event cards follow the live Events card layout, with a full-width themed banner above the event details and reward history.\n- Fix the archived-card regression test to use a literal source check for its heading wrapper, avoiding an over-escaped regex syntax error.

## Pending Web Play build · v0.3.0 (2026-12-25)

- Keep Wish ×1 and Wish ×10 in a smaller fixed bottom bar with compact labels and icons, clear of the bottom navigation and device safe area.
- Render unowned character collection entries as simple question-mark cards without revealing their portrait, name, role, rarity, description, perk or collection details.
- Add regression coverage for the fixed Wish controls and detail-free locked cards.


## Build #6288 · v0.3.0 (2026-12-25)

- Fix Web Play changelog push race
- Resource bundle: `1.0.6288`.
- Source: [`3269b3c`](https://github.com/ne0gl1tch20/techy-clicker/commit/3269b3c79781db1f00bfe3107d3d32986f2409d9).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Pending Web Play build · v0.3.0 (2026-12-25)
- Make the automatic Web Play build record retry against the latest `main` when concurrent commits race with its push.
- Remove the redundant Dev Menu event description; the event controls already explain themselves.
- Fix the localization audit to decode apostrophes and common HTML entities before checking visible interface phrases against all locale dictionaries.
- Reuse the complete existing translated Wish cost-and-base-rate sentence in the pull panel, fixing the missing English dictionary phrase without adding another locale key.
- Update the Wish Shop regression test to require that complete shared dictionary sentence.
- Reuse the complete existing translated Wish pity-guarantee sentence so the visible copy matches the English dictionary key shared by all 23 locale packs.
- Extend the Wish Shop regression test to prevent shortened guarantee copy from returning.

- Add four new calendar celebrations: Lunar New Year, Earth Day, World Music Day and Friendship Festival, each with its own two-chapter story and keepsakes.
- Give seasonal, beta and archived event cards a shared PixiJS banner renderer with themed scenery and gentle animated details.
- Keep banners static when reduced motion is enabled, and clean up the Pixi renderer when cards leave the screen.
- Add automatic dates and Dev Menu preview options for all four new celebrations.
- Fix the February calendar test to cover Lunar New Year from February 17–23 and the Winter fallback from February 24.
- Keep Wish costs on existing translated dictionary keys instead of adding a new hardcoded sentence that every locale would need to duplicate.
- Update the Wish Shop regression check to match the current compact banner footer rather than retired feature-strip markup.
- Strengthen the regression checks around special-date boundaries and localized Wish cost labels.
- Translate the new event names and promotional descriptions across all 23 supported locales.
- Fix the new story-pack object syntax and update the banner regression test to match the PixiJS implementation.
- Resource bundle/build number: pending CI.

## Pending Web Play build · v0.3.0 (2026-12-25)

- Shrink the Wish banner so more of the page fits on screen.
- Combine rarity rates and pity progress into one compact status card.
- Remove repeated signal labels and duplicate pull explanations.
- Keep Wish ×1 and Wish ×10 as compact, icon-led buttons above the bottom navigation.
- Source: [`ba993c6`](https://github.com/ne0gl1tch20/techy-clicker/commit/ba993c6ddc57793b4527c2f2187e3506af45bddb).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).



## Build #6212 · v0.3.0 (2026-12-25)

- Document premium Wish Shop in player changelog
- Resource bundle: `1.0.6212`.
- Source: [`1fa33ec`](https://github.com/ne0gl1tch20/techy-clicker/commit/1fa33ec9592dd67096c08219352f505ba041656f).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6211 · v0.3.0 (2026-12-25)

- Give the Wish page a full premium makeover: cinematic starfield banner, layered orbital crystal artwork, framed signal identity and a much clearer visual hierarchy.
- Add guarantee highlight cards, a rarity-rate breakdown with expandable details, separate 5★ and 4★ guarantee trackers with live progress bars, and a clearer all-time Wish counter.
- Give single and ten-pull actions compact Gem/star icons, stronger button feedback and clearer cost labels.
- Keep the page responsive on narrow phones, offline-friendly, accessible and respectful of reduced motion.
- Keep the existing 1% / 9% / 90% rates, 50 / 10 pity limits, live Wish counters, pull costs and handlers intact. No economy or save-data rules changed.
- Reuse existing localized copy across all 23 supported locales, without adding English fallback phrases.
- Resource bundle: `1.0.6211`.
- Source: [`676c210`](https://github.com/ne0gl1tch20/techy-clicker/commit/676c2104565f628839981fc028eccbbc16954eee).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).


## Build #6177 · v0.3.0 (2026-12-25)

- fix: scope Wish tab keyboard navigation
- Resource bundle: `1.0.6177`.
- Source: [`82ccff2`](https://github.com/ne0gl1tch20/techy-clicker/commit/82ccff22bf555285752cf1c2d6eec99c3d2196e0).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6176 · v0.3.0 (2026-12-25)

- Give Wish and Cards their own compact, illustrated tabs.
- Keep Wish pulls and character collection filters in focused pages.
- Add the Cards label across all 23 supported locales.
- Resource bundle: `1.0.6176`.


## Build #6175 · v0.3.0 (2026-12-25)

- Test static tap gain feedback in reduced motion
- Resource bundle: `1.0.6175`.
- Source: [`cb3a78a`](https://github.com/ne0gl1tch20/techy-clicker/commit/cb3a78a4932e93e1a1a7f5777ef9b4ee22571402).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6171 · v0.3.0 (2026-12-25)

- Test stationary planet selection
- Resource bundle: `1.0.6171`.
- Source: [`e3da26b`](https://github.com/ne0gl1tch20/techy-clicker/commit/e3da26bc415395252de8d888f860ab2c09b33fe7).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6169 · v0.3.0 (2026-12-25)

- Use localized background music mute label
- Resource bundle: `1.0.6169`.
- Source: [`ef8d8d4`](https://github.com/ne0gl1tch20/techy-clicker/commit/ef8d8d49d2dcd5e5b9f0120bda768935b0d1970a).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6162 · v0.3.0 (2026-12-25)

- Fix world map selection CSS test selectors
- Resource bundle: `1.0.6162`.
- Source: [`8b8853b`](https://github.com/ne0gl1tch20/techy-clicker/commit/8b8853b926682ed59be067f652325bf1bb516f63).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6147 · v0.3.0 (2026-12-25)

- Test AMOLED sky refresh ordering
- Resource bundle: `1.0.6147`.
- Source: [`55030eb`](https://github.com/ne0gl1tch20/techy-clicker/commit/55030ebd7ff95e51ed0286ea3817ec8cf42337f6).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6145 · v0.3.0 (2026-12-25)

- test: align upgrade assertions with shared tap card updater
- Resource bundle: `1.0.6145`.
- Source: [`9203c1b`](https://github.com/ne0gl1tch20/techy-clicker/commit/9203c1ba84edb9c0384ff38bd15ba917cedbf14c).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6141 · v0.3.0 (2026-12-25)

- test: assert stable rounded counter fit
- Resource bundle: `1.0.6141`.
- Source: [`f176099`](https://github.com/ne0gl1tch20/techy-clicker/commit/f176099561573aa99d94b95b244b1da80a491277).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6133 · v0.3.0 (2026-12-25)

- fix: stage only existing build changelog files
- Resource bundle: `1.0.6133`.
- Source: [`78cf13f`](https://github.com/ne0gl1tch20/techy-clicker/commit/78cf13f25ac98c26c0969ffcfb2532e4e1290e97).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6123 · v0.3.0 (2026-12-25)

- Cinematic Save Rank progression: ranks count up one by one with slowing transitions, earned perks and SR 5 Wish, Teams, Events and Worlds access unlock with animated lock reveals, and Wish summaries put obtained characters first.
- Resource bundle: `1.0.6123`.
- Source: [`6630e62`](https://github.com/ne0gl1tch20/techy-clicker/commit/6630e62cabdb4d670bc4b6e71e896c75fa1c9bc4).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6119 · v0.3.0 (2026-12-25)

- Use direct changelog link assertions in tests
- Resource bundle: `1.0.6119`.
- Source: [`5fb14d4`](https://github.com/ne0gl1tch20/techy-clicker/commit/5fb14d40b92fbec73484a2a276ea3bb0c1567126).
- You can view more in [the commits](https://github.com/ne0gl1tch20/techy-clicker/commits/main).

## Build #6089 · v0.3.0 (December 24-25, 2026)

### Seasonal stories, calendar events and annual greetings
- Added dedicated Valentine, Easter and anniversary seasonal story chapters, unique event artwork and varied quest objectives instead of repeating the same tapping task.
- Seasonal story rewards grant points to the currently active world, and the wallet refreshes after rewards are claimed.
- Added once-yearly holiday greetings for major calendar dates, with persisted greeting state and localized greeting copy across the supported 23 locales.
- Expanded seasonal story translations for the existing New Year, spring, summer, autumn and Halloween story sets. Added locale-coverage checks so untranslated story prose is not silently counted as a completed translation.

### Returning-player startup and interaction feedback
- Returning players with an existing save now skip first-run setup. The setup screen waits for save detection, preventing a first-launch flash while existing progress is checked.
- Added consistent delegated click feedback across interactive controls and buttons, with reduced-motion support.
- Improved tap particles, dialog transitions and tap feedback timing without forcing synchronous layout or excessive save writes.
- Added accelerating hold-to-buy for generators and upgrades, including mobile pointer-capture fixes, clean release handling and debounced persistence.
- Added progressive purchase-pitch audio, generator oscillator pitch glide, Wish impact audio synchronization and Prestige purchase feedback. Reduced-motion behavior is respected.

### Worlds, Prestige and progression
- Expanded the multi-world unlock requirements and added an expandable Prestige roadmap with per-world requirements, progress states and a coming-soon destination.
- Added a starry galaxy backdrop to the planetary Worlds map, clearer selected-planet presentation and improved travel return behavior.
- Successful Prestige now returns the player to Home.
- Added the Save Rank 5 Wish and Teams unlock, with lock indicators hidden after the corresponding feature is unlocked.
- Improved world-specific currency icons and live currency presentation.

### Shop, economy and performance
- Added accurate per-generator production previews and refreshed generator, tap and Core upgrade affordability when entering the Shop.
- Kept generator and upgrade prices visible when purchases are unavailable, and improved BigInt-safe price calculations.
- Made MAX affordability refresh constant-time and reduced unnecessary markup replacement during live wallet updates.
- Kept tap strength and generator purchase calculations precise at very large values.
- Honored the automatic app-update preference during startup and updater checks.

### Visual systems, assets and native preferences
- Unified current game artwork under the public asset directory and centralized runtime asset paths.
- Refined ambient world depth, seasonal sky palettes, Wish cinematics and the 3D ping-pong preview while retaining mobile-conscious rendering and reduced-motion paths.
- Added crash-safe native JSON preferences using atomic file writes and removed the unused AppPreferences plugin.
- Added regression coverage for seasonal progression, returning-player startup, interaction feedback, world requirements, shop refresh behavior and native preference persistence.

---

## Older feature notes (before per-build logging)

The notes below preserve earlier project history. New builds get their own numbered entry above.

## Core Keeper early-exit handling
- Reaching the exit before collecting both energy cores no longer fails the run. The exit activates only after both cores are collected, allowing valid routes that pass through it early.
- Added a regression test for crossing the exit, collecting both cores and returning to complete the stage.

## Core Keeper procedural stage puzzles
- Replaced the repeated fixed maze with seeded, stage-specific layouts. Wall placement, both core locations and the exit route vary across stages.
- Generated mazes are checked for a valid route through both cores to the exit, with a small move allowance for player navigation.
- Added rotating puzzle labels (Switchback, Crossroads, Core Circuit and Vault Maze) and displayed the current puzzle identity in the game.
- Replaying a stage recreates its same layout. Added regression coverage across all 20 stages for deterministic layouts, route solvability and wall collision.

## Ten-game Three.js Arcade visual overhaul
- Added a lazy-loaded Three.js scene for all ten minigames, with distinct crystal, holographic number, reactor, memory-grid, falling-crystal, circuit, factory, signal, data-sorting and maze environments.
- Kept all gameplay rules, scoring, medals, rewards, touch controls and save records in the existing JavaScript/DOM game systems; Three.js is a decorative rendering layer only.
- Added mobile-conscious low-power rendering, a capped pixel ratio, responsive resizing, reduced-motion support, background-tab pause and WebGL resource cleanup on exit.
- Added a CSS fallback when WebGL is unavailable and a regression test covering all ten scene themes.

## Three-dimensional ping pong Easter egg
- Added a lazy-loaded, fully playable Three.js ping pong match from About → App version → Preview 3D Ping Pong.
- Includes a detailed 3D table and arena, draggable player paddle, rival AI, ball/table/net collision, scoring, pause/resume and first-to-seven matches.
- Optimized for mobile with capped pixel ratio, low-power rendering, responsive camera framing and background pause. No player save data is changed.

## Save Rank vertical progression roadmap
- Replaced the flat milestone list with a vertically connected, scrollable rank path showing earned, current, next and future ranks.
- Added selectable milestone details with permanent perk states, locked previews, Candy/Cosmic World previews at SR 10 and SR 20, and current-rank EXP progress. Actual world access continues to use the existing per-world Prestige requirements.
- Added restrained node/detail entrance animations and disabled roadmap motion when the in-game reduced-motion setting or the device preference requests it.
- Kept progression read-only: selecting roadmap nodes never grants EXP or unlocks, and the roadmap reads the active save's current Save Rank.

## Planetary roadmap, rocket travel and Wish cinematic polish
- Rebuilt Worlds as a zoomable and pannable 2D planetary roadmap with bounded camera movement, locked/unlocked planet states, contextual details and direct travel actions.
- Added a skippable 8-second Three.js rocket journey between unlocked planets, with origin/destination planet detail, engine effects, starfield travel and layered launch/cruise/arrival audio. Successful travel returns to the Home screen.
- Added a reduced-motion path and direct handoff when ambient 3D backgrounds are disabled. World unlock checks remain based on the existing Prestige-in-source-world rules.
- Enriched the 3D Wish reveal with orbiting planetary shards, an expanding energy portal and layered charge, portal, approach, impact, reveal and summary audio.

## Mobile idle-performance and Settings icon polish
- Added a 12-second inactivity pause for the Three.js ambient scene. Static scenes render only when needed and resume animation on user interaction.
- Capped the PixiJS stage ticker at 30 FPS and stop it after 12 seconds without interaction; it resumes when the player interacts.
- Reduced idle game-loop ticks from 4 Hz to 1 Hz and throttled live DOM refreshes to once per second while idle. Passive production and periodic autosave remain enabled.
- Added semantic icons to the Notifications and Data & System Settings headings and resource-management actions.

## Wish reveal final-card controls
- On the tenth card of a ten-pull, remove the header Skip action and hide Skip Reveal.
- Leave only the View Summary button on the final wish card. Earlier cards retain Skip Reveal.

## Handcrafted 3D environments across the app
- Expanded the ambient scene system beyond Save Rank: Shop, Team, Worlds, Achievements, Statistics, Wishes, Events, Mailbox, More, Settings, Profile, Save Slots, Music, Arcade, Changelog, About, Licenses and Developer now receive layered architectural backdrops.
- Added grounded floor planes, rear architecture, recessed display bays, side framing, overhead structure and page-specific set pieces such as market awnings, studio partitions, world gates, trophy galleries, control walls, festival lanterns, post counters, vault doors, arcade cabinets and library stacks.
- Kept Save Rank's Techy, Candy and Cosmic environments individually composed and untouched. Only the active page's scene remains visible.
- Reuses shared geometry and materials, keeps ambient motion subtle, and retains the existing low-power renderer, reduced-motion handling and 65% UI overlay with 24px blur.

## Ambient 3D overlay and curated meshes
- Increased the middle plane to 65% opacity with a 24px backdrop blur between the Three.js canvas and the 2D interface, reducing background distraction while keeping the 3D scene visible.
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

## Independent world economies
- Techy World, Candy World and Cosmic World now have separate balances: Tech Points, Candy Points and Cosmic Points.
- Each world keeps its own generator counts, tap strength and tap-upgrade progression. First-time visits to Candy and Cosmic start at zero; returning restores that world's saved economy.
- Save Rank, Gems, team progression, Prestige and permanent Core/Gem upgrades remain global.
- Existing shared-economy saves preserve their current progress in Techy World and start alternate worlds fresh.
- Migrated saves to schema version 14 and added world-switching and migration regression tests.


## Unified Save Rank progression
- Retired Save Slot Level as a separate progression system. Save Rank is now the single progression level and the only EXP pool.
- Moved the former Save Slot permanent bonuses into Save Rank milestones, preserving their original unlock ranks.
- Migrated existing saves to schema version 13. Legacy slot progress is merged into Save Rank without double-counting duplicated EXP, and newly gained ranks receive one consolidated reveal.
- The Save Rank screen and level-up popup now show one progression track, one reward list and one Continue action.
- Save slots remain available for creating, switching, backing up and restoring separate saves.
- Added regression coverage for migration, perk retention, multi-rank jumps and single-track EXP awards..

## Fixed-point incremental production
- Replaced floating-point production accrual with 9-decimal fixed-point BigInt rates and a persisted sub-point carry.
- Generator production, team automation, prestige/core/Gem/slot multipliers, seasonal tick multipliers and offline earnings now use the same fixed-point calculation.
- Large TP-per-second values are displayed from the authoritative scaled rate rather than a Number approximation.
- Migrated legacy fractional passive progress into the new carry and bumped the save schema to version 12.
- Fixed save validation so decimal-string Tech Point balances are validated independently of generator arrays.
- Added regression coverage for rates above Number.MAX_SAFE_INTEGER, fractional accumulation and legacy fractional-progress migration.

## Arbitrary-precision currency migration
- Added BigInt-backed exact arithmetic for Tech Points and Gems, with decimal-string values used when balances exceed JavaScript's safe integer range.
- Updated tapping, passive balance accrual, offline rewards, generators, tap upgrades, Wishes, Gem shop purchases, team hiring and promotions to preserve large balances.
- Updated mailbox reward storage and bulk claiming, achievement grants, developer currency commands, save normalization, save validation and the Dev JSON editor.
- Updated currency formatting and the TP counter so large balances display without converting them through Number.
- Bumped the save schema to version 12. Existing saves migrate their fractional passive progress into a persisted fixed-point carry.
- Production rates now use 9-decimal fixed-point BigInt arithmetic. Active ticks and offline earnings share the same exact carry, so fractional production is not lost and huge rates do not pass through Number.
- Added regression tests for large balances, spending, save migration, team purchases and mailbox bulk claims.

## Progression and achievement follow-up
- Audited Gem grant paths: daily rewards, mailbox rewards, minigame rewards, achievement claims and developer grants use the shared lifetime-aware grant helper; Wish and shop spending remain deductions only.
- Added five progression achievements for 5/10 Prestiges and Save Rank 5/10/20, bringing the catalog from 46 to 51.
- Improved the achievement attention cue so it names the exact ready achievement and displays both reward amounts before the player claims it.
- Added regression coverage for progression thresholds, reward claims and the expanded achievement catalog.

## Lifetime Gem earnings
- Added a centralized, safe Gem grant service and a persisted `lifetimeGemsEarned` statistic. Daily rewards, achievement claims, mailbox claims and minigame rewards now update the same counter; purchases and Wishes do not.
- Added four lifetime Gem milestones at 100, 500, 2,000 and 10,000 Gems, each with one-time Gems and Save Rank EXP rewards.
- Added the statistic to the Stats overview and localized its label and achievement metric across all 23 locales.
- Bumped the save schema to version 10. Existing wallet balances are preserved; old saves start the new lifetime counter at zero because spent historical Gems cannot be reconstructed reliably.
- Added regression coverage for grant limits, migration behavior, achievement progress and reward claims.


## Achievement expansion
- Added 32 long-term milestones across Clicking, Earnings, Production, Upgrades, Team, Wishes, Collection and Challenges, bringing the achievement catalog to 42.
- Milestones read existing saved counters and arcade completion records; no new save fields or migrations are required. Every reward remains an explicit, one-time Gems + Save Rank EXP claim.
- Expanded five-star collection tracking to the full character database and added regression coverage for milestone progress, stable IDs and atomic claims.

## Achievement localization
- Localized Wish-related achievement titles and descriptions across all 23 language dictionaries, and routed all achievement names and descriptions through the translation runtime.
- Added regression coverage to ensure every shipped locale has real translations for all Wish achievement copy.

## Recent additions and follow-up fixes
- Enabled Android edge-to-edge status-bar rendering so the game top bar extends behind system icons, respects the top safe-area inset and follows the active world's theme color.
- Serialized native Android resource installations so a timed-out or retried request cannot overwrite the same archive/staging paths concurrently; failed installs now remove partial download archives. Added native updater regression coverage.
- Hardened Save Rank and Save Slot save normalization against non-finite and unsafe numeric values, preventing corrupted progression counters and daily ledgers from propagating into live state; added regression coverage.
- Paused Crystal Breaker’s falling-crystal loop while the document is hidden, preventing background time from silently advancing the minigame.
- Fixed arcade medal accuracy: mistakes in Gem Rush, Number Sprint, Reaction Strike, Memory Grid and Crystal Breaker now count toward medal grading, including missed falling crystals and false starts. Added regression coverage for shared mistake counting.
- Added a Three.js ambient world behind the existing 2D game interface, with an animated sky, stars and seasonal atmosphere.
- Added day/night control for the ambient scene, including phone-local time sync and a manually selected time.
- Added a staged game-engine preparation step to both the first-launch bootstrap and the in-app resource updater. After download and integrity verification, the staged bundle is opened in an isolated frame to load JavaScript modules and warm up WebGL shaders where supported, then resources are activated and the main game is opened.
- Improved resource cleanup so the active bundle, rollback bundle and newest previous game bundle are protected from accidental removal.
- Replaced the browser prompt used for Base64 save imports with a scrollable, mobile-friendly import dialog and clearer confirmation controls.
- Added standalone seasonal SVG artwork and anchored seasonal decorations to their individual cards and surfaces.
- Added regression coverage for seasonal decoration positioning, save-import dialog behavior, resource retention and the staged update flow.
- Fixed beta milestone reward delivery so the Events-ready notice and its claimable Mailbox reward use separate deduplication keys; claiming a milestone no longer suppresses its reward letter.
- Separated seasonal production scaling from real active-playtime accounting, keeping the seasonal 10% bonus on passive production without accelerating Save Rank active-time EXP.
- Extended locale packs with the ambient-world settings and time-source labels.

## Additional gameplay, presentation and system work from the full history

### Gameplay, worlds and progression
- Added the Mailbox as a dedicated destination for player-facing messages, with localized navigation, unread-state indicators and a cleaner reward-claim experience.
- Added character Wishes with cinematic reveal sequences, tappable result cards, procedural audio, reduced-motion handling and a shared character roster.
- Documented the Wish economy: 160 Gems per pull, 1% five-star / 9% four-star / 90% three-star base rates, a 50-pull five-star pity limit, a ten-pull four-star guarantee, rarity-based duplicate fragments and character upgrades capped at level 10.
- Added owned Wish characters as optional team recruits alongside the six legacy employees, with up to eight hiring slots, employee levels capped at 20, saved Chill-slot rehires and combined team/character production perks.
- Set permanent world unlock milestones at Save Rank 1, 10 and 20; each Prestige adds a global 50% production multiplier while preserving unlocked worlds and the selected world.
- Expanded the character roster with three original starter characters and additional Wish recruits, while preserving existing employee data and starter ownership across save compatibility paths.
- Added Save Rank progression, earned EXP, manual achievement rewards, rank-up reveals and world-unlock progression.
- Added permanent world access, teleport navigation, distinct world themes and global Prestige bonuses.
- Clarified the Prestige reset boundary: current-run Tech Points, tap strength, tap-upgrade levels, generator ownership and fractional passive progress reset, while lifetime history, Cores, permanent upgrades, team progression, collection and world progression remain.
- Added wall-clock offline earnings based on the saved production rate, capped at eight hours per absence, with lifetime totals and achievement progress updated on return.
- Added Save Rank EXP from active playtime in five-minute intervals, plus daily action caps and unique reward keys to limit repeatable progression.
- Added Candy and Cosmic world themes and improved the full-screen portrait Wish cinematic.

### Seasonal presentation, sound and interface
- Added full-screen winter snowfall and layered snow caps across supported game surfaces, with seasonal artwork, more natural particle motion and reduced-motion handling.
- Improved the Tech Point counter so it animates toward the latest balance in either direction and retargets from live HUD updates rather than jumping between stale values.
- Increased procedural sound-effect output for clearer playback in noisy environments and added a dedicated Web Audio soundscape and hexadecimal sound audition controls.
- Added bundled variable fonts with offline fallbacks, removing the runtime dependency on externally hosted Google Fonts.
- Added team roster expand/collapse controls and grid/list presentation, plus layout and mobile interaction refinements.
- Added UI and animation test launchers and an isolated first-launch UI preview for developer testing.

### Save integrity and recovery
- Hardened save-slot creation, duplication, switching, import, restore, reset and deletion with atomic IndexedDB transactions and rollback handling.
- Added per-slot revisions and cross-tab conflict protection so stale tabs cannot overwrite newer progress.
- Added portable FNV-1a save checksums for accidental corruption detection (not cryptographic authenticity), backup integrity states, backup import/export/deletion controls and indexed backup lookup.
- Added strict live-save validation while retaining safe normalization for compatible legacy saves.
- Added forward-compatibility guards for future-version saves and backups, preventing older app versions from overwriting or destructively resetting data they cannot understand.
- Added bounded metadata normalization, identifier validation, safe revision arithmetic and payload-size limits for imported files and Base64 text.
- Improved recovery of corrupted or stale active-slot pointers and preservation of distinct legacy progress during migration and reset.

### Launcher, developer tools and resource management
- Separated the download-only Android bootstrap from the actual game setup. The bootstrap handles resource delivery and verification, then hands off to a three-step in-game first-launch flow for profile creation, save-slot setup and starting the game.
- Persisted the launcher profile in native Android storage so it can be restored independently of the downloaded web bundle and browser storage. Native profile restoration is kept non-blocking during startup.
- Added a destructive **Delete downloaded game resources** action for returning to the lightweight bootstrap. It removes downloaded OTA bundles and updater routing metadata, preserves IndexedDB saves and launcher preferences, then closes the Android app so the next launch starts from bootstrap.
- Added Base64 text save export and import alongside file-based save transfers, including UTF-8 encoding, whitespace normalization and validation of malformed input.
- Added a resource-storage manager that reports downloaded bundle usage and supports safe cleanup of outdated resource versions while retaining active and rollback resources.
- Added a developer Files section with local file browsing, HTML editing and Android shared-folder export.
- Improved the compact first-launch download screen, confirmation flow, progress reporting, bundled typography and actionable startup recovery dialogs.
- Made optional native profile restoration non-blocking so Android storage cleanup or a delayed native callback cannot hold the first-launch setup hostage.
- Refactored the game runtime, navigation, settings, notifications, events, team, shop, audio and rendering code into focused modules while preserving the existing game behavior.
- Added local audio metadata parsing and improved playback queue, shuffle, Android audio-focus and background-resume handling.

## Interface localization coverage
- Expanded the English source dictionary with additional static interface labels, accessibility text, game data, minigame descriptions, team roles, seasonal event copy, dynamic dialogs and update-status messages.
- Added every English dictionary key to all 23 locale packs so interface lookup has consistent key coverage and can no longer silently omit entries.
- Untranslated entries are retained as explicit English fallbacks and counted separately by localization coverage diagnostics. This is key coverage, not a claim that all 23 translations are finished.
- Tightened localization tests to require every dictionary key in every locale pack.

## Localization audit accuracy
- Localization coverage now distinguishes genuinely translated entries from strings that silently fall back to English.
- Coverage diagnostics report missing keys and English-identical fallback entries separately, preventing incomplete locale packs from appearing fully translated.

**History reviewed:** 2,593 commits on main in the audited history snapshot, retrieved in 100-commit pages (the final page contained 93). The changelog scope begins at the Capacitor + PixiJS foundation commit (483e088330) and excludes Rust-only implementation and build commits. Related implementation commits, tests and follow-up fixes are grouped by feature so the player-facing changes are readable.

## 0.3.0 · Team, seasons and expanded progression

### Event banner regression-test cleanup
- Fix the PixiJS scale assertion so the responsive banner regression test matches the actual `scene.scale.set(scale)` source.
- Updated archive and shared-renderer checks to match saved-theme resolution and the current PixiJS 8 teardown call.
- Kept the checks focused on the real renderer import, archive theme mapping, responsive sizing and cleanup behavior.

### Wish controls and seasonal banner stability
- Anchored the compact Wish ×1 and ×10 buttons to the phone viewport with safe-area spacing, so they no longer travel inside the scrolling Wish panel.
- Fixed banner fitting on narrow screens, resolved archive artwork from saved event themes, and hardened PixiJS 8 teardown plus off-screen ticker pausing for safer event navigation.
- Added regression coverage for fixed Wish controls, archive theme mapping, banner sizing, visibility pausing and PixiJS lifecycle cleanup.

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
- Hardened native bundle installation with an approved HTTPS GitHub Pages host/path, SHA-256 verification, archive and extracted-size limits, ZIP path-traversal rejection, required entry-point and local-asset validation, and staged activation.
- Added pre-WebView recovery for incomplete active bundles and automatic rollback to the previous usable bundle when the updated game fails to reach its ready state.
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
| **Resource version** | Version of the downloadable HTML/CSS/JS game bundle | Independent SemVer stored in `web/game-version.json`; bump it only when game resources change. The game lives under `/game/` and does not inherit website version changes. |
| **Website version** | Version of the discovery hub and wiki | Independent SemVer stored in `web/site-version.json`; bump it only for website changes. Website files live at the Pages root and never share the game's resource manifest. |

A release changes the app version only when the product release changes. Every CI run gets its own build number and commit SHA, even when the app version stays the same. A Web Play update does not imply that a new Android APK was built.

## Source history

- [Complete commit history on main](https://github.com/ne0gl1tch20/techy-clicker/commits/main)
- [Capacitor + PixiJS foundation commit](https://github.com/ne0gl1tch20/techy-clicker/commit/483e088330)

## Arcade scene architecture correction
- Moved the ten game-specific Three.js environments into `web/src/minigames/`, with one scene module per minigame and shared geometry helpers.
- Minigames now mount their scene groups into the already-running ambient Three.js world. Switching from the ambient background to a minigame reuses the existing WebGL renderer and context instead of creating a second renderer or canvas; gameplay controls and scoring remain DOM/JavaScript-driven.
- Added regression coverage for all ten scene modules and the shared-renderer handoff.

## Settings background toggle cleanup
- Removed the duplicate “Disable 3D backgrounds” switch from Ambient World settings. The existing “3D background scene” toggle is now the single player-facing control for ambient backgrounds.
- Kept compatibility with previously saved `ambientBackgroundDisabled` preferences so existing players do not unexpectedly re-enable backgrounds after updating. Wish reveal cinematics remain independent.


## Responsive input and gameplay performance
- Tap handling now updates the live HUD immediately instead of rebuilding every game panel on each tap; full rendering remains for achievement unlocks.
- Tap saves are debounced during rapid input and are flushed by periodic, lifecycle and other immediate save operations.
- Removed pointer-activity timer resets that could postpone simulation ticks and drop passive-production time during continuous tapping.
- MAX purchase buttons now check whether at least one unit is affordable instead of looping through 10,000 purchase candidates on every live HUD refresh.
- Added regression coverage for immediate tap rendering, debounced saves and uninterrupted simulation scheduling.
