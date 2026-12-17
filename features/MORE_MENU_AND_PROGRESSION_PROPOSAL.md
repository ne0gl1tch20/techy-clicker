# More Menu & Long-Term Progression Proposal

**Status:** Proposal only  
**Target branch:** `main`  
**Scope:** More menu, Wishes, character collection, Achievements, Stats redesign, Prestige, Save Rank, localization

This document records the proposed feature direction. It is not an implementation specification with finalized balance values. Exact costs, unlock ranks, reward amounts, odds, and progression curves should be tuned during design and testing.

## 1. More Menu

Expand the More menu into a home for secondary progression systems. Proposed destinations:

- **Team:** Manage the player's active team, recruitable characters, team slots, and team-related upgrades.
- **Wishes:** Spend Gems to obtain collectible characters.
- **Achievements:** Track categorized milestones and claim their rewards.
- **Stats:** View gameplay statistics in a redesigned dedicated interface.
- **Prestige / Prestige Perks:** Show permanent prestige progression and unlocked bonuses when the system becomes available.
- Additional systems may appear as the player's Save Rank increases.

Locked destinations should communicate their unlock requirement instead of appearing broken or inaccessible.

### Attention indicators in navigation and More

- When Achievements has at least one item requiring player attention, show a small, clearly visible **red circular (!) indicator** on the **More item in the main navigation bar**, so the player can see the notification without opening More first.
- The More bottom-navigation indicator must stay visible while any qualifying achievement attention remains, and clear when all relevant achievement items have been handled. Its state must be derived from the selected save's persisted achievement state, not a temporary UI flag.
- If the game has new Events content that the player has not read or acknowledged, show the same **red circular (!) indicator** on the Events destination card inside More. Clear it only after the player has opened and read/acknowledged the new event content according to the event's read-state rules. Merely opening the Events list must not clear the indicator if unread event details remain.
- Track event read/acknowledgement state reliably across navigation, reloads, and app restarts. The current app places Events inside More rather than in the bottom navigation, so its indicator belongs on the Events destination card unless a separate navigation redesign adds an Events tab. Newly published event content should become unread for the player; already-read events must not repeatedly trigger the indicator.
- Keep navigation indicators accessible with descriptive labels such as "Achievements need attention" and "Unread new events". Do not rely on red color alone. Respect small-screen layouts and avoid covering navigation labels or controls.

### Claimable-reward indicators in More

- When a destination inside More contains something the player can actively claim, show a small, clearly visible **red circular (!) indicator** on that destination's card.
- Show the indicator on the Achievements card whenever at least one achievement reward is ready to claim. It must appear immediately when a new achievement becomes claimable and clear when all achievement rewards have been claimed.
- Apply the same indicator pattern to other More cards only when that destination actually has a claimable reward or equivalent player action waiting. Do not show it for ordinary progress, locked content, unclaimed-but-incomplete milestones, or informational updates.
- Keep the indicator visible and consistent across navigation, reloads, and save-slot changes. Its state must be derived from the selected save's persisted claim status, not a temporary UI flag.
- Make the indicator accessible with a descriptive label such as "Reward ready to claim"; do not rely on red color alone. Respect small-screen layouts and avoid covering card titles or controls.

## 2. Wishes & Character Collection

Add a Wishes system that lets players spend Gems to obtain collectible characters. The long-term collection target is **100+ characters**, with **3-star, 4-star, and 5-star** rarities.

### Wish actions

Provide two convenience options:

- **Wish x1:** Perform one pull.
- **Wish x10:** Perform ten pulls in one action and present the results together.

Display the total Gem cost clearly before the player confirms a pull. Both actions should use the same published rarity rules. Any multi-pull guarantee, pity counter, or featured-banner rule must be explicitly documented in the UI and configured transparently.

### Character data and collection

Each character should have:

- Name, portrait, rarity, description, and collection status.
- A distinct gameplay ability or perk.
- Clear details describing how the ability affects gameplay.
- Upgrade or progression information, where applicable.

Character perks can affect systems such as tap power, passive production, generator efficiency, Gem earnings, automation, or team bonuses. Higher-rarity characters may have more specialized or multi-system abilities, but rarity must not make ordinary progression impossible without them.

### Duplicate handling

Duplicate characters should provide a useful progression outcome, such as character fragments or upgrade materials. Explain the conversion and upgrade requirements before a pull is made. Avoid duplicate rewards that become useless after a character is fully upgraded.

### Team integration

Collected characters should be usable in the Team system so players can build a lineup around complementary perks.

Keep the existing employee/team mechanics compatible. The character collection should extend the current system rather than silently replace existing employees, saves, or team progression. Define how character slots, employee slots, and their bonuses interact before implementation to prevent stacking exploits or confusing overlap.

### Starter Character Pack

Add a **Starter Character Pack** entry inside Team. It should introduce the character system and provide a clearly explained starter selection or pack. Its contents, acquisition method, and whether it is claimable once per save must be defined before implementation.

### Collection completion

When a player has collected every character currently available, show a collection-completed state and a shortcut to the Wish Shop from Team. New character releases should reopen collection progress naturally. Do not imply that a permanently complete collection is possible while new characters are being added.

### Fairness and transparency

- Show wish costs and odds before spending Gems.
- Explain any pity, guarantee, featured-character, and duplicate-conversion rules.
- Make Gem earning available through gameplay, including achievement rewards.
- Keep character collection optional for core progression.
- Balance character perks so they add strategy without becoming mandatory power gates.

## 3. Achievements as an Independent Feature

Move Achievements out of Stats and give them their own destination in More. Stats should focus on measurements and gameplay records; Achievements should own milestone definitions, progress, completion, and rewards.

### Achievement categories

Use meaningful categories rather than a generic undifferentiated list. Initial categories can include:

- **Progression:** Reach milestones, advance through the game, and unlock systems.
- **Earnings:** Earn Tech Points and Gems. Include specific Gem-earning achievements.
- **Clicking:** Reach total tap counts and tap-power milestones.
- **Production:** Generate Tech Points through passive production.
- **Upgrades:** Purchase generators and improve upgrade levels.
- **Team:** Recruit employees, develop the team, and activate team bonuses.
- **Wishes:** Make wishes and collect characters across rarities.
- **Challenges:** Complete special or limited objectives, where supported.

### Achievement presentation

Each achievement should show:

- Title and description.
- Category.
- Current progress and target.
- The exact reward amounts, including Save Rank EXP and Gems.
- Locked, in-progress, **claimable**, and claimed states.
- A clear **Claim** button when its requirements are complete.

Unlocking/completing an achievement makes its reward claimable; it does not automatically grant the reward. The player must open Achievements and tap **Claim** to receive both the displayed Save Rank EXP and Gems. Make the claim action obvious and provide clear success feedback showing the amounts received. A completed achievement must remain visibly claimable until the player claims it.

### Rewards and claiming

- Every claimable achievement reward must include both **Save Rank EXP** and **Gems**. Exact amounts can vary by achievement and should be tuned during balancing.
- Display both reward amounts before the player claims, so the player knows exactly what will be granted.
- On Claim, grant the Save Rank EXP through the centralized Save Rank EXP progression service and grant Gems through the centralized economy/reward service.
- Treat the two grants as one atomic claim: either both rewards and the claimed state are saved, or none are. Never grant one reward without the other.
- Require an explicit player tap on Claim. Do not auto-claim when an achievement unlocks, when the Achievements screen opens, or when the player reloads.
- Prevent duplicate claims across repeated taps, navigation, reloads, save migration, and interrupted transactions. Each achievement reward can be claimed only once per save.
- After a successful claim, update the achievement state, More-menu red (!) indicator, Save Rank EXP progress, and Gem balance immediately.
- Gems connect achievement rewards to Wishes. Save Rank EXP contributes toward Save Rank thresholds and rank-based unlocks; it does not directly increase Save Rank unless the next EXP threshold is reached.

## 4. Stats UI Redesign

