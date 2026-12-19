# Techy Clicker Economy Redesign

**Status:** Phase 1 started  
**Target branch:** `main`  
**Compatibility rule:** Existing saves remain readable. No forced wipe.

## Objective

Replace the fixed, early-game economy with a progression model that continues to respond as lifetime earnings grow into billions, trillions and beyond. The redesign must make production, prices, upgrades and prestige feel like parts of one economy rather than unrelated formulas.

## Design principles

1. **Lifetime-earned currency drives economic progression.** The stage must not fall when a player spends their wallet, changes worlds or prestiges.
2. **Smooth scaling, not sudden cliffs.** Economic bonuses interpolate between milestones so reaching a threshold does not create a jarring one-frame jump.
3. **Costs and output move together.** Stronger production should not make the shop instantly irrelevant; purchase prices must reflect the current economic scale.
4. **One source of truth.** Active ticks, offline earnings, breakdowns, previews and HUD rates must use the same calculated production.
5. **BigInt-safe progression.** Milestone comparisons and currency calculations must not convert huge balances to JavaScript Number.
6. **Legacy saves survive.** New progression is derived from existing lifetime currency. No save reset or destructive migration.
7. **Balance is allowed to change.** Old prices and pacing are not sacred. The new game should be balanced as a complete curve.

## Economic stages

The first pass establishes these lifetime-earned milestones:

| Stage | Lifetime currency milestone | Production / price scale |
|---|---:|---:|
| Startup | 0 | 1.00× |
| Growing | 1 thousand | 1.35× |
| Corporate | 1 million | 1.80× |
| Industrial | 1 billion | 2.50× |
| Advanced | 1 trillion | 3.50× |
| Quantum | 1 quadrillion | 5.00× |
| Cosmic | 1 quintillion | 7.50× |

The scale interpolates smoothly between milestones. Milestone values are starting balance targets and will be tuned using progression simulations and tests.

## Work plan

### Phase 1: Foundation and first integration
- [x] Inspect current economy, generator data, BigInt currency, save normalization, shop renderer and economy tests.
- [x] Establish the redesign plan in this document.
- [x] Add a dedicated economic progression module with BigInt-safe lifetime milestone handling.
- [x] Integrate the shared scale into generator and tap production plus generator purchase and upgrade prices.
- [x] Add focused tests for stage selection, interpolation, wallet-spend stability, huge balances, generator scaling and tap scaling.

### Phase 2: Rebuild the progression curve
- [ ] Rebalance generator base costs, output and cost growth as a connected ladder.
- [ ] Rework tap upgrades and generator upgrades so neither becomes obsolete immediately.
- [ ] Rebalance prestige requirements and rewards against the new curve.
- [ ] Audit team, core and Save Rank bonuses for stacking problems and runaway multipliers.

### Phase 3: UI and player feedback
- [ ] Show the current economic stage and progress to the next milestone.
- [ ] Make purchase prices and previews use the same cost calculation.
- [ ] Explain why production and prices are scaling.
- [ ] Ensure compact and localized layouts remain readable.

### Phase 4: Verification and tuning
- [ ] Expand automated tests for early, mid, late and extreme balances.
- [ ] Verify active and offline production parity.
- [ ] Verify old save normalization and world switching remain safe.
- [ ] Run the web test suite and production build without emulator/ADB validation.
- [ ] Tune milestones and multipliers based on measured time-to-purchase and stage pacing.

## Guardrails

- Do not wipe saves or silently discard currency.
- Do not use current wallet balance as the stage source.
- Do not use Number for comparisons against arbitrary-size currency.
- Do not let UI previews disagree with actual purchase affordability.
- Do not claim a phase is complete until its tests pass.
