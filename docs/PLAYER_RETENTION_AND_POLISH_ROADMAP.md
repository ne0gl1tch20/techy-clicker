# Techy Clicker: Polish, Depth & Player Return Roadmap

> Design direction and future ideas. This is a planning document, not an implementation request. Existing gameplay, save data, economy, and architecture should be inspected before any feature is built.

## The vision

Make Techy Clicker feel like a complete, living incremental game: satisfying in the first minute, interesting after several sessions, and full of meaningful details for long-term players.

The goal is not to add systems just to inflate the feature count. Every system should create a useful decision, a satisfying reward, a new thing to discover, or a reason to feel proud of progress.

Build player loyalty through quality and meaningful progression. Do not rely on manipulative timers, punishment for absence, artificial scarcity, or pressure to log in.

## 1. The core experience must feel excellent

The basic loop should be satisfying before adding more layers.

- Make every tap feel responsive with crisp animation, tactile visual feedback, and well-timed sound.
- Give upgrades clear feedback: show what changed, how much production increased, and why the purchase matters.
- Make number changes readable and animated without making the interface noisy.
- Give generators, employees, milestones, and important rewards distinct visual identities.
- Use consistent spacing, typography, iconography, colors, motion, and interaction behavior across every screen.
- Add thoughtful empty states, loading states, confirmation dialogs, success feedback, and error recovery.
- Make menus feel fast. Avoid unnecessary transitions and repeated confirmation steps.
- Make the game feel finished at every screen size, especially on mobile.

### Quality bar

- No placeholder sounds, fake buttons, dead-end screens, or unexplained values.
- No clipped text, overlapping panels, awkward scrolling, or controls that are difficult to tap.
- No animation that blocks an important action or makes the game feel slower.
- Every important action should have immediate and understandable feedback.
- Reduced-motion preferences and lower-powered devices must remain supported.

## 2. Give the game a world and identity

The technology / company-building theme can become more than a visual skin.

Possible directions:

- A growing technology company with departments, labs, offices, production floors, and research facilities.
- A central Tech Core that visually evolves as the player progresses.
- Generator tiers that look and sound increasingly advanced.
- Employee specialists with distinct roles, personalities, specialties, and upgrade paths.
- Small ambient details that react to production, milestones, prestige, and events.
- Unlockable visual themes for the workspace, machines, interface accents, and effects.

The world should visibly respond to player progress. A new milestone should feel like something changed, not merely a number appearing in a notification.

## 3. Make progression layered and understandable

Use multiple progression horizons so players can always see a meaningful next goal.

### Short-term goals
- Affordable upgrades and generator purchases.
- Small milestones and production targets.
- Employee improvements and team optimization.
- Short research projects or challenges.

### Medium-term goals
- Unlocking new generator tiers or departments.
- Expanding employee capacity and developing specialists.
- Completing milestone collections.
- Unlocking new production mechanics or workspace features.

### Long-term goals
- Prestige and permanent Core development.
- Major technology branches.
- Rare collection goals and cosmetic unlocks.
- High-level challenges and lifetime-stat milestones.
- New areas or systems that change how the player approaches production.

Each layer needs a clear explanation of what it unlocks. Avoid adding several currencies that all do nearly the same thing.

## 4. Add meaningful data and statistics

Make the game feel rich with useful information, not a wall of meaningless counters.

### Production analytics
- Current total production per second.
- Tap contribution versus automated production.
- Production by generator tier.
- Employee and specialist contributions.
- Upgrade bonuses and multipliers, with clear explanations.
- Production history over useful time windows.
- Best-ever production rate and records.
- Offline earnings summary showing where the gains came from.

### Player history
- Total taps and total lifetime production.
- Total time played, with clear definitions.
- Total upgrades purchased and generators owned.
- Prestige history and Core progression.
- Milestones completed and rewards collected.
- Personal records and notable achievements.