Redesign Stats as a dedicated, readable dashboard. Removing Achievements from the existing page should not be the only change.

Suggested sections:

- **Overview:** Total Tech Points earned, total Gems earned, playtime, and broad progression records.
- **Production:** Current and best production rates, passive earnings, and relevant production totals.
- **Clicking:** Total taps, tap power, and clicking records.
- **Upgrades:** Generators purchased, upgrade levels, and relevant spending totals.
- **Team:** Employees recruited and team-related records or bonuses.
- **Wishes:** Total wishes, characters collected, and collection/rarity breakdowns.

Only display metrics that can be calculated reliably from saved data. Label lifetime totals, current values, and best-ever values distinctly. Handle saves created before the redesign without displaying fabricated or misleading historical statistics.

## 5. Prestige & Save Rank Progression

Expand Prestige into a long-term progression system that contributes to Save Rank experience without directly increasing Save Rank. **Save Rank is advanced only when the player earns enough Save Rank EXP to cross the next rank threshold.** Prestige is one meaningful source of that EXP, not an instant rank-up action.

Save Rank EXP is earned through the player's ongoing gameplay. Both major and minor legitimate actions contribute EXP, with rewards scaled to the action's significance so that meaningful milestones are more valuable than routine repetition. The exact action list, EXP values, anti-farming limits, and rank thresholds should be tuned through playtesting. Examples may include tapping, collecting production, purchasing upgrades, improving generators or teams, completing achievements, finishing minigames, making Wishes, and completing a Prestige. Repeated low-value actions must not become an effortless EXP exploit.

Prestige should award an appropriate amount of Save Rank EXP based on its requirements and accomplishment. It must not directly set, increment, or skip the Save Rank. Once the accumulated EXP reaches the next threshold, the normal Save Rank progression system performs the rank-up and evaluates rank-based unlocks.

### Requirements and feedback

- Show the next Prestige requirement and the player's current progress.
- Explain what will reset and what will be retained before confirmation.
- Show the Save Rank EXP awarded by Prestige before confirmation, with a clear explanation that Prestige contributes EXP but does not directly increase Save Rank.
- Scale requirements progressively, with a curve that can be balanced through playtesting.
- Avoid finalizing exact rank thresholds or costs until tested against real progression data.
- Make the next goal understandable rather than hiding requirements behind unexplained numbers.

### Permanent Prestige perks

Prestige should grant access to permanent perks that persist through the appropriate normal reset. Potential perk areas include:

- Tap power.
- Passive production.
- Generator efficiency or costs.
- Gem earning.
- Character or team bonuses.
- Other carefully balanced progression multipliers.

Perks should have clear descriptions, costs or unlock conditions, levels, and previews of their effects. Define stacking rules to prevent unintended multiplicative exploits.

### Save Rank feature unlocks

Save Rank should progressively unlock additional perks, destinations, and worlds. The first two world milestones are defined:

- **Save Rank 10:** Unlock the **Worlds** destination in the More menu and unlock access to **Candy World**. The Worlds menu should become visible at this rank and clearly show the worlds currently available.
- **Save Rank 20:** Unlock **Cosmic World** in the Worlds menu.

World access is a permanent Save Rank unlock and must remain available after normal prestige resets. The Worlds menu should show locked future worlds with their required Save Rank, while keeping their destinations inaccessible until unlocked. World-specific content, progression, and resource boundaries should be defined in their own implementation plans.

Save Rank may also progressively unlock additional perks and systems such as Achievements, Wishes, Prestige Perks, and future advanced progression features. Their exact unlock order and thresholds remain to be designed.

Locked features should show their Save Rank requirement and a concise explanation. Unlocks must be persistent and should not disappear when a normal prestige reset occurs.

### Save Slot Level-Up Presentation

Whenever an individual save slot levels up, present a dedicated level-up animation for that slot. Use the polished reward-reveal feel of Genshin Impact as a broad presentation reference, while keeping the game's own visual identity.

The presentation should:

- Clearly identify which save slot leveled up and show its new level.
- Animate the level-up reveal with readable motion, effects, and reward/perk presentation.
- Show every perk or benefit unlocked or improved by that level, including a concise description of its effect.
- Make the level-up feel rewarding without hiding important information behind effects.
- Provide a clear **Tap to close** instruction and allow the player to dismiss the presentation by tapping.
- Trigger once for each qualifying slot level-up, including when multiple slots level up from the same action. Queue or group multiple presentations in a clear, non-overlapping way.
- Avoid granting the same perk or reward twice if the animation is replayed, interrupted, or dismissed.
- Respect reduced-motion/accessibility settings where supported, and ensure the underlying level-up and rewards are saved independently of the animation.

### Save integrity

- Persist Save Rank, current and lifetime Save Rank EXP, rank thresholds/progress, prestige history, permanent perks, and permanent feature unlocks.
- Clearly separate resettable run data from permanent save progression and Save Rank EXP.
- Award Save Rank EXP for eligible major and minor gameplay actions through a centralized progression service. Define per-action values or formulas, sensible caps/cooldowns where needed, and anti-repetition safeguards.
- Recalculate rank progress after each valid EXP award. Trigger a Save Rank increase only when the accumulated EXP reaches the next threshold; handle overflow EXP consistently.
- Prestige grants its configured Save Rank EXP reward through the same service and never directly increments or assigns Save Rank.
- Ensure prestige cannot be triggered twice from stale UI or duplicate actions.
- Preserve permanent unlocks and perks through normal resets.
- Add safe save migration for existing players.
- Test reset boundaries, offline progression, reloads, and interrupted saves.

## 6. Localization Is Required

Localization is part of the feature work, not a later polish task. Every new player-facing string must use the existing localization system.

Cover all supported locales for:

- More menu entries and locked/unlocked states.
- Wishes, Wish x1 and Wish x10, costs, banners, results, rarities, odds, pity/guarantee explanations, and duplicate conversion.
- Character names and descriptions where they are intended to be localized, plus all ability and perk descriptions.
- Starter Character Pack content and instructions.
- Achievement categories, titles, descriptions, progress formats, rewards, claim states, and notifications.
- Stats sections, metric names, units, empty states, and labels distinguishing current, lifetime, and best values.
- Prestige requirements, Save Rank, rank-up feedback, reset warnings, perk names/descriptions, and feature unlock messages.
- Localize all save-slot level-up presentation text, including the level-up title, perk names/descriptions, and **Tap to close** instruction.

Requirements:

1. Do not hardcode player-facing strings in UI components or game logic.
2. Add and maintain the appropriate translation keys in every supported locale.
3. Follow existing terminology and formatting conventions for each locale.
4. Use locale-aware number formatting for large values, costs, percentages, and progress.
5. Check for missing keys, untranslated fallback text, truncation, and layout overflow.
6. Update localization parity/audit checks and relevant automated tests.
7. Validate long strings and mobile layouts, not just English screenshots.

## 7. Testing & Acceptance Criteria

Before considering the feature set complete:

- Existing saves load without losing employees, Gems, upgrades, or other progress.
- More menu entries correctly reflect unlock state and navigation.
- Wish x1 and x10 spend the correct amount and grant the correct number of results.
- Wish odds and any guarantee/pity rules match the displayed rules.
- Duplicate conversion and character upgrades are consistent and save correctly.
- Character and employee/team bonuses combine according to documented rules.
- Achievement progress updates from the correct gameplay events; completed achievements become claimable but do not auto-grant rewards.
- Every claimable achievement clearly displays its Save Rank EXP and Gem rewards and requires the player to tap Claim.
- A successful claim grants both rewards atomically, updates the saved claimed state, and refreshes the More-menu red (!) indicator.
- The Achievements card shows the red circular (!) indicator whenever at least one achievement reward is claimable and clears it only when all such rewards have been claimed.
- Other More cards show the same indicator only when they contain a real, actionable claim waiting.
- Duplicate taps, repeated navigation, reloads, and interrupted claims cannot duplicate either reward or leave a partial claim.
- Stats values match the underlying save data and clearly distinguish current, lifetime, and best records.
- Prestige requirements become harder according to the tuned progression curve.
- Prestige resets only the intended data and preserves Save Rank, permanent perks, and unlocked features.
- Save migrations and interrupted/repeated actions do not corrupt progression.
- Each save slot level-up triggers the correct animated presentation and displays the correct new level and unlocked/improved perks.
- Multiple slot level-ups are presented without overlapping or losing rewards; dismissing the animation never repeats or removes a grant.
- The **Tap to close** interaction works reliably, including on touch devices, and the level-up remains correctly saved after dismissal or reload.
- Provide a dedicated `testanimation` developer command as a broad, reusable animation test and preview system for the entire game. It must **not** be limited to save-slot level-up animations. Level-up reveals are one test case within a complete animation catalogue.
- The `testanimation` command must let developers browse and launch individual animation tests by category, replay them, preview variations, and test them independently of normal gameplay. It should cover every implemented animation system, including (where present) save-slot level-ups and perk reveals, button and control feedback, screen/page transitions, menus and panels, navigation, generator and production effects, tapping and currency feedback, upgrades, prestige and rank-ups, achievements and reward claims, wishes and pull results, character/team interactions, minigames and their feedback, seasonal events, notifications, loading/progress states, and success, failure, and empty states.
- Include controls for pausing, resuming, restarting, stepping through or slowing animations, adjusting supported parameters, and testing reduced-motion behavior. Provide deterministic test scenarios where timing or randomness would otherwise make results difficult to reproduce.
- Validate animation timing, sequencing, interruption and cleanup, repeated triggering, overlapping effects, input responsiveness, visual layering, clipping, performance, and behavior across supported screen sizes and device classes. Confirm that animations do not block essential controls, corrupt game state, duplicate rewards, or leave stale timers/effects after dismissal or navigation.
- The command must clearly identify unavailable or not-yet-implemented animation tests rather than silently treating them as passed. Test runs must use isolated test data and must never alter real player saves or grant real rewards.
- Save Rank EXP is awarded for eligible major and minor gameplay actions, with action-appropriate values and anti-repetition safeguards.
- Prestige awards Save Rank EXP through the centralized progression service but never directly increases Save Rank.
- Save Rank changes only when accumulated EXP reaches the next configured threshold, and overflow EXP is handled consistently.
- The developer command must also include focused save-slot level-up tests that trigger and replay the correct slot's level-up presentation on demand, inspect its animation states, verify the new level and unlocked/improved perks, and confirm the **Tap to close** behavior without requiring normal gameplay progression.
- All supported locales pass key-parity checks and relevant UI validation.
- Mobile layouts remain readable across the new screens and result states.

## 8. Suggested Player Progression Loop

1. Play and earn Tech Points and Gems.
2. Improve generators, upgrades, and the team.
3. Complete categorized achievements and claim rewards.
4. Spend Gems on Wishes and expand the character collection.
5. Build a team using complementary employee and character perks.
6. Meet the increasingly demanding Prestige requirements.
7. Prestige to increase Save Rank and earn permanent progression.
8. Unlock more perks and features in More.
9. Continue toward higher Save Ranks and future collection releases.


## 9. JavaScript Size & Modular Code Architecture

Keep the **entire production JavaScript output below 500 KB combined**, not just the main entry bundle. This budget applies across the entry file, shared chunks, vendor chunks, dynamically imported feature modules, and every other JavaScript file emitted for the production build. Splitting code into separate files must not be used to bypass the overall size limit.

### Total JavaScript size budget

- The combined uncompressed size of **all production JavaScript files** must remain **strictly below 500 KB**.
- Count every emitted JavaScript asset, including the main entry, lazy-loaded chunks, shared chunks, and vendor chunks.
- Treat 500 KB as a hard upper limit for the combined total, not a target to fill.
- Also report the main entry bundle size separately so startup cost remains visible.
- Measure actual production build output rather than estimating from source-file sizes.
- Include a build or CI validation that totals all emitted JavaScript files and fails if the combined size reaches or exceeds 500 KB.
- Track both total JavaScript size and main entry size when adding major systems so regressions are caught early.
- Do not exclude a module or chunk from the calculation because it loads later or is stored in a separate file.

### Module splitting

Organize code into focused, maintainable modules with clear responsibilities. Potential boundaries include:

- Core game state, save/load, economy, and shared utilities.
- More menu and navigation.
- Team, employees, and character collection.
- Wishes, banners, and pull-result presentation.
- Achievements and reward claiming.
- Stats and historical metrics.
- Prestige, Save Rank, and permanent perks.
- Localization and formatting.
- UI components and screen-specific presentation.

Use dynamic imports or code-splitting where appropriate so screens and systems that are not immediately needed do not have to be included in the initial entry bundle. Shared logic should live in deliberate common modules rather than being copied into each feature. Code splitting is for maintainability and loading behavior, not permission to exceed the total JavaScript budget.

### Architecture and reliability requirements

- Keep the main entry point small and focused on startup, initialization, and wiring modules together.
- Give each feature module a clear interface and avoid circular dependencies.
- Keep authoritative game rules, state changes, and save operations in shared game services rather than duplicating them across UI screens.
- Load feature modules only when needed where practical, while keeping essential startup and gameplay responsive.
- Provide visible loading and recoverable error states for asynchronously loaded screens or modules.
- Ensure module splitting does not break navigation, offline operation, save migration, localization, or existing gameplay.
- Avoid splitting code into tiny files without meaningful boundaries; modularity should improve maintainability, not create unnecessary complexity.

### Acceptance criteria

- The combined uncompressed size of every production JavaScript output file is below 500 KB.
- The main entry bundle size is reported separately.
- Automated build validation checks and enforces the combined 500 KB limit.
- Major progression systems are separated into focused modules or chunks where useful.
- Shared state and game logic remain consistent across modules.
- Lazy-loaded features work on supported mobile and desktop browsers.
- A module-loading failure does not corrupt saves or silently lose player progress.
- Existing gameplay, offline behavior, and Capacitor packaging continue to work after code splitting.


## 10. Minigames Expansion & Quality Overhaul

Expand the Arcade from its current five minigames to **ten total minigames** by adding five new games. The goal is more variety and meaningful mastery, not complicated controls: each game should be easy to understand within seconds, while offering layered decisions, escalating challenges, score goals, and room to improve with practice.

### Existing minigames to improve

Preserve and substantially improve all five existing games rather than replacing them:

1. **Gem Rush:** Improve spawn patterns, gem/shard readability, streak strategy, difficulty pacing, hit feedback, and fair recovery from unlucky patterns.
2. **Number Sprint:** Improve equation variety, difficulty progression, answer generation, combo decisions, clear feedback, and accessibility of the timer. Avoid ambiguous or duplicate answer choices.
3. **Reaction Strike:** Improve signal timing variety, false-start feedback, reaction-time accuracy, round pacing, and consistency across devices. Make the signal unmistakable and prevent accidental input from being counted as a valid strike.
4. **Memory Grid:** Improve sequence presentation, input feedback, difficulty progression, sequence variety, and timing controls. Ensure the player can clearly distinguish the watch phase from the input phase.
5. **Crystal Breaker:** Improve lane readability, crystal tracking, speed progression, catch windows, hit feedback, and fairness. Make the falling crystal position and catch timing consistent across screen sizes and frame rates.

### Five new minigames

Add these five distinct games, bringing the total to ten:

1. **Circuit Connect:** Rotate or select simple circuit pieces to connect a power source to a target before a move limit or timer expires. Later stages introduce blockers, branching paths, and optional efficiency goals. Keep each board compact and readable on mobile.
2. **Factory Flow:** Route incoming materials through a small production line by choosing or switching conveyor paths. Deliver the requested items in the right order while avoiding bottlenecks. Later stages add more item types and limited routing changes.
3. **Signal Sequence:** Repeat a sequence of lights, tones, or symbols, with occasional rule changes such as reversing the order or skipping a marked signal. Start with short patterns and add complexity gradually. Provide a visual-only mode so audio is never required.
4. **Data Sort:** Sort incoming data tiles into the correct categories using a small set of clear rules. As levels advance, introduce a second rule or special tiles, rewarding quick and accurate decisions rather than random tapping.
5. **Core Keeper:** Navigate a compact grid, collect energy cores, and reach the exit while managing a limited number of moves. Introduce simple hazards, switches, and optional bonus routes over later stages. Every puzzle must have a solvable path.

Each minigame needs a concise tutorial, clear controls, a short first session, progressively harder stages, score/rank feedback, and a replay option. Exact stage counts, scoring, and reward tuning should be decided through playtesting.

### Shared quality requirements for all ten games

- Give every game a distinct identity and core mechanic. Avoid reskins that only change colors or icons.
- Keep the basic rules simple, but add depth through planning, timing, pattern recognition, route choices, combos, optional objectives, or mastery goals.
- Use gradual, measurable difficulty curves. Do not rely on unfair randomness, unavoidable failures, or sudden unexplained difficulty spikes.
- Make touch targets comfortable on phones and support mouse, keyboard, and touch where appropriate.
- Keep controls responsive and consistent. Prevent double input, accidental clicks, stale timers, and interactions after a run has ended.
- Provide immediate visual feedback for correct actions, mistakes, combos, stage changes, and completion. Use sound and haptics only as optional enhancements.
- Respect reduced-motion and sound settings. Every audio cue must have a visual equivalent.
- Pause or safely handle interruptions, backgrounding, app suspension, and returning to the game. Do not let hidden tabs drain timers or create unfair losses.
- Explain scoring, streaks, time limits, and reward rules before a run. Show results, personal bests, and meaningful performance feedback afterward.
- Keep minigames optional and ensure their rewards do not become mandatory gates for the main clicker progression.
- Prevent reward farming through repeated instant exits, duplicate completion events, timer manipulation, or replaying the same result. Grant each run's reward at most once and validate the result before saving it.
- Save appropriate records such as personal bests, completed stages, and achievements reliably per save slot. Clearly define which records are per-slot and which are shared app settings.
- Keep the Arcade easy to browse with game descriptions, difficulty indicators, best scores, and clear locked/unlocked states if future unlocks are introduced.
- Localize all tutorials, rules, controls, results, accessibility labels, and error messages in every supported locale.

### Minigame testing and developer tools

Extend the developer command with a dedicated minigame test suite and quick-launch controls for all ten games. Developers should be able to start a specific game, jump to selected stages or difficulty levels, simulate success/failure and interruptions, replay result screens, and reset test records without affecting real player saves or granting real Gems.

Automated and manual validation must cover:

- All ten games launch, play, finish, and return to the Arcade without broken navigation.
- Every game has a complete tutorial, readable controls, a fair difficulty curve, and a reliable end state.
- Touch, mouse, and keyboard inputs work where supported, including rapid input and repeated taps.
- Timers and animations remain correct across different frame rates, device sizes, backgrounding, and app resume.
- Reduced-motion and muted-audio modes remain fully playable.
- Scores, personal bests, per-slot records, and rewards are calculated and persisted correctly.
- Duplicate events, interrupted sessions, rapid exits, and repeated result actions cannot duplicate rewards or corrupt records.
- Every minigame's localization keys exist across all supported locales, with no clipped or unreadable layouts.
- The combined production JavaScript output remains within the global 500 KB limit.


## 11. Anti-Cheat & Progression Integrity System

Add a lightweight anti-cheat system that protects progression, save data, currencies, rewards, achievements, wishes, prestige, and minigame results. It should make casual manipulation and accidental exploit paths harder while keeping the game offline-first and avoiding intrusive device access.

### Security model and limitations

- Treat all values stored on the client as potentially editable. Client-side checks can detect inconsistencies and deter casual tampering, but cannot make an offline browser game cheat-proof.
- Do not claim that checksums, obfuscation, hidden variables, or client-side secrets provide server-grade security.
- Keep ordinary gameplay fully usable offline. Do not require an account, telemetry, or a permanent network connection just to play.
- If a trusted backend is introduced in the future, use it for authoritative validation of high-value competitive or shared rewards. Never silently make core offline progression depend on an unavailable server.

### Centralized reward and economy validation

- Route all currency changes and reward grants through centralized game services. UI components and minigames must request rewards through these services rather than directly editing balances.
- Validate that costs are affordable, amounts are finite and non-negative, reward types are recognized, and resulting balances stay within documented safe numeric limits.
- Reject duplicate, replayed, malformed, or out-of-order reward claims. Give each reward event a unique identifier and record whether it has already been applied.
- Validate achievement claims, Wish x1/x10 costs, duplicate conversion, character upgrades, Starter Character Pack claims, prestige rewards, Save Rank unlocks, and minigame rewards through the same integrity boundary.
- Use integer or otherwise deterministic representations for currencies and costs where practical. Guard against NaN, infinity, negative balances, overflow, and unsafe floating-point accumulation.
- Apply transactions atomically: either the cost and reward are both committed, or neither is. A reload or interruption must not leave a partially completed purchase or duplicate grant.

### Gameplay and minigame validation

- Validate minigame result structure, run identifiers, allowed score ranges, stage progression, elapsed time, and whether the run reached a legitimate completion state before granting rewards.
- Prevent instant-exit farming, repeated result submissions, forged completion events, duplicate callbacks, timer rollback, and replaying a previously claimed result.
- Use reasonable per-game limits and sanity checks rather than rigid timing thresholds that punish fast players, accessibility settings, lag, or different device performance.
- Keep test and developer simulations isolated from production save data and real rewards. Developer commands must not provide a path to grant production currency accidentally.
- Validate achievement progress against trusted in-game events and prevent direct UI actions from marking achievements complete.

### Save integrity and recovery

- Version save data and validate its schema, types, ranges, required fields, and cross-field consistency when loading.
- Detect suspicious or impossible state combinations, such as negative currencies, unknown character IDs, impossible upgrade levels, invalid prestige transitions, or reward records that do not match the corresponding transaction history.
- Keep a bounded transaction/reward ledger for important economy events so duplicate grants and inconsistent saves can be identified and recovered from.
- Use checksums or integrity fingerprints only to detect accidental corruption or unsophisticated edits. A checksum stored beside a client-side save can also be recalculated by an attacker.
- On invalid data, preserve a backup where possible and offer a clear recovery path. Do not automatically wipe a player's save or permanently ban them based only on a local integrity warning.
- Make migrations idempotent and test interrupted writes, duplicate events, reloads, offline sessions, and older save versions.

### Time and offline progression safeguards

- Validate elapsed-time inputs and cap offline progression using the game's documented offline-production rules.
- Detect clock rollback, implausible time jumps, and repeated use of the same offline interval. Handle these cases conservatively and explain any capped offline reward.
- Do not rely solely on the device clock for competitive rewards or anything that requires trusted time.
- Keep local time checks from blocking normal play. When the clock cannot be trusted, prefer a safe offline-production cap over deleting progress.


### Resource updater integrity verification

Both the **bootstrap HTML updater** and the **main game HTML updater** must verify resource integrity on every update. This is a required part of the anti-cheat and update-security boundary, not an optional diagnostic.

