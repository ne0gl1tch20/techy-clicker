# Techy Clicker Economy Redesign

**Status:** Phases 1–3 implemented; Phase 4 verification in progress  
**Target branch:** `main`  
**Save compatibility:** Schema 18. Existing saves migrate forward without a wipe.

## Objective

Replace the fixed early-game economy with a progression model that remains meaningful from the first taps through billions, trillions and beyond. Production, prices, upgrades and prestige are designed as one connected system.

## Design principles

1. **Lifetime earnings drive economic progression.** Spending currency, changing worlds or prestiging cannot lower the stage.
2. **Smooth scaling, not sudden cliffs.** Economic bonuses interpolate between milestones.
3. **Costs and output move together.** Economic scaling affects both production and generator prices.
4. **One source of truth.** Active ticks, offline earnings, breakdowns, previews and HUD rates use the same calculations.
5. **BigInt-safe balances.** Milestone comparisons and currency storage do not coerce arbitrary-size balances to JavaScript Number.
6. **Legacy saves survive.** Older six-generator saves are expanded to the current catalog while preserving existing counts and upgrade levels.
7. **Balance is allowed to change.** Old prices and pacing are not preserved merely for historical compatibility.

## Economic stages

Stages are selected from lifetime-earned currency and interpolate smoothly between these milestones.

| Stage | Lifetime currency | Scale |
|---|---:|---:|
| Startup | 0 | 1.00× |
| Growing | 1 thousand | 1.35× |
| Corporate | 1 million | 1.80× |
| Industrial | 1 billion | 2.50× |
| Advanced | 1 trillion | 3.50× |
| Quantum | 1 quadrillion | 5.00× |
| Cosmic | 1 quintillion | 7.50× |

## Phase 1: Foundation

- [x] Inspect the economy, generator data, BigInt currency, save normalization, UI and tests.
- [x] Add the BigInt-safe economic progression module.
- [x] Integrate the shared scale into generator production, tap output, generator prices and generator upgrade prices.
- [x] Keep progression based on lifetime earnings rather than the spendable wallet.
- [x] Add milestone, interpolation, spending-stability and large-balance tests.

## Phase 2: Progression rebalance

- [x] Rebuild the generator ladder from six early-game machines to ten connected tiers, ending with the Reality Engine.
- [x] Rebalance base costs, base production and per-generator cost growth as one ladder.
- [x] Rebalance generator upgrade strength to ×1.65 and its price curve to base cost ×2 ×1.9^level.
- [x] Rebuild tap upgrade pricing as 10 × 2.25^level × economic stage scale; keep the tap-power doubling.
- [x] Rework Prestige requirements to start at 1 million and triple for each Prestige earned in that world.
- [x] Keep Prestige rewards explicit: +1 Core, the existing global production bonus and Save Rank EXP.
- [x] Audit stacking: team tap/income/automation bonuses now have upper bounds; generator discounts retain a lower bound; Core, Gem and Save Rank bonuses remain bounded by their configured levels/perks.
- [x] Reject generator prices outside the safe integer range instead of silently purchasing at an imprecise Number value.

## Phase 3: Player-facing UI and localization

- [x] Add current economic stage, scale and next-milestone progress to the statistics dashboard.
- [x] Explain the economic-stage multiplier in the production breakdown.
- [x] Make tap-upgrade and per-world Prestige previews use the authoritative cost calculations.
- [x] Keep generator purchase totals and projected production on the same pricing/rate calculation used by purchases.
- [x] Update generator upgrade labels to ×1.65.
- [x] Translate economic-stage labels and explanatory copy across all 23 locale packs.
- [x] Update the encyclopedia's tap, generator and economic-stage explanations across all 23 locale packs.

## Phase 4: Verification and tuning

- [x] Add tests for the ten-tier generator ladder, increasing cost/output/growth curves and one-minute baseline tier pacing across Startup, Industrial and Cosmic scales.
- [x] Add tests for stage-scaled tap-upgrade prices and world-specific Prestige requirements.
- [x] Add tests for active/offline economic scaling parity.
- [x] Add tests proving legacy six-generator saves expand without losing existing progress.
- [x] Preserve existing tests for arbitrary-size balances, fixed-point accrual, offline limits and world-specific saves.
- [ ] Confirm the full web test suite passes on the latest `main` commit.
- [ ] Confirm the production build and Web Play publish workflow pass on the same commit.
- [ ] Review any progression pacing failures surfaced by CI and tune milestone values only from measured results.

## Progress log

- Added `web/src/core/economy-progression.js` and the initial lifetime-based scaling.
- Added ten generator tiers: Auto Tapper, Mini Server, Cloud Cluster, Data Center, Quantum Core, AI Factory, Neural Network, Orbital Compute Array, Dyson Processor and Reality Engine.
- Added schema 18 migration. Legacy six-entry arrays are padded to ten entries; existing entries are retained.
- Added per-world Prestige pricing. Home, Candy and Cosmic each track their own escalating requirement.
- Added UI visibility for the current economic stage and the next milestone.
- Added localized economy explanations and labels to the 23 shipped locale dictionaries.
- Latest CI run is being checked against the current `main` head. No phase is called verified until both tests and build complete successfully.

## Guardrails

- Never wipe saves or silently discard currency.
- Never use current wallet balance as the economic-stage source.
- Never compare arbitrary-size currency through JavaScript Number.
- Never let purchase previews disagree with authoritative purchase costs.
- Do not mark Phase 4 complete until the latest test and build workflows pass.