### Explain the numbers
- Show the source of a bonus instead of displaying an unexplained multiplier.
- Make totals internally consistent across screens.
- Use sensible number formatting and allow exact values to be inspected where useful.
- Avoid fake precision. Historical graphs should use real saved data.
- Keep analytics lightweight and local where possible.

Statistics should help players understand their progress and make better decisions. They should not exist only to make the game look bigger.

## 5. Give employees more personality and purpose

The existing specialist and team systems can become a major part of the game's identity.

Potential improvements:

- Distinct roles that affect different parts of production.
- Clear employee stats, levels, specialties, and contribution breakdowns.
- Promotion milestones with visible rewards.
- Unlockable employee profiles, portraits, animations, and small flavor details.
- Team presets for different strategies, if the system supports genuinely different play styles.
- A team overview that explains why a particular combination works.
- Small interactions that make employees feel present without forcing repetitive chores.

Keep team choices understandable. Avoid making the player manage dozens of nearly identical employees.

## 6. Build a collection and achievement layer

Give long-term players things to complete and remember.

Possible collections:

- Milestone badges and achievement records.
- Generator and machine catalog.
- Employee profile collection.
- Core upgrade archive.
- Seasonal event memorabilia.
- Cosmetic themes, effects, and workspace decorations.
- Special records for unusual gameplay milestones.

Each collection entry should explain how it was earned or how it can be unlocked. Rewards should be satisfying without making ordinary progression feel incomplete.

## 7. Make daily and offline systems respectful

Daily rewards and offline progress should support the player, not become obligations.

- Keep daily rewards useful, concise, and visually compact.
- Avoid sending redundant mailbox messages for rewards that were already claimed directly.
- Make offline earnings transparent: show elapsed time, production calculation, and total earned.
- Respect the existing offline-progress cap and explain it clearly.
- Let players miss days without losing permanent progress or being shamed.
- Prefer flexible weekly goals or optional rotating objectives over strict login streaks.
- Make returning after a long break feel welcoming, with a short summary of what happened and what is available.

Do not create an endless stream of claim buttons or notifications.

## 8. Events should add variety, not pressure

The game already has seasonal celebrations. Make events feel distinct and worth exploring.

Ideas:

- Unique event visuals, music, sound effects, and ambient scenes.
- Event-specific milestones and optional objectives.
- A small event collection or event archive.
- Themed machine skins, employee cosmetics, and workspace decorations.
- A clear event progress page with rewards and requirements.
- Event content that remains understandable to players who join late.
- Occasional returning events so missed cosmetics or content are not permanently lost without warning.

Events should complement the main game. Avoid making the normal progression feel unusable while an event is active.

## 9. Improve the reward experience

Rewards should have weight and clarity.

- Give major unlocks a distinct reveal moment.
- Use restrained, polished effects rather than constant screen-filling effects.
- Explain exactly what the reward does.
- Make reward summaries easy to review.
- Avoid duplicate notifications across daily rewards, mailbox, milestones, and event screens.
- Let players skip long animations without losing rewards or information.
- Make rare rewards feel special through presentation and context, not misleading odds.

The Wish system should remain a distinct feature. Its cinematic improvements are tracked separately in [WISH_CINEMATIC_TOMORROW.md](WISH_CINEMATIC_TOMORROW.md).

## 10. Sound and motion are part of the product

Treat audio and animation as core feedback systems.

- Give taps, purchases, upgrades, unlocks, prestige, rewards, and important navigation their own appropriate sound identities.
- Use a coherent sound palette rather than unrelated placeholder tones.
- Keep effects clear and pleasant during repeated play.
- Provide independent music and sound-effect volume controls.
- Prevent overlapping effects from becoming harsh during rapid tapping.
- Use animation to communicate cause and effect.
- Keep transitions quick and allow important animations to be skipped.
- Respect reduced-motion settings and avoid unnecessary background animation.

## 11. Make returning feel rewarding

A returning player should immediately understand the state of their game.

A useful return experience could include:

1. A concise offline earnings summary.
2. A small list of newly available milestones or unlocked content.
3. A reminder of the player's current long-term goal.
4. A clear path back into the main game.