- Before an update is applied, verify every downloaded resource file against its expected cryptographic hash (prefer SHA-256) from the update manifest. Verify all files in the update payload, not just the manifest, archive, or entry HTML.
- The expected hashes must come from a trusted, versioned release manifest. Protect the manifest itself with a verifiable signature where the release pipeline supports it; a hash supplied alongside an untrusted file is not sufficient proof of authenticity.
- Perform verification on every update attempt, including re-downloads, retries, partial updates, and updates that replace only selected files. Never assume a previously verified cached file is still valid without checking it against the current manifest.
- Verify files before extracting, activating, executing, or replacing the currently working resources. Reject mismatched, missing, truncated, unexpected, or otherwise invalid files.
- Apply updates atomically. Keep the last known-good resource set until the complete new set has passed integrity checks, and roll back cleanly if activation or installation fails.
- Validate manifest schema, version, file paths, file sizes, and allowed resource locations. Reject path traversal, duplicate paths, unexpected files, and unsafe extraction targets.
- Bootstrap and main HTML must follow the same verification rules and trusted-manifest format. Neither updater may skip checks, trust the other updater's result blindly, or provide an insecure fallback when verification fails.
- Show a clear update failure message and preserve the working installation when integrity verification fails. Do not silently launch partially verified resources.
- Keep verification compatible with offline-first operation: normal gameplay remains available from the last known-good installed resources when an update cannot be downloaded or verified.
- Add automated tests using valid files, modified bytes, wrong hashes, missing files, truncated downloads, malformed manifests, duplicate paths, path traversal attempts, interrupted downloads, and failed activation. Confirm that both updater entry points reject the same invalid payloads.

**Updater integrity acceptance criteria**

- Every resource file downloaded during every update is checked against its expected cryptographic digest before use.
- Both bootstrap and main HTML updater flows enforce the same checks on every update, retry, and partial-update path.
- A single altered or missing resource causes the update to be rejected without replacing the last known-good installation.
- Manifest authenticity is verified using a trusted signature where supported; the design does not mistake an unsigned, attacker-controlled hash list for trusted verification.
- Update application is atomic and recoverable after interruption, and tests prove that unverified resources are never activated.

### Developer Save Rank EXP command

Add a developer-only command:

- `addsr <amount>`: Add the specified positive whole-number amount of **Save Rank EXP**, not Save Rank levels, to the currently selected developer test save. For example, `addsr 1000` adds 1,000 Save Rank EXP.
- Validate the argument, rejecting zero, negative, fractional, malformed, and out-of-range amounts.
- Route the test award through the same Save Rank EXP service used by normal gameplay and Prestige. Recalculate progress and perform a rank-up only if the resulting EXP reaches the next threshold.
- Show the previous EXP, amount added, resulting EXP, current rank, progress toward the next rank, and any newly unlocked features in developer output.
- This must allow developers to test the SR10 Worlds/Candy World unlock and SR20 Cosmic World unlock by adding enough EXP to cross those thresholds, without directly setting a rank.
- Restrict the command to developer builds and isolated test saves. It must never modify a real player save, grant unrelated currency/rewards, or bypass normal save validation.
- Log the test-only EXP adjustment so it is visible in developer diagnostics.

### Diagnostics and player experience

- Add developer-only integrity diagnostics showing which validation rule failed, the affected subsystem, and a reproducible test case. Never expose sensitive implementation details as a player-facing cheat guide.
- Provide clear, non-accusatory recovery messages for corrupted or inconsistent saves. Distinguish detected corruption from suspected tampering.
- Do not collect personal files, inspect unrelated apps, fingerprint the device, or use invasive monitoring.
- Do not punish players for using accessibility options, reduced motion, legitimate offline play, supported save migration, or ordinary device changes.

### Anti-cheat acceptance criteria

- All currency, purchase, reward, achievement, wish, prestige, and minigame reward mutations pass through centralized validation.
- Invalid, duplicate, replayed, negative, non-finite, and out-of-range transactions are rejected without partially changing the save.
- Replaying a reward event never grants the reward twice, including after reload or app interruption.
- Minigame rewards require a structurally valid completed run and cannot be claimed through a forged or repeated result event.
- Save loading detects malformed schemas and impossible progression states, preserves recoverable backups, and never silently wipes valid player progress.
- Offline play and legitimate offline production continue to work without a network connection.
- Clock changes and implausible elapsed-time values are handled conservatively without unfairly penalizing normal players.
- Developer test tools use isolated test data and cannot accidentally grant real rewards.
- The `addsr <amount>` command accepts only valid positive whole-number Save Rank EXP increments, updates only the selected developer test save, and recalculates rank progress correctly. It must never directly set or increment Save Rank.
- Test Save Rank EXP awards from major actions, minor actions, and Prestige, including repeated-action farming safeguards and interrupted/reloaded progression.
- Test `addsr` across the SR10 and SR20 EXP thresholds, including jumps over both thresholds, repeated use, invalid arguments, and reloads. Confirm that Worlds and Candy World unlock at SR10 and Cosmic World unlocks at SR20 only after the required EXP thresholds are reached, without modifying production saves.
- Tests cover tampered balances, invalid character and upgrade IDs, duplicate claims, replayed transactions, interrupted purchases, corrupted saves, clock rollback, and minigame result forgery.
- Documentation clearly states the limits of client-side anti-cheat and does not promise tamper-proof local saves.


## Notifications, reminders and contextual engagement

- Add a persistent in-game notification center with an unread count and notification history. Notifications are stored per save slot; notification preferences are app-wide.
- Support notification categories for achievement rewards ready to claim, newly published or updated Events, daily rewards, progression milestones, completed rewards, useful gameplay reminders and optional contextual engagement suggestions.
- Notifications may include a clear action that opens the relevant screen or item. Actions must re-check current state before doing anything and must never claim rewards automatically.
- Add reminder scheduling based on meaningful game state, such as an unclaimed reward or a daily reward becoming available. Do not repeatedly remind players about something they already handled.
- Add optional local device notifications only after explicit permission. The in-game notification center must work without notification permission, network access or an account.
- Provide controls to disable all notifications, reminders and engagement suggestions independently. Include configurable quiet hours, snooze, dismiss and mark-as-read behavior.
- Apply deduplication, per-category cooldowns and a configurable daily delivery cap. Persist delivery history so reloads or app restarts cannot reset the limits.
- Keep notification text truthful, concise and actionable. Engagement suggestions may point out useful upgrades, available activities or progress opportunities, but must not use fake urgency, fabricated scarcity, guilt, shame, deceptive countdowns, repeated nagging or pressure to spend.
- Never imply an event or reward is expiring unless its actual published schedule confirms that. Taking a break must not cause punishment or loss of earned progress.
- Respect reduced motion, localization, accessibility labels and small-screen layouts. Do not rely on sound, vibration or color alone.
- Tests cover deduplication, daily limits, quiet hours across midnight, opt-outs, snoozing, dismissal, content updates, save-slot isolation and action revalidation.

### Native Android notification delivery and permission handling

The in-game notification center and Android system notifications are separate delivery surfaces. The in-game inbox must remain fully functional when OS notification permission is denied, unavailable, or revoked. Native delivery is optional and must never be required for core gameplay.

- Integrate Capacitor Local Notifications for Android delivery. Keep the plugin version compatible with the repository's Capacitor major version and commit the matching lockfile changes.
- On Android 13 (API 33) and newer, request the runtime `POST_NOTIFICATIONS` permission only after the player explicitly enables Android notifications and receives a concise explanation of what will be sent. Do not request permission at first launch or merely because in-game notifications are enabled.
- Provide a separate setting for Android notifications, distinct from the in-game inbox, reminders, and engagement-suggestion preferences. Explain that Android controls the final system permission.
- If permission is denied, do not repeatedly prompt or block gameplay. Keep notices in the in-game inbox and provide a settings shortcut where appropriate. If permission is later revoked in Android settings, detect the change when the app resumes and stop scheduling native notifications until permission is restored.
- Use clearly named Android notification channels, at minimum for rewards/achievements, Events and optional reminders. Respect per-category preferences, quiet hours, snooze, dismissals, daily caps and deduplication before scheduling.
- Schedule only actionable, state-backed notices. Revalidate the underlying state when a notification is tapped; route to the relevant screen and never auto-claim a reward. Cancel stale scheduled notices when the player handles the item, changes saves, disables a category, or enters quiet hours.
- Keep notification identity and scheduling isolated by save slot. Avoid duplicate notifications across reloads, app restarts, rescheduling and timezone changes. Persist enough schedule metadata to reconcile pending notifications safely.
- Tapping a system notification must bring the app to the foreground and navigate to the relevant destination when possible. Handle cold starts and app-resume delivery without losing the action.
- Do not expose sensitive save data in lock-screen notification text. Keep titles and previews concise and truthful.
- Respect Android notification permission state, channel-level user settings, Do Not Disturb behavior and app-wide notification preferences. The app must not attempt to override OS controls.
- Add tests for permission granted/denied/revoked, Android versions before and after API 33, scheduling and cancellation, duplicate prevention, quiet hours, timezone changes, save-slot switching, cold-start taps, stale actions and inbox fallback. Validate on an Android device or emulator as well as through automated tests.

**Android notification acceptance criteria**

- Native notifications are opt-in and requested only after an explicit player action with an explanatory pre-permission prompt.
- Android 13+ runtime permission is handled correctly; older supported Android versions do not receive an unnecessary runtime permission request.
- Denied or revoked permission never disables the in-game inbox or blocks gameplay, and the app does not repeatedly nag the player.
- System notifications obey the same delivery rules as the in-game system and are cancelled or reconciled when their underlying state changes.
- Tapping a notification opens the correct screen, including after a cold start, and never grants a reward automatically.
- The player can independently control in-game notifications and Android system delivery.


---

**Implementation note:** This is a combined feature proposal, not authorization to silently change game balance or replace existing systems. Final formulas, character roster, banner schedule, rarity odds, pack contents, rank thresholds, and exact unlock order should be settled during implementation planning and testing.

## 12. Guided Tutorials, Feature Archives and Contextual Help

Make the Nimmy guide available throughout every page where guidance is useful, not only during first launch. Tutorials should be discoverable, optional to replay, and adapted to the current page and feature.

- Add Nimmy-led tutorials to every applicable screen and feature. Guides may combine short explanations, highlighted controls/cards, directional arrows, scroll-to-target behavior and a small interaction the player can try.
- When a guide points to content outside the current viewport, smoothly scroll the relevant page/container until the target is visible, then highlight the target and show a directional cue. Do not leave the player guessing where the next step is.
- Keep the player in control: provide Next, Back, Skip and close actions where appropriate. Never trap scrolling or block unrelated controls after a guide is dismissed.
- Add a new **Tutorials & Archives** destination in the More menu. It stores previously seen tutorials and introductions to newly added features, including what a feature does, where to find it and how to use it.
- Record tutorial/feature introductions as seen per save where progress or unlock state matters; keep app-wide interface help separate from save-specific completion state.
- Let players replay archived guides at any time. New or substantially changed features should receive a new or updated archive entry and a clear unread/new marker until opened.
- Respect reduced-motion settings, keyboard/screen-reader access, localization and small-screen layouts.

### Contextual help on handpicked major cards

- Do not add a **(?)** control to every card. Help controls are deliberately handpicked for major cards and important grouped settings across most relevant pages; small stat tiles, repeated list rows and ordinary decorative cards should remain uncluttered.
- Use explicit opt-in markers or a curated allowlist for each major guide target. Do not attach help controls indiscriminately through broad selectors that match every card of a type.
- Activating a help control opens that card's own contextual guide. Guide content explains what the feature does, how to use it, and important effects or limitations.
- Present each guide in a dedicated bottom drawer with its own vertically scrollable content area, clear heading and close control. Opening and closing the drawer use a short slide-and-fade animation; reduced-motion preferences disable the animation.
- Keep guide content contextual to the exact card or setting. Opening help must not trigger the card's main action or change its setting. Restore focus to the help control when the drawer closes and support Escape/backdrop dismissal.
- Author guide content in Markdown so explanations can include headings, lists, emphasis and links without hardcoding layout markup into every card.

### Attention guidance and achievement discovery

- When a player has a claimable achievement or another important action requiring attention, provide a clear in-context guide that takes them to the relevant page and scrolls to the exact card.
- Use a visible directional arrow/cue and a temporary highlight around the target card. The cue should update if the target moves and should disappear once the player handles or dismisses the guidance.
- Do not automatically claim rewards or perform consequential actions. The guide only navigates, scrolls and highlights.
- Keep attention state tied to real persisted game state. Do not repeatedly replay the same guidance after the player has handled the item.

## 13. Seasonal Event Missions

Seasonal events should include themed missions so the event has meaningful objectives beyond visual effects and passive bonuses.

- Each seasonal event defines a set of missions that fit its theme, with clear objectives, progress, completion states and claimable rewards.
- Show mission progress and rewards in the Events page. Explain what actions count and whether progress is limited to the event period.
- Missions and rewards must be tied to a stable event/theme identifier, not only the currently displayed theme colors.
- When a developer changes the active seasonal theme instantly through the Dev Menu, initialize the selected event's mission/reward state for that event. Switching themes must not carry progress or claim flags from one event into another, and must not allow already-claimed rewards to be claimed again.
- Preserve each event's mission history independently so switching away and back does not accidentally duplicate rewards or erase legitimate progress unless the developer explicitly uses a documented reset action.
- Keep developer theme switching clearly identified as a test action. Production event schedules and player progress must not be modified by ordinary visual theme previews.
- Add tests for switching between themes, switching back, repeated theme changes, partial mission progress, claimed rewards, reloads and save-slot isolation.

## 14. Settings Navigation and Save Slot Actions

- Organize Settings into vertically arranged tabs near the top of the screen. Selecting a tab switches the visible settings group/content below it; the content area remains vertically scrollable on mobile rather than using a desktop-style horizontal tab strip.
- Keep the selected tab visible and clearly indicated. Preserve a sensible default tab and avoid resetting the player's scroll position unnecessarily when switching tabs.
- In Save Slots, keep three primary actions visible on each slot: **Switch**, **Rename** and **More**. Represent these primary actions with compact, recognizable icons and accessible labels/tooltips rather than text labels.
- The More action opens a popup/menu containing secondary save-slot actions such as duplicate, export, import, backup/restore and delete, subject to the slot's current state and safety rules.
- Never hide the active slot's status or allow destructive actions to be mistaken for Switch or Rename.



## 15. Event Reward Guidance

Events need their own attention guidance, especially when a mission reward is ready to claim.

- When an event mission becomes claimable, show an attention indicator on the Events destination in More and a clear cue inside the Events page.
- When the player opens Events with a claimable reward, automatically scroll the Events content to the first ready mission, show a directional arrow and temporarily highlight the exact mission/reward card.
- If multiple event rewards are ready, make the first target obvious and provide a visible way to move between the remaining ready rewards. Do not hide the other claimable rewards.
- Keep the guidance synchronized with mission state. After a reward is claimed, remove that mission's ready cue and guide to the next unclaimed reward if one exists.
- Never claim rewards automatically. The player must activate the reward button themselves.
- Use the same guidance pattern for seasonal missions and limited-time event tasks, including their progress, reward amount, eligibility and event-end information.
- Respect reduced-motion settings, small screens, localization, accessibility labels and save-slot isolation.
- Add tests for no ready rewards, one ready reward, multiple ready rewards, claiming the first reward, switching events and reloading with pending rewards.

## 16. Interactive Worlds Map & Save Rank Roadmap

Turn the Worlds and Save Rank pages into two connected, visual progression maps. Both pages should make future content visible so players can understand where they are, what is already unlocked, and what lies ahead without opening a sequence of separate menus.

### Worlds: zoomable 2D planetary roadmap

Replace or evolve the Worlds page into a navigable **2D roadmap of planets**.