Optional rotating objectives can provide variety:

- Improve a generator tier.
- Reach a production target.
- Promote or use a specialist.
- Complete a research or milestone task.
- Set a new personal record.

Objectives should be achievable through normal play, clearly explained, and never require spending money or being online at a particular time.

## 12. Reliability, saves, and player trust

A polished game must protect the time players have invested.

- Keep automatic saving reliable and make save timing predictable.
- Test app interruption, backgrounding, force-close, restart, and offline scenarios.
- Validate save migrations when new data fields or systems are introduced.
- Keep important progression safe during Prestige and updates.
- Provide clear recovery messages when data cannot be loaded.
- Never silently reset a player's progress.
- Keep resource downloads transparent about estimated size and data usage.
- Ensure the game remains playable offline according to its existing offline-first design.
- Avoid requiring accounts, forced ads, or analytics just to play.

Any new system that changes saved data needs migration tests and compatibility checks.

## 13. Performance and technical polish

The game is built with Capacitor and PixiJS. Keep the existing architecture unless a measured limitation justifies changing it.

- Profile real devices before increasing particle counts, animation complexity, or rendering resolution.
- Pause or reduce nonessential rendering when the app is backgrounded.
- Avoid per-frame object allocation and unnecessary layout recalculation.
- Load large optional resources only when needed.
- Keep resource bundles organized and versioned.
- Make update and download failures recoverable.
- Test both browser and Android builds.
- Keep touch controls responsive and avoid blocking the main thread with expensive work.
- Ensure cleanup for scenes, event listeners, timers, and rendering resources.

## 14. A practical implementation roadmap

Do not attempt to build every idea at once. Work in layers and verify each layer before expanding.

### Phase A: Finish and polish what already exists
- Audit every screen and interaction.
- Fix visual inconsistencies, awkward sizing, missing feedback, and navigation friction.
- Review audio quality and volume balance.
- Test save reliability, offline progress, and update behavior.
- Remove redundant notifications and placeholder experiences.

### Phase B: Make current systems more informative
- Improve production breakdowns.
- Add useful statistics and player history.
- Improve employee contribution explanations.
- Make milestones, upgrades, and prestige rewards easier to understand.

### Phase C: Add reasons to explore
- Expand achievements and collections.
- Add meaningful optional objectives.
- Improve the event archive and event presentation.
- Add workspace and machine visual progression.

### Phase D: Add deeper long-term systems
- Consider research branches or new production specializations.
- Add strategic choices that change play style.
- Expand employee identity and team-building.
- Introduce new progression layers only when the current economy can support them.

### Phase E: Polish and validate the whole experience
- Test fresh installs and returning saves.
- Test low-end and mid-range Android devices.
- Test offline play, backgrounding, updates, and interrupted downloads.
- Test reduced motion and audio settings.
- Review progression pacing from early game through long-term play.
- Check that new features do not create redundant currencies, menus, or notifications.

## 15. Feature acceptance checklist

Before shipping a new feature, ask:

- Does it add a meaningful decision, discovery, reward, or quality improvement?
- Does it fit the technology-company identity?
- Is its purpose clear without a tutorial essay?
- Does it integrate with existing progression rather than duplicate another system?
- Is its reward balanced and understandable?
- Does it work on mobile and with touch?
- Does it respect offline-first behavior?
- Are save migrations and old-save compatibility tested?
- Can the player skip or ignore it without being punished?
- Does it avoid spam, forced engagement, and unnecessary notifications?
- Does it have tests for normal use, edge cases, and failure recovery?


## 16. QoL feature proposal: make everyday play smoother

This section collects the proposed quality-of-life improvements and progression additions. These are planning items, not confirmation that the features are implemented. Inspect the current runtime and save model before building each item, reuse existing systems where possible, and add migrations and automated tests for any new persisted state.

### 16.1 Home quick-buy quantity support

Bring the Shop's purchase-quantity convenience to Home's generator quick-access cards.

- Support **x1, x10, x100, and MAX** from Home, using the same quantity selector and purchase logic as the Shop.
- Keep the selected quantity synchronized between Home and Shop and remember it per save.
- Show the combined cost before purchase and accurately handle affordability, MAX calculations, and generators with special pricing.
- Ensure quick-buy never silently falls back to x1 when another quantity is selected.

### 16.2 Safer save recovery and backup restore

Make restoring a save understandable before anything is overwritten.

- Preview the selected backup's timestamp, save slot/profile identity, progression summary, currencies, and other useful metadata.
- Compare the backup against the current save and explain which progress will be replaced or recovered.
- Create a fresh safety backup of the current save immediately before a restore.
- Require a clear confirmation for destructive replacement, but do not add unnecessary confirmation steps to harmless inspection.
- Explain recovery failures in plain language and provide a safe next step.
- Test corrupted backups, older schemas, interrupted restores, duplicate attempts, and recovery across save slots.

### 16.3 Team presets

Allow players to save and quickly switch between useful team configurations.

- Save, rename, overwrite, switch, and delete multiple team presets.
- A preset should capture the relevant employee and active-character lineup, while respecting current slot limits and ownership.
- Preview each preset's combined production bonuses and explain the sources.
- Handle missing, unavailable, or changed team members safely when loading an older preset.
- Do not duplicate characters or employees, bypass team limits, or change ownership when switching presets.

### 16.4 Upgrade impact preview

Show the practical value of an upgrade before the player spends TP or another currency.

- Display current production and estimated production after purchase.
- Show the absolute TP/s increase and percentage gain.
- Display the full cost and whether the player can afford it.
- Explain which generator, employee, character, or other bonuses contribute to the result.
- Use the same authoritative economy calculations as the purchase transaction so the preview cannot promise a result the purchase does not deliver.

### 16.5 Daily and weekly Objectives progression track

Create a dedicated **Objectives** destination with a season/period-based progression roadmap inspired by the structure of Genshin Impact's Battle Pass. It should be a real progression system, not a disconnected list of chores.

**Daily objectives**
- Refresh on a clearly displayed daily reset.
- Include a daily login objective that grants Gems and Objective EXP when completed.
- Include achievable gameplay objectives such as tapping the Tech Core, earning TP, buying generators, or upgrading employees.
- Award Objective EXP and, where specified, Gems when the player claims a completed objective.
- Let players complete objectives naturally during ordinary play. Do not require spending Gems, purchases with real money, or being online at a particular time.

**Weekly objectives**
- Offer larger goals with higher Objective EXP rewards.
- Examples include reaching production milestones, purchasing or upgrading multiple generators, earning a TP target, or making progress across several gameplay systems.
- Clearly show weekly reset timing and progress.
- Avoid objectives that require excessive grinding or conflict with a player's normal progression.

**Objective EXP and levels**
- Completing and claiming objectives grants **Objective EXP**, a progression currency used only by the Objectives track.
- Objective EXP fills the current track's level progress. Reaching each threshold advances the Objectives level and unlocks its corresponding roadmap reward.
- Keep Objective EXP separate from Save Rank EXP. They serve different progression systems and must not be silently interchanged.
- Show current level, current/required EXP, remaining EXP to the next level, and total track progress.

**Roadmap and rewards**
- Present a scrollable, clearly ordered roadmap of levels and rewards.
- Show claimed, claimable, and locked rewards distinctly, with exact reward contents.
- Include Gems as a recurring reward, with later roadmap levels offering larger Gem rewards according to a deliberately balanced reward curve.
- Other possible rewards include TP, profile banners, badges, cosmetics, and workspace decorations.
- Show the current period's start/end dates and reset countdown. State what happens to unclaimed rewards and leftover Objective EXP when a period ends before the player invests time.
- Keep the roadmap transparent and avoid paid-only progression requirements.