- Present each world as a distinct planet node placed across a 2D space map. Use the existing world order and progression requirements; do not invent unlock ranks or make future worlds accessible early.
- Show unlocked, currently available, and locked planets simultaneously. Locked planets remain visible with a clear lock treatment and their required Save Rank. Unlocked planets have a distinct visual state, and the current world should be easy to identify.
- The map supports smooth **zoom in and zoom out** controls, plus intuitive touch gestures where supported (pinch to zoom and drag to pan). Provide accessible on-screen zoom controls so gestures are never the only way to navigate.
- Constrain zoom to a defined minimum and maximum scale. Constrain map panning to defined horizontal and vertical position limits so the player cannot drag the map into empty space and lose the planetary roadmap. Clamp the camera after zooming or panning, including when the viewport changes size.
- Keep planet nodes readable and tappable at supported zoom levels. Avoid allowing zoom to make the map unusable or hide important progression information. Provide a recenter/reset-view control.
- Tapping any planet opens a focused planet detail panel or drawer. This applies to both locked and unlocked planets:
  - For a locked planet, show its name, lock state, exact Save Rank requirement, and a concise preview of what the world contains or what makes it different. Do not offer an active travel action.
  - For an unlocked planet, show its name, world description, relevant resources or mechanics, and an explicit **Travel / Enter World** action. The current world should be identified clearly.
- Locked planets are informational and previewable, not selectable as travel destinations. Tapping a locked planet must never bypass the unlock check.
- Preserve permanent world unlocks across normal Prestige resets. The map must derive lock state from the selected save's persisted Save Rank unlocks, not temporary page state.
- The existing progression milestones remain authoritative: **Save Rank 10 unlocks Candy World** and **Save Rank 20 unlocks Cosmic World**. Future planet nodes may be shown as locked placeholders only when their names, order, and requirements are intentionally defined.
- Use a lightweight 2D rendering approach. This roadmap is not a Three.js scene and must remain usable with 3D backgrounds disabled, reduced motion enabled, or on lower-power devices. Keep camera movement and planet effects efficient.
- Support small screens, safe-area insets, portrait layouts, keyboard navigation where available, screen readers, and reduced-motion preferences. Do not make essential planet names or lock requirements available only through color or animation.

### Save Rank: vertical perk and unlock roadmap

Redesign the Save Rank page as a **vertical progression roadmap** with level/rank boxes connected along a clear path.

- Display past, current, next, and future Save Rank milestones in one vertically scrollable roadmap. Keep the current rank visually anchored and make the next milestone easy to find.
- Each rank box must visibly communicate its state: unlocked/claimed or achieved milestones, the current rank, the next reachable milestone, and locked future milestones. Locked boxes remain visible rather than disappearing.
- Show the Save Rank requirement on locked milestones and a concise preview of the perk, feature, or destination associated with that milestone when such content is defined.
- Tapping any rank box, whether locked or unlocked, opens a detail panel or drawer listing the perks and unlocks associated with that level:
  - Unlocked levels show the perks already earned, their effects, and whether they are permanent.
  - Locked levels show the exact requirement and a preview of the perks or features that will unlock. Clearly label these as locked previews, not active benefits.
  - The current and next levels should show current EXP, the next threshold, and remaining EXP where relevant.
- If a rank has multiple perks or unlocks, show all of them in the detail view with clear names, descriptions, and effect values where those values are finalized. Do not hide secondary rewards behind an ambiguous single icon.
- Include milestone types such as permanent perks, new systems, and world unlocks. Reuse the same source of truth as the actual unlock system so the roadmap cannot disagree with gameplay.
- Keep the roadmap navigable on mobile. Selecting a rank should open its details without unexpectedly jumping the page or losing the player's scroll position. Provide clear close/back behavior.
- Save Rank still increases only when earned Save Rank EXP reaches the next threshold. Viewing or tapping roadmap boxes never grants EXP, rank levels, perks, or unlocks.
- Preserve permanent unlocks and earned perks through normal Prestige resets. Keep save-slot isolation intact.

### Shared roadmap interaction and visual rules

- Use consistent visual language across both roadmaps for locked, unlocked, current, and upcoming states, while giving planets and rank milestones their own distinct visual identities.
- Make every node a real interactive target with an accessible name and state. Support touch, mouse, and keyboard interaction where available.
- Detail panels must be contextual to the selected node and update correctly when another node is selected. Tapping outside or using the close/back control dismisses the panel without changing progression.
- Show exact requirements and perk descriptions in text. Icons, planet art, connector lines, and color are supplementary rather than the only source of meaning.
- Do not reveal unreleased or undefined content as though its balance or rewards are finalized. A future node may show a generic locked placeholder until its content is approved.
- Keep both roadmaps synchronized with the selected save slot. Switching save slots must refresh current rank, EXP, planet locks, unlocked perks, and current-world state without stale details from the previous save.
- Localize all planet names, world descriptions, lock messages, rank labels, perk names/descriptions, EXP labels, detail-panel actions, zoom controls, recenter controls, and accessibility labels in every supported locale.
- Add automated browser tests for zoom limits, pan-position limits, viewport resizing, recentering, planet selection, locked-world travel rejection, unlocked-world travel, rank-box selection, locked and unlocked perk details, save-slot switching, Prestige persistence, and reduced-motion behavior.


## 17. 3D World Travel Cinematic & Wish Cutscene Audio Detail

Expand the world-travel and Wish cutscenes with deliberate audiovisual detail. These are short presentation sequences that should feel polished without turning routine navigation into a long wait.

### World travel: planet-to-planet rocket cinematic

When the player chooses **Travel / Enter World** on an unlocked planet in the Worlds roadmap, play a fully 3D, approximately **8-second** rocket journey from the current planet to the selected destination. The sequence must communicate departure, the journey, arrival, and the transition back to the normal home screen.

**Eight-second sequence (timing is the target total runtime):**

1. **0.0–1.0s — Departure framing:** Briefly establish the current planet in the 3D scene. The camera eases toward the launch area while the destination planet appears in the distance, with a subtle route indicator or starfield alignment. The rocket is visible before ignition; avoid an unexplained pop-in.
2. **1.0–2.0s — Rocket ignition and launch:** Engine lights build, small launch lights illuminate, and the rocket lifts off with controlled acceleration. Add a short ignition swell, a low engine rumble, a crisp ignition transient, and a restrained exhaust/air-rush layer. Use a small amount of exhaust particles and light bloom, not a large opaque smoke cloud.
3. **2.0–5.5s — Space travel:** The rocket travels visibly toward the destination. Use camera tracking and parallax to make forward motion legible. The origin planet recedes behind the rocket while the destination grows gradually in frame. Add sparse stars, subtle distant celestial details, a restrained engine loop, soft passing-particle/whoosh accents, and a gentle musical transition layer. Avoid clutter that obscures the rocket or destination.
4. **5.5–7.0s — Destination approach:** The destination planet becomes the clear focal point. The rocket slows and aligns with the arrival point; show a small atmospheric glow, orbital detail, or landing/arrival marker appropriate to that world's art direction. The engine sound winds down with a soft deceleration sweep.
5. **7.0–8.0s — Arrival and handoff:** Complete the arrival with a concise confirmation sound and a brief camera settle. Transition cleanly out of the cinematic and return to the normal home screen with the selected world active. Do not leave the player stranded in a separate cutscene scene or require an extra confirmation tap.

**Presentation, audio, and behavior requirements:**