**Fairness and pacing**
- Missing a day must not erase Objective levels, reset a punitive login streak, or permanently lock the player out of the track.
- Daily and weekly tasks should be completable at a reasonable pace, with a catch-up path where appropriate.
- Prevent easy repeatable actions from being farmed for unlimited Objective EXP or Gems.
- Make all reset rules, reward amounts, and completion requirements visible.

### 16.6 Replace the disruptive Gem reward popup with Objectives

Remove the automatic Gem reward popup that interrupts or appears during ordinary play. It can be distracting, especially when it repeatedly takes focus away from tapping or managing the game.

- Replace that popup-driven reward flow with the **Objectives** destination and its daily login objective.
- Players should open Objectives when they want to review progress and claim available Gem rewards; do not force a modal popup on app launch or during gameplay.
- Completing the daily login objective should grant its displayed Gems and Objective EXP through the normal objective claim flow.
- Tapping-related objectives should reward progress as the player taps the Tech Core. Use clear milestones (for example, tap targets) and show progress in Objectives rather than spawning a popup for every tap or reward increment.
- Gem rewards from tap objectives and roadmap levels may increase at later milestones/levels, following a visible, balanced reward schedule. Do not make the amount increase infinitely per tap or create an exploitable uncapped Gem faucet.
- Show a quiet, non-blocking indicator when an objective is ready to claim. Keep the Gem balance updated immediately after a successful claim.
- Preserve other meaningful reward presentations where they are intentional, but do not recreate the removed popup under another name.

### 16.7 Generator encyclopedia

Add a browsable catalog of generator tiers.

- Include unlocked and locked generators, with clear unlock requirements for locked entries.
- Show each generator's current ownership, production contribution, and relevant upgrade information.
- Let players inspect generator details without navigating through every Shop section.
- Keep catalog values synchronized with the actual economy and progression state.

### 16.8 Event archive

Provide a place to revisit completed events.

- Show past event descriptions, dates, badges, decorations, and rewards collected.
- Clearly distinguish rewards the player earned from rewards that were available but missed.
- Preserve event history after the live event ends.
- Do not imply that missed limited rewards can be claimed unless a rerun or recovery path actually exists.

### 16.9 Production history

Extend the existing live production breakdown with useful historical records.

- Track production over time using real saved samples or reliable aggregates.
- Offer hourly and daily TP production summaries.
- Record best-ever TP/s and meaningful production milestones.
- Separate tap-generated TP from automated production and show generator/team contribution where the data supports it.
- Explain data coverage and avoid inventing history for saves that predate tracking.
- Keep storage and update costs bounded through sensible aggregation and retention.

### Suggested delivery order

1. Home quick-buy quantity support.
2. Save recovery preview and pre-restore safety backup.
3. Upgrade impact preview.
4. Team presets.
5. Objectives foundation, daily/weekly tasks, Objective EXP, level roadmap, and Gem reward integration.
6. Remove the disruptive Gem popup as part of the Objectives reward migration, not as a disconnected UI-only change.
7. Generator encyclopedia.
8. Event archive.
9. Production history.

The Objectives system and Gem-popup replacement should be designed and tested together. Do not ship a removal that leaves players without a clear way to earn or claim the affected Gems.

## Guiding principle

**Make the game worth returning to, not difficult to leave.**

A player should come back because the game feels satisfying, expressive, generous with information, and full of worthwhile goals. Depth comes from interconnected systems and thoughtful details, not from adding clutter.


### QoL completion follow-up: recovery, team presets and archive history

- Save recovery now snapshots the current slot in the same IndexedDB transaction as restore, before the replacement write. A failed restore rolls back both operations.
- Team preset snapshots include the active character as well as active and resting team members. Older presets without that field retain the current active character; unavailable owned characters are skipped instead of being force-equipped.
- Completed event archive entries retain their event icon/theme and a reward outcome snapshot. The archive distinguishes claimed, earned-but-unclaimed and missed rewards.
- All new visible labels and empty-state copy are included in the 23 locale dictionaries and covered by localization regression tests.