- Use a dedicated lightweight 3D travel scene with a rocket, origin planet, destination planet, starfield, and a small number of purposeful environmental details. Give the rocket readable silhouette, animated engine/exhaust, subtle body lighting, and consistent scale/perspective throughout the shot.
- Add fine details that reward attention without overwhelming the eight-second pacing: planet surface features, soft atmospheric rims, tiny distant stars, restrained particle trails, engine glow, and subtle camera easing. Keep effects sparse and performant.
- Build the soundscape from distinct, mixed layers: launch ignition/transient, low engine body, higher engine/exhaust texture, travel ambience, occasional soft pass-by accents, destination approach/deceleration, and arrival confirmation. Use smooth gain envelopes and crossfades; avoid abrupt starts/stops, harsh square-wave-like tones, clipping, or excessive bass.
- Keep the total sequence close to eight seconds, including the transition back to the home screen. Load or prepare required assets before starting so the cinematic does not stall midway.
- The cinematic is only available for unlocked destinations. Locked planet previews must never launch the rocket or change the active world. Reject invalid or stale travel requests and verify the unlock against the selected save before changing worlds.
- Update the active world only as part of a successful arrival/handoff. If loading or scene initialization fails, recover to the normal home screen safely and keep the previous world active; do not corrupt or partially update save data.
- Provide a skip control and allow the player to skip immediately. Skipping must complete the same validated world switch and home-screen handoff, rather than bypassing unlock or save checks.
- Prevent repeated activation while travel is in progress. Handle app backgrounding, interruption, reduced motion, audio disabled, and low-power devices gracefully. Reduced-motion mode should use a shorter or simplified transition while preserving clear departure/arrival feedback.
- Keep the travel scene separate from the 2D Worlds roadmap. Do not make Three.js a prerequisite for browsing the map, and respect any setting that disables 3D backgrounds outside Wishes. If 3D backgrounds are disabled, use a lightweight fallback transition or direct handoff rather than forcing the 3D scene on.
- Localize skip/accessibility labels and any on-screen destination text. Add browser tests for the eight-second sequence lifecycle, skip behavior, locked-destination rejection, successful arrival, failed-load recovery, audio-disabled/reduced-motion behavior, backgrounding, and save-slot isolation.

### Wish 3D cutscene: richer sound design

Improve the existing 3D Wish reveal cutscene with a more detailed, layered soundscape that follows the visual stages of the reveal.

- Give the sequence distinct audio moments for the wish activation, energy gathering, portal/core formation, travel or camera movement, reveal impact, and final character/item presentation. Each sound should reinforce the corresponding visual event rather than playing as an unrelated continuous effect.
- Layer soft tonal energy, airy movement, subtle mechanical/electronic textures, sparkle or particle accents, and a satisfying reveal accent. Keep the sound identity cohesive across the sequence while allowing rarity or reveal tiers to have appropriately distinct intensity and timbre.
- Use controlled pitch movement, short delays, stereo positioning where supported, reverb tails, and smooth volume envelopes to create depth. Keep the main reveal transient clear without making it painfully sharp or startling.
- Balance all layers so music and sound effects remain intelligible together. Avoid clipping, harsh high-frequency spikes, excessive sub-bass, repetitive loud impacts, or sudden volume jumps. Provide sensible master/effect levels and respect the user's sound and music settings.
- Start sounds in sync with their visual events, preload or decode assets before playback where practical, and prevent duplicate overlapping playback when the player taps quickly or skips.
- Skip and tap-to-advance behavior must not leave audio loops running or cut off with an ugly click. Fade or stop each layer cleanly when advancing, skipping, closing, or leaving the scene.
- Respect muted audio, reduced motion, device audio interruptions, backgrounding, and lower-power devices. The cutscene must remain understandable without sound, and sound must never be required to complete a Wish.
- Add browser-side checks for event-to-sound synchronization, volume bounds, skip/tap cleanup, no duplicate loops, mute behavior, and graceful handling when an audio asset fails to load.

## 18. Tutorials Menu & Nimmy Interactive Tutorial

Add **Tutorials** as a new destination inside the **More** menu. This is a dedicated home for optional, replayable tutorials and guided walkthroughs. It must remain separate from Settings: More is where players discover and launch tutorials, while Settings provides the preference and replay controls.

### Tutorials destination

- Add a **Tutorials** card/entry to More with a recognizable icon, concise description, and a compact layout that fits narrow phone screens.
- Open a Tutorials page listing available walkthroughs, including **Nimmy Tutorial**. Each entry should show a short summary and whether it is available or completed.
- Tutorials are optional and must not block normal gameplay, progression, navigation, or access to other menus.
- Keep tutorial completion/replay state scoped to the selected save where appropriate, and persist it safely across reloads and app restarts.
- Localize every title, description, action, status, tooltip, and accessibility label in all supported locales.

### Nimmy Tutorial: interactive guided walkthrough

Create a guided tutorial hosted by **Nimmy**, using three coordinated elements:

- **Highlight:** visually emphasize the exact UI element or area being explained. The highlight must track the target if its position changes and must not permanently cover, disable, or obstruct the control.
- **Pointer:** show a clear directional pointer/arrow that points toward the highlighted target. Reposition it responsively for narrow screens, scrolling, and viewport changes.
- **Dialogue:** show Nimmy's short contextual explanation in a compact dialogue bubble/panel. Dialogue should explain what the highlighted feature does and what the player can do next, using concise, natural language.

The tutorial interaction should be lightweight and compact:
- Keep the Nimmy character, dialogue, pointer, and highlight visually coordinated without occupying excessive screen space. On narrow phones, avoid covering the target or essential controls; reposition the dialogue or use a compact bottom/top anchored bubble as needed.
- Provide clear **Next**, **Back** (when applicable), **Skip tutorial**, and **Close** actions. The player should be able to advance at their own pace; do not force timed progression.
- Where a step asks the player to interact with a real game control, wait for that interaction before advancing. Do not simulate purchases, claims, navigation choices, or other consequential actions on the player's behalf.
- Support both guided navigation steps and hands-on steps. A step may navigate to a relevant screen and highlight its target, but it must not silently change gameplay settings or grant rewards.
- Keep the tutorial usable with touch, mouse, keyboard where available, screen readers, and reduced-motion preferences. Provide accessible names for controls and do not rely on color alone.
- If a target is unavailable because the relevant feature is locked, hidden, or not present in the current state, explain the requirement or safely skip that step rather than pointing at an unrelated element.
- Closing or skipping must clean up all overlays, pointer effects, focus changes, and temporary navigation state, returning the player to a stable screen.

### First-run behavior, update behavior, and preferences

- On a genuinely new setup, offer the Nimmy Tutorial as part of the initial setup/onboarding flow. Make the choice explicit; do not assume every player wants a walkthrough.
- After the initial setup has been completed, **do not automatically start Nimmy Tutorial on subsequent launches or after an app/resource update**, even if the tutorial has never been completed or the tutorial content has changed.
- Updates must not reset the player's setup-completed state or silently re-trigger onboarding. Existing players should continue directly into the game as usual.
- Add a tutorial preference that lets the player choose whether the initial setup should offer/start the tutorial. Store this preference persistently and respect it during setup.
- Provide a **Replay Nimmy Tutorial** action in **Settings** so players can start it whenever they want. Also make it launchable from the Tutorials destination in More.
- Replaying must be intentional and user-triggered. It must not reset tutorial preferences, setup state, save progress, or previously completed tutorial records.
- If the tutorial is updated, optionally show a small informational note in Tutorials or Settings that a revised walkthrough is available. Never auto-launch the revised tutorial after an update.
- Keep first-run detection separate from app version, resource version, and tutorial content version. A version change alone must never be interpreted as a first-time setup.

### Tutorial state and acceptance criteria

- Persist setup completion, the player's tutorial preference, and Nimmy Tutorial completion/progress independently so updates cannot accidentally conflate them.
- Make starting, advancing, backing up, skipping, closing, and replaying deterministic and safe across navigation and reloads.
- Verify that completing setup once prevents automatic tutorial launch on later launches and updates, including when the player has already completed Nimmy Tutorial.
- Verify that a player can replay Nimmy from Settings and More without changing setup state or resetting unrelated save data.
- Verify highlights and pointers remain attached to the correct targets during scrolling, responsive layout changes, and screen transitions.
- Verify hands-on steps advance only after the intended player interaction, and no consequential action is performed automatically.
- Verify locked or unavailable targets fail gracefully, and closing/skipping always removes tutorial UI cleanly.
- Add browser tests for first-run setup, existing-player updates, preference enabled/disabled behavior, replay from Settings, launch from More, completion persistence, save-slot switching, narrow-screen layout, reduced motion, and interrupted tutorial recovery.
