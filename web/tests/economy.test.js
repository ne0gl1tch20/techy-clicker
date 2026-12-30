import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SAVE, GENERATORS, CORE_UPGRADES, ACHIEVEMENTS, CHARACTER_DATABASE } from '../src/data/game-data.js';
import { buyGenerator, buyGeneratorUpgrade, generatorUpgradeCost, getGeneratorPurchasePreview, buyTapUpgrade, buyCoreUpgrade, buyGemShopItem, gemShopCost, click, generatorCost, prestige, recalculateRate, getProductionBreakdown, tick, applyOfflineProgress, evaluateAchievements, claimAchievementReward, getAchievementProgress } from '../src/core/economy.js';
import { GEM_SHOP_ITEMS } from '../src/data/game-data.js';
import { canGrantGems, grantGems, MAX_GEM_BALANCE } from '../src/core/currency.js';
import { normalizeSaveData, isValidSavePayload, CURRENT_SAVE_VERSION } from '../src/database/save-normalization.js';
import { CHARACTERS, performWishes, claimStarterCharacter, upgradeCharacter, normalizeCollection, WISH_COST, WISH_TEN_COST, WISH_RATES } from '../src/core/wishes.js';
import { awardSaveRankExp, saveRankThreshold, getPrestigeSaveRankExp, normalizeSaveRank, getSaveRankBonuses } from '../src/core/progression.js';
const fresh = () => structuredClone(DEFAULT_SAVE);

test('save normalization preserves valid purchase quantity and repairs invalid values', () => {
  assert.equal(normalizeSaveData({ ...fresh(), purchaseQuantity: 100 }).purchaseQuantity, 100);
  assert.equal(normalizeSaveData({ ...fresh(), purchaseQuantity: 'MAX' }).purchaseQuantity, 'MAX');
  assert.equal(normalizeSaveData({ ...fresh(), purchaseQuantity: 7 }).purchaseQuantity, 1);
});
test('legacy Save Slot progression migrates into Save Rank without adding duplicated EXP', () => {
  const legacy = normalizeSaveData({
    ...structuredClone(DEFAULT_SAVE),
    saveRank: { rank: 3, exp: 40, lifetimeExp: 340 },
    slotProgression: { level: 8, exp: 75, lifetimeExp: 875, pendingReveals: [7, 8] }
  });
  assert.equal(legacy.saveRank.rank, 8);
  assert.equal(legacy.saveRank.exp, 75);
  assert.equal(legacy.saveRank.lifetimeExp, 875);
  assert.deepEqual(legacy.pendingSaveRankReveals, [4, 5, 6, 7, 8]);
  assert.equal(Object.hasOwn(legacy, 'slotProgression'), false);
});

test('manual tap increments points, lifetime and tap count without auto-claiming achievements', () => {
  const state = fresh(); assert.equal(click(state), 1);
  assert.equal(state.points, 1); assert.equal(state.lifetimePoints, 1); assert.equal(state.totalClicks, 1);
});
test('generator purchase uses geometric cost and adds production without auto-granting achievement rewards', () => {
  const state = fresh(); state.points = 25;
  assert.equal(generatorCost(0, 0, state), 25); assert.equal(buyGenerator(state, 0), true);
  assert.equal(state.points, 0); assert.equal(state.generatorCounts[0], 1); assert.equal(state.achievementStates['first-machine'].status, 'claimable'); assert.equal(state.perSecond, 1); assert.equal(state.saveRank.exp, 3);
});
test('generator upgrades compound only their own tier production and persist through save normalization', () => {
  const state = fresh();
  state.generatorCounts[0] = 2;
  state.points = 100000;
  recalculateRate(state);
  const baseRate = state.perSecond;
  const firstCost = generatorUpgradeCost(0, 0, state);
  assert.equal(buyGeneratorUpgrade(state, 0), true);
  assert.equal(state.generatorUpgradeLevels[0], 1);
  assert.equal(state.perSecond, baseRate * 1.65);
  const secondCost = generatorUpgradeCost(0, 1, state);
  assert.ok(secondCost > firstCost);
  assert.equal(buyGeneratorUpgrade(state, 0), true);
  assert.ok(Math.abs(state.perSecond - baseRate * 1.65 * 1.65) < 1e-9);
  assert.equal(state.generatorUpgradeLevels[1], 0);
  const migrated = normalizeSaveData({ ...state, generatorUpgradeLevels: [2, 999, -1] });
  assert.equal(migrated.generatorUpgradeLevels[0], 2); assert.equal(migrated.generatorUpgradeLevels[1], 100); assert.equal(migrated.generatorUpgradeLevels.length, GENERATORS.length);
});

test('generator upgrades require an owned generator and reject unaffordable purchases', () => {
  const state = fresh();
  state.points = 100000;
  assert.equal(buyGeneratorUpgrade(state, 0), false);
  state.generatorCounts[0] = 1;
  state.points = 0;
  assert.equal(buyGeneratorUpgrade(state, 0), false);
  assert.equal(state.generatorUpgradeLevels[0], 0);
});

test('bulk generator purchases buy the selected amount and deduct the geometric total', () => {
  const state = fresh(); state.points = 10000;
  const first = generatorCost(0, 0, state);
  const second = generatorCost(0, 1, state);
  assert.equal(buyGenerator(state, 0, 2), true);
  assert.equal(state.generatorCounts[0], 2);
  assert.equal(state.points, 10000 - first - second);
});
test('MAX generator purchase buys only the currently affordable amount', () => {
  const state = fresh(); state.points = 100;
  const first = generatorCost(0, 0, state), second = generatorCost(0, 1, state);
  assert.equal(buyGenerator(state, 0, 'MAX'), true);
  assert.equal(state.generatorCounts[0], 3);
  assert.equal(state.points, 100 - first - second - generatorCost(0, 2, state));
});
test('generator purchase preview matches that generator actual rate, not total game production', () => {
  const state = fresh();
  state.points = 10000;
  state.generatorCounts[0] = 2;
  state.generatorCounts[1] = 3;
  state.team.employees = ['alex'];
  state.team.slots = 2;
  recalculateRate(state);
  const before = structuredClone(state);
  const preview = getGeneratorPurchasePreview(state, 0, 2);
  const currentGeneratorRate = getProductionBreakdown(state).find(row => row.id === GENERATORS[0].id).rateScaled;
  assert.equal(preview.affordable, true); assert.equal(preview.count, 2);
  assert.equal(preview.currentRateScaled, currentGeneratorRate);
  assert.notEqual(preview.currentRateScaled, state.productionRateScaled, 'preview must not use all generators plus automation');
  assert.ok(BigInt(preview.projectedRateScaled) > BigInt(preview.currentRateScaled));
  assert.equal(state.generatorCounts[0], before.generatorCounts[0]); assert.equal(state.points, before.points);
  const purchased = structuredClone(state); assert.equal(buyGenerator(purchased, 0, 2), true);
  const actualGeneratorRate = getProductionBreakdown(purchased).find(row => row.id === GENERATORS[0].id).rateScaled;
  assert.equal(preview.projectedRateScaled, actualGeneratorRate);
  assert.notEqual(preview.projectedRateScaled, purchased.productionRateScaled, 'projected card rate must not include other production sources');
  assert.equal(preview.cost, String(Number(state.points) - Number(purchased.points)));
});

test('generator prices stay exact above Number.MAX_SAFE_INTEGER and remain purchasable', () => {
  const state = fresh();
  state.generatorCounts[0] = 250;
  const cost = generatorCost(0, 250, state);
  assert.equal(typeof cost, 'bigint');
  assert.ok(cost > BigInt(Number.MAX_SAFE_INTEGER));
  state.points = cost.toString();
  const before = structuredClone(state);
  const preview = getGeneratorPurchasePreview(state, 0, 1);
  assert.equal(preview.affordable, true);
  assert.equal(preview.count, 1);
  assert.equal(preview.cost, cost.toString());
  assert.deepEqual(state, before, 'price preview must not mutate the save');
  assert.equal(buyGenerator(state, 0), true);
  assert.equal(String(state.points), '0');
  assert.equal(state.generatorCounts[0], 251);
});

test('generator upgrade prices stay exact BigInts above Number.MAX_SAFE_INTEGER', () => {
  const state = fresh();
  state.generatorCounts[0] = 1;
  state.generatorUpgradeLevels[0] = 99;
  const cost = generatorUpgradeCost(0, 99, state);
  assert.equal(typeof cost, 'bigint');
  assert.ok(cost > BigInt(Number.MAX_SAFE_INTEGER));
  state.points = cost.toString();
  assert.equal(buyGeneratorUpgrade(state, 0), true);
  assert.equal(String(state.points), '0');
  assert.equal(state.generatorUpgradeLevels[0], 100);
});

test('generator purchase preview handles MAX, unaffordable quantities and zero baseline safely', () => {
  const state = fresh(); state.points = 100;
  const maxPreview = getGeneratorPurchasePreview(state, 0, 'MAX');
  assert.equal(maxPreview.affordable, true); assert.equal(maxPreview.count, 3); assert.equal(maxPreview.percent, null);
  const tooExpensive = getGeneratorPurchasePreview(state, 2, 1);
  assert.equal(tooExpensive.affordable, false); assert.equal(tooExpensive.count, 0);
  assert.equal(state.generatorCounts[0], 0); assert.equal(state.points, 100);
});
test('offline earnings include per-source attribution and active income bonuses', () => {
  const state = fresh(); state.generatorCounts[0] = 2; recalculateRate(state); state.lastSeen = 1000;
  const result = applyOfflineProgress(state, 11000);
  assert.equal(result.elapsed, 10);
  assert.equal(result.earned, 20);
  assert.ok(result.sources.length > 0);
  assert.equal(result.sources.reduce((sum, item) => sum + BigInt(item.earned), 0n), 20n);
  assert.ok(result.bonuses.some(([name]) => name === 'Prestige'));
});
test('production breakdown converts each multiplier without using the Array.map index as a scale', () => {
  const state = fresh();
  state.generatorCounts[0] = 2;
  state.prestigeMultiplier = 1.5;
  state.permanentIncomeLevel = 1;
  const rows = getProductionBreakdown(state);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].rateScaled, '3600000000');
  assert.equal(rows[0].owned, 2);
});

test('passive income preserves fractional progress', () => {
  const state = fresh(); state.perSecond = 2.5;
  tick(state, 1); tick(state, 1); assert.equal(state.points, 5); assert.equal(state.passiveProgress, 0);
});

test('offline production receives the active celebration multiplier', () => {
  const state = fresh();
  state.generatorCounts[0] = 2;
  recalculateRate(state);
  state.lastSeen = 1000;
  const result = applyOfflineProgress(state, 11000, 2);
  assert.equal(result.earned, 40);
  assert.ok(result.bonuses.some(([name, value]) => name === 'Celebration boost' && value === 2));
});

test('active playtime accumulates as lifetime save history', () => {
  const state = fresh();
  tick(state, 125);
  tick(state, 35);
  assert.equal(state.saveRank.lifetimeActiveSeconds, 95);
  assert.equal(state.saveRank.activeSeconds, 95);
});
test('tap upgrade doubles tap strength and scales its next cost', () => {
  const state = fresh(); state.points = 10;
  assert.equal(buyTapUpgrade(state), true); assert.equal(state.perClick, 2); assert.equal(state.upgradeCost, 22); assert.equal(state.saveRank.exp, 2);
});
test('prestige resets run progress and retains lifetime without auto-granting milestone rewards', () => {
  const state = fresh(); state.points = 1_000_000; state.lifetimePoints = 1_500_000;
  assert.equal(prestige(state), true); assert.equal(state.points, 0); assert.equal(state.prestige, 1);
  assert.equal(state.cores, 1); assert.equal(state.lifetimePoints, 1_500_000); assert.equal(state.achievementStates['first-prestige'].status, 'claimable'); assert.equal(state.saveRank.lifetimeExp, 50); assert.equal(state.saveRank.rank, 1);
  assert.equal(state.prestigeMultiplier, 1.5);
});
test('Core upgrades spend Cores, improve stats and persist through prestige', () => {
  const state = fresh(); state.cores = 3;
  assert.equal(buyCoreUpgrade(state, 'core-tap'), true);
  assert.equal(state.cores, 2); assert.equal(state.permanentClickLevel, 1);
  assert.equal(click(state), 1); assert.equal(state.points, 1);
  state.points = 3_000_000; assert.equal(prestige(state), true);
  assert.equal(state.permanentClickLevel, 1);
});
test('Gem grant preflight permits rewards beyond the former safe-integer wallet ceiling', () => {
  const state = fresh();
  state.gems = '90071992547409931234567890';
  assert.equal(canGrantGems(state, 5), true);
  assert.equal(canGrantGems(state, 6), true);
  assert.equal(state.gems, '90071992547409931234567890', 'preflight leaves the wallet unchanged');
  assert.equal(state.lifetimeGemsEarned, 0);
});

test('Gem shop purchases deduct Gems, persist upgrade levels and improve tap power', () => {
  const state=fresh(); state.gems=25; state.perClick=10;
  assert.equal(gemShopCost(GEM_SHOP_ITEMS[0],0),25);
  assert.equal(buyGemShopItem(state,'overclock-chip'),true);
  assert.equal(state.gems,0); assert.equal(state.gemUpgrades.tap,1);
  assert.equal(click(state),11); assert.equal(state.points,11);
});
test('Gem shop rejects unknown, unaffordable and max-level purchases', () => {
  const state=fresh(); assert.equal(buyGemShopItem(state,'missing-item'),false);
  assert.equal(buyGemShopItem(state,'quantum-relay'),false);
  state.gems=10000; state.gemUpgrades={tap:5};
  assert.equal(buyGemShopItem(state,'overclock-chip'),false);
});
test('Gem shop production and discount upgrades affect generators', () => {
  const state=fresh(); state.gems=1000; state.generatorCounts[0]=1;
  assert.equal(buyGemShopItem(state,'quantum-relay'),true);
  assert.ok(Math.abs(state.perSecond-1.08)<1e-9);
  state.gems=1000; const original=generatorCost(0,0,{...state,gemUpgrades:{}});
  assert.equal(buyGemShopItem(state,'market-lens'),true);
  assert.ok(generatorCost(0,0,state)<original);
});
test('Core upgrade max level and insufficient currency are rejected', () => {
  const state = fresh(); assert.equal(buyCoreUpgrade(state, 'core-income'), false);
  state.cores = 100000; state.permanentIncomeLevel = 10;
  assert.equal(buyCoreUpgrade(state, 'core-income'), false);
});
test('generator discount is bounded and applied to prices', () => {
  const state = fresh(); state.permanentDiscountLevel = 10;
  assert.equal(generatorCost(0, 0, state), 17);
});
test('achievements become claimable without automatically granting rewards', () => {
  const state = fresh(); state.totalClicks = 1;
  const unlocked = evaluateAchievements(state, 1234);
  assert.equal(unlocked.some(a => a.id === 'first-tap'), true);
  assert.equal(state.achievementStates['first-tap'].status, 'claimable');
  assert.equal(state.gems, 0);
  assert.equal(state.saveRank.exp, 0);
  assert.equal(evaluateAchievements(state).length, 0);
});

test('achievement claim grants Gems and Save Rank EXP together exactly once', () => {
  const state = fresh(); state.totalClicks = 1; evaluateAchievements(state, 100);
  const result = claimAchievementReward(state, 'first-tap', 200);
  assert.equal(result.ok, true);
  assert.deepEqual(result.rewards, { gems: 5, saveRankExp: 10 });
  assert.equal(state.gems, 5);
  assert.equal(state.saveRank.exp, 10);
  assert.equal(state.saveRank.lifetimeExp, 10);
  assert.equal(state.achievementStates['first-tap'].status, 'claimed');
  assert.equal(state.achievementStates['first-tap'].claimedAt, 200);
  assert.equal(claimAchievementReward(state, 'first-tap').reason, 'not-claimable');
  assert.equal(state.gems, 5);
  assert.equal(state.saveRank.exp, 10);
});

test('achievement claim rejects unknown, incomplete and malformed rewards without mutation', () => {
  const state = fresh();
  assert.equal(claimAchievementReward(state, 'missing').reason, 'unknown-achievement');
  assert.equal(claimAchievementReward(state, 'first-tap').reason, 'not-claimable');
  assert.equal(state.gems, 0);
  assert.equal(state.saveRank.exp, 0);
});
test('offline earnings are capped at eight hours', () => {
  const state = fresh(); state.perSecond = 1; state.lastSeen = 1;
  assert.equal(applyOfflineProgress(state, 20 * 60 * 60 * 1000).earned, 28_800);
});
test('rate recalculation applies prestige and permanent income bonuses', () => {
  const state = fresh(); state.generatorCounts[1] = 2; state.prestigeMultiplier = 1.5; state.permanentIncomeLevel = 1;
  assert.ok(Math.abs(recalculateRate(state) - 21.6) < 1e-9);
});
test('configured progression identifiers are unique', () => {
  assert.equal(new Set(ACHIEVEMENTS.map(a => a.id)).size, ACHIEVEMENTS.length);
  assert.equal(new Set(CORE_UPGRADES.map(a => a.id)).size, CORE_UPGRADES.length);
});


test('prestige and Save Rank milestones unlock at their exact progression thresholds', () => {
  const state = fresh();
  const milestones = ACHIEVEMENTS.filter(item => item.id.startsWith('prestige-milestone-') || item.id.startsWith('save-rank-milestone-'));
  assert.equal(milestones.length, 5);
  for (const item of milestones) assert.equal(item.test(state), false, item.id + ' starts locked');
  state.prestige = 5;
  state.saveRank.rank = 10;
  assert.equal(ACHIEVEMENTS.find(item => item.id === 'prestige-milestone-5').test(state), true);
  assert.equal(ACHIEVEMENTS.find(item => item.id === 'prestige-milestone-10').test(state), false);
  assert.equal(ACHIEVEMENTS.find(item => item.id === 'save-rank-milestone-5').test(state), true);
  assert.equal(ACHIEVEMENTS.find(item => item.id === 'save-rank-milestone-10').test(state), true);
  assert.equal(ACHIEVEMENTS.find(item => item.id === 'save-rank-milestone-20').test(state), false);
  state.prestige = 10;
  state.saveRank.rank = 20;
  assert.equal(milestones.every(item => item.test(state)), true);
});

test('achievement progress is clamped and reflects each milestone target', () => {
  const state = fresh(); state.totalClicks = 42;
  const taps = getAchievementProgress(ACHIEVEMENTS.find(item => item.id === 'hundred-taps'), state);
  assert.deepEqual(taps, { current: 42, target: 100, ratio: 0.42 });
  state.totalClicks = 250;
  const complete = getAchievementProgress(ACHIEVEMENTS.find(item => item.id === 'hundred-taps'), state);
  assert.deepEqual(complete, { current: 100, target: 100, ratio: 1 });
});


test('Save Rank EXP uses thresholds, carries overflow and preserves lifetime totals', () => {
  const state = fresh();
  const result = awardSaveRankExp(state, 'developer', { amount: 250, bypassDailyCap: true, now: 1000 });
  assert.equal(result.ok, true);
  assert.equal(state.saveRank.rank, 3);
  assert.equal(state.saveRank.exp, 0);
  assert.equal(state.saveRank.lifetimeExp, 250);
  assert.deepEqual(result.rankUps, [2, 3]);
  assert.equal(saveRankThreshold(2), 150);
});

test('Save Rank daily caps and unique award keys prevent easy repetition', () => {
  const state = fresh(), now = new Date(2026, 11, 12, 12).getTime();
  for (let i=0;i<15;i++) awardSaveRankExp(state, 'generatorPurchase', { amount: 3, now });
  assert.equal(state.saveRank.dailyAwards.totals.generatorPurchase, 15);
  assert.equal(awardSaveRankExp(state, 'generatorPurchase', { amount: 3, now }).reason, 'daily-cap');
  assert.equal(awardSaveRankExp(state, 'achievement', { amount: 10, uniqueKey: 'achievement:first', bypassDailyCap: true, now }).ok, true);
  assert.equal(awardSaveRankExp(state, 'achievement', { amount: 10, uniqueKey: 'achievement:first', bypassDailyCap: true, now }).reason, 'duplicate');
});

test('Save Rank normalization preserves bounded action progress and safe ledgers', () => {
  assert.deepEqual(normalizeSaveRank({ rank: 0, exp: -5, lifetimeExp: 20, tapProgress: 27, activeSeconds: 700, awardKeys: ['a','a',4] }), {
    rank: 1, exp: 0, lifetimeExp: 20, tapProgress: 2, activeSeconds: 100, lifetimeActiveSeconds: 0,
    dailyAwards: { day: '', totals: {} }, awardKeys: ['a']
  });
});

test('progression normalization rejects non-finite and unsafe numeric save values', () => {
  const rank = normalizeSaveRank({
    rank: Infinity, exp: Infinity, lifetimeExp: Number.MAX_VALUE,
    tapProgress: NaN, activeSeconds: Infinity, lifetimeActiveSeconds: Infinity,
    dailyAwards: { day: '2026-12-14', totals: { tap: Infinity, activeTime: Number.MAX_VALUE } }
  });
  assert.equal(rank.rank, 1);
  assert.equal(rank.exp, 0);
  assert.equal(rank.lifetimeExp, 0);
  assert.equal(rank.tapProgress, 0);
  assert.equal(rank.activeSeconds, 0);
  assert.equal(rank.lifetimeActiveSeconds, 0);
  assert.deepEqual(rank.dailyAwards.totals, { tap: 0, activeTime: 0 });


});

test('Prestige Save Rank reward scales with completed prestiges', () => {
  const state = fresh();
  assert.equal(getPrestigeSaveRankExp(state), 50);
  state.prestige = 2;
  assert.equal(getPrestigeSaveRankExp(state), 100);
});


test('taps and active play award small capped Save Rank EXP increments', () => {
  const state = fresh();
  for (let i=0;i<25;i++) click(state);
  assert.equal(state.saveRank.exp, 1);
  for (let i=0;i<25*11;i++) click(state);
  assert.equal(state.saveRank.dailyAwards.totals.tap, 10);
  for (let i=0;i<5;i++) tick(state, 60);
  assert.equal(state.saveRank.dailyAwards.totals.activeTime, 1);
});

test('seasonal production multipliers do not accelerate active-playtime Save Rank EXP', () => {
  const state = fresh();
  state.perSecond = 10;
  tick(state, 60, 1.1);
  assert.equal(state.points, 660);
  assert.equal(state.passiveProgress, 0);
  assert.equal(state.saveRank.activeSeconds, 60);
  assert.equal(state.saveRank.lifetimeActiveSeconds, 60);
  for (let i = 0; i < 4; i++) tick(state, 60, 1.1);
  assert.equal(state.saveRank.dailyAwards.totals.activeTime, 1);
});


test('Wishes use the shared Team character database and keep high-rarity characters rare', () => {
 assert.equal(CHARACTERS, CHARACTER_DATABASE);
 assert.deepEqual(WISH_RATES, { 5: 0.01, 4: 0.09, 3: 0.90 });
 assert.equal(CHARACTERS.length, 380);
 assert.equal(CHARACTERS.filter(item => !['nova','echo','orbit'].includes(item.id)).length, 377);
 assert.equal(CHARACTERS.filter(item => item.rarity === 5).length, 38);
 assert.equal(CHARACTERS.some(item => item.name.toLowerCase() === 'nimmy'), false);
 assert.equal(CHARACTERS.every(item => item.id && item.perk && Number.isFinite(item.bonus)), true);
});

test('Wish x1 and x10 charge the exact Gem cost and return the requested count', () => {
 const one=fresh();one.gems=500;
 const result=performWishes(one,1,{rng:()=>0.99});
 assert.equal(result.ok,true);assert.equal(result.cost,WISH_COST);assert.equal(result.results.length,1);assert.equal(one.gems,340);
 const ten=fresh();ten.gems=2000;
 const tenResult=performWishes(ten,10,{rng:()=>0.99});
 assert.equal(tenResult.ok,true);assert.equal(tenResult.cost,WISH_TEN_COST);assert.equal(tenResult.results.length,10);assert.equal(ten.gems,400);
 assert.ok(tenResult.results.some(item=>item.character.rarity>=4));
});

test('every wish result resolves to a character in the shared roster', () => {
 const state=fresh();state.gems=5000;
 const result=performWishes(state,10,{rng:()=>0.99});
 assert.equal(result.ok,true);
 assert.equal(result.results.length,10);
 assert.equal(result.results.every(item=>CHARACTER_DATABASE.some(character=>character.id===item.character.id)),true);
});

test('Wish pity guarantees a five-star at the configured hard limit', () => {
 const state=fresh();state.gems=10000;
 state.collection={...normalizeCollection(),wish:{pity5:49,pity4:0,totalWishes:49}};
 const result=performWishes(state,1,{rng:()=>0.99});
 assert.equal(result.results[0].character.rarity,5);assert.equal(state.collection.wish.pity5,0);
});

test('Wish x10 includes a four-star-or-higher result at the ten-pull boundary', () => {
 const state=fresh();state.gems=2000;
 const result=performWishes(state,10,{rng:()=>0.99});
 assert.equal(result.results[9].character.rarity,4);
});

test('duplicate characters convert to rarity-based fragments and upgrades consume fragments', () => {
 const state=fresh();state.gems=1000;
 state.collection={...normalizeCollection(),characters:{bitling:{copies:1,level:0,fragments:45}}};
 let roll=0;const result=performWishes(state,1,{rng:()=> (++roll%2===1?0.99:0)});
 assert.equal(result.results[0].duplicate,true);
 assert.equal(result.results[0].fragments,5);
 assert.equal(state.collection.characters.bitling.fragments,50);
 const upgrade=upgradeCharacter(state,'bitling');
 assert.equal(upgrade.ok,true);assert.equal(state.collection.characters.bitling.level,1);assert.equal(state.collection.characters.bitling.fragments,0);
});

test('Starter Character Pack is one-time and only grants a valid starter selection', () => {
 const state=fresh();
 assert.equal(claimStarterCharacter(state,'astra').ok,false);
 assert.equal(claimStarterCharacter(state,'nova').ok,true);
 assert.equal(state.collection.activeCharacterId,'nova');
 assert.deepEqual(Object.keys(state.collection.characters).sort(),['echo','nova','orbit']);
 assert.equal(claimStarterCharacter(state,'echo').reason,'already-claimed');
});

test('collection normalization rejects unknown characters and invalid active selections', () => {
 const normalized=normalizeCollection({characters:{unknown:{copies:100},nova:{copies:2,level:99,fragments:-1}},activeCharacterId:'unknown',wish:{pity5:100,pity4:-3,totalWishes:8}});
 assert.deepEqual(normalized.characters,{nova:{copies:2,level:10,fragments:0}});
 assert.equal(normalized.activeCharacterId,null);assert.equal(normalized.wish.pity5,49);assert.equal(normalized.wish.pity4,0);
});


test('Wish results persist in the save and Starter Pack choices are all four-star', () => {
 const state=fresh();state.gems=500;
 const result=performWishes(state,1,{rng:()=>0.99});
 assert.equal(result.ok,true);
 assert.equal(normalizeCollection(state.collection).lastResults.length,1);
 assert.equal(CHARACTERS.find(item=>item.id==='nova').rarity,4);
 assert.equal(CHARACTERS.find(item=>item.id==='echo').rarity,4);
 assert.equal(CHARACTERS.find(item=>item.id==='orbit').rarity,4);
});

import { EMPLOYEES, getEmployeePerkLabel, getTeamCandidates, getTeamRoster, hireEmployee, upgradeEmployee, getTeamBonuses, normalizeTeamState } from '../src/core/team.js';

test('employee promotions visibly scale the selected employee perk',()=>{const alex=EMPLOYEES.find(item=>item.id==='alex');const mira=EMPLOYEES.find(item=>item.id==='mira');const daniel=EMPLOYEES.find(item=>item.id==='daniel');assert.equal(getEmployeePerkLabel(alex,0),'Tap power +15%');assert.equal(getEmployeePerkLabel(alex,1),'Tap power +16%');assert.equal(getEmployeePerkLabel(alex,5),'Tap power +21%');assert.equal(getEmployeePerkLabel(mira,1),'Passive production +13%');assert.equal(getEmployeePerkLabel(daniel,1),'All employee perks +11%');});

test('legacy Team employees remain and owned Wish characters become hireable',()=>{const state=fresh();assert.deepEqual(EMPLOYEES.map(item=>item.id),['alex','mira','daniel','zoe','leo','ivy']);state.team={slots:8,employees:['alex'],levels:{alex:2}};claimStarterCharacter(state,'tiko');state.gems=10000;const wish=performWishes(state,10,{rng:()=>0.99});assert.equal(wish.ok,true);const candidates=getTeamCandidates(state);assert.ok(candidates.some(item=>item.id==='mira'));const candidate=candidates.find(item=>item.isCharacter);assert.ok(candidate);assert.equal(getTeamRoster(state)[0].id,'alex');state.points=100000;assert.equal(hireEmployee(state,candidate.id).ok,true);assert.ok(getTeamRoster(state).some(item=>item.id===candidate.id));assert.equal(upgradeEmployee(state,candidate.id).ok,true);assert.ok(getTeamBonuses(state).hiredCount>=2);});
test('legacy Team saves preserve all six employee identities',()=>{const state=fresh();state.team={slots:6,employees:['alex','mira','daniel','zoe','leo','ivy'],levels:{alex:2}};assert.deepEqual(normalizeTeamState(state).employees,['alex','mira','daniel','zoe','leo','ivy']);});


test('Save Rank is the only progression EXP pool and enforces its daily cap once', () => {
  const state = fresh();
  const now = new Date(2026, 11, 14, 12).getTime();
  const first = awardSaveRankExp(state, 'generatorPurchase', { amount: 3, now });
  assert.equal(first.ok, true);
  assert.equal(first.awarded, 3);
  assert.equal(state.saveRank.exp, 3);
  assert.equal('slotProgression' in state, false);
  for (let i = 0; i < 20; i++) awardSaveRankExp(state, 'generatorPurchase', { amount: 3, now });
  assert.equal(state.saveRank.dailyAwards.totals.generatorPurchase, 15);
  assert.equal(state.saveRank.exp, 15);
  assert.equal(awardSaveRankExp(state, 'developer', { amount: 500, bypassDailyCap: true, now }).ok, true);
});

test('former Save Slot perks are now permanent Save Rank milestone bonuses', () => {
  const state = fresh();
  state.saveRank.rank = 10;
  assert.deepEqual(getSaveRankBonuses(state), {
    tapMultiplier: 1.1025, incomeMultiplier: 1.1025, generatorCostMultiplier: 0.97
  });
  state.perClick = 20;
  assert.equal(click(state), 22);
  state.generatorCounts[0] = 1;
  recalculateRate(state);
  assert.ok(state.perSecond > 1);
  assert.ok(generatorCost(0, 0, state) < generatorCost(0, 0, fresh()));
});

test('expanded achievement milestones cover the major gameplay systems with unique stable IDs', () => {
  const ids = ACHIEVEMENTS.map(item => item.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ACHIEVEMENTS.length >= 40);
  for (const category of ['Clicking','Earnings','Production','Upgrades','Team','Wishes','Collection','Challenges']) {
    assert.ok(ACHIEVEMENTS.some(item => item.category === category), 'missing ' + category);
  }
  for (const item of ACHIEVEMENTS) {
    assert.ok(item.gems > 0 && item.saveRankExp > 0, item.id + ' must grant both reward types');
    assert.equal(typeof item.test, 'function');
    assert.equal(typeof item.progress, 'function');
  }
});

test('new achievement milestone progress reads saved gameplay records without inventing lifetime data', () => {
  const state = fresh();
  state.totalClicks = 12000;
  state.lifetimePoints = 1500000;
  state.perSecond = 120;
  state.generatorCounts = [10,10,10,10,10,10];
  state.upgradeLevel = 25;
  state.team = { slots: 8, employees: ['alex','mira','daniel'], levels: { alex: 4, mira: 3, daniel: 3 } };
  state.collection = normalizeCollection({
    characters: Object.fromEntries(CHARACTER_DATABASE.slice(0, 30).map(item => [item.id, { copies: 1 }])),
    wish: { totalWishes: 120 }
  });
  state.minigameRecords = {
    'signal-sequence': { completedStages: [1,2,3,4,5] },
    'factory-flow': { completedStages: [1,2] }
  };
  const progress = id => getAchievementProgress(ACHIEVEMENTS.find(item => item.id === id), state);
  assert.equal(progress('tap-milestone-10000').current, 10000);
  assert.equal(progress('earnings-milestone-1000000').current, 1000000);
  assert.equal(progress('production-milestone-100').current, 100);
  assert.equal(progress('generator-milestone-50').current, 50);
  assert.equal(progress('tap-upgrade-milestone-25').current, 25);
  assert.equal(progress('team-roster-milestone-3').current, 3);
  assert.equal(progress('team-level-milestone-10').current, 10);
  assert.equal(progress('wish-milestone-100').current, 100);
  assert.equal(progress('collection-milestone-25').current, 25);
  assert.equal(progress('arcade-milestone-5').current, 5);
  assert.equal(state.gems, 0, 'progress checks must not award rewards');
});

test('new achievements become claimable once and preserve the existing atomic reward claim path', () => {
  const state = fresh();
  state.totalClicks = 1000;
  const unlocked = evaluateAchievements(state, 1234);
  assert.ok(unlocked.some(item => item.id === 'tap-milestone-1000'));
  const before = state.gems;
  const claim = claimAchievementReward(state, 'tap-milestone-1000', 2345);
  assert.equal(claim.ok, true);
  assert.equal(state.gems, before + claim.rewards.gems);
  assert.equal(state.achievementStates['tap-milestone-1000'].status, 'claimed');
  assert.equal(claimAchievementReward(state, 'tap-milestone-1000').reason, 'not-claimable');
});


test('central Gem grants update wallet and lifetime earnings exactly once without a fixed ceiling', () => {
  const state = fresh();
  assert.deepEqual(grantGems(state, 12.9), { ok: true, amount: 12, balance: 12, lifetimeGemsEarned: 12 });
  assert.equal(grantGems(state, 0).ok, false);
  assert.equal(grantGems(state, -5).ok, false);
  assert.equal(grantGems(state, Infinity).ok, false);
  assert.equal(state.gems, 12);
  assert.equal(state.lifetimeGemsEarned, 12);

  state.gems = '90071992547409931234567890';
  const extended = grantGems(state, 10);
  assert.equal(extended.ok, true);
  assert.equal(extended.amount, 10);
  assert.equal(state.gems, '90071992547409931234567900');
  assert.equal(state.lifetimeGemsEarned, 22);
  assert.equal(grantGems(state, 1).ok, true);
});

test('legacy save migration preserves wallet balance without inventing lifetime Gem history', () => {
  const legacy = fresh();
  legacy.version = 9;
  legacy.gems = 275;
  delete legacy.lifetimeGemsEarned;
  const migrated = normalizeSaveData(legacy);
  assert.equal(CURRENT_SAVE_VERSION, 18);
  assert.equal(migrated.version, 18);
  assert.equal(migrated.gems, 275);
  assert.equal(migrated.lifetimeGemsEarned, 0);

  const huge = normalizeSaveData({ ...legacy, gems: '90071992547409931234567890', lifetimeGemsEarned: '90071992547409931234567895' });
  assert.equal(huge.gems, '90071992547409931234567890');
  assert.equal(huge.lifetimeGemsEarned, '90071992547409931234567895');

  const tracked = normalizeSaveData({ ...legacy, lifetimeGemsEarned: 430 });
  assert.equal(tracked.lifetimeGemsEarned, 430);
  assert.equal(normalizeSaveData({ ...legacy, lifetimeGemsEarned: -1 }).lifetimeGemsEarned, 0);
});

test('lifetime Gem milestones progress from recorded earnings and claims add their own reward', () => {
  const state = fresh();
  state.lifetimeGemsEarned = 500;
  const achievement = ACHIEVEMENTS.find(item => item.id === 'gem-earnings-500');
  assert.ok(achievement);
  assert.equal(getAchievementProgress(achievement, state).current, 500);
  evaluateAchievements(state, 3000);
  const balanceBefore = state.gems;
  const result = claimAchievementReward(state, achievement.id, 4000);
  assert.equal(result.ok, true);
  assert.equal(state.gems, balanceBefore + result.rewards.gems);
  assert.equal(state.lifetimeGemsEarned, 500 + result.rewards.gems);
});

test('Tech Point earning and spending remain exact beyond Number.MAX_SAFE_INTEGER', () => {
  const state = fresh();
  state.points = '90071992547409931234567890';
  state.lifetimePoints = '90071992547409931234567890';
  assert.equal(click(state), 7);
  assert.equal(state.points, '90071992547409931234567897');
  assert.equal(state.lifetimePoints, '90071992547409931234567897');
  assert.equal(buyGenerator(state, 0), true);
  assert.equal(state.points, '90071992547409931234567710');
});

test('save migration preserves huge Tech Point balances and lifetime totals', () => {
  const state = normalizeSaveData({
    ...fresh(),
    points: '90071992547409931234567890',
    lifetimePoints: '90071992547409931234567999'
  });
  assert.equal(state.points, '90071992547409931234567890');
  assert.equal(state.lifetimePoints, '90071992547409931234567999');
});

test('save validation accepts decimal-string currency balances without Number coercion', () => {
  const save = normalizeSaveData({
    ...fresh(),
    points: '90071992547409931234567890',
    lifetimePoints: '90071992547409931234567899'
  });
  assert.equal(isValidSavePayload(save), true);
});

test('fixed-point production earns exact Tech Points above Number.MAX_SAFE_INTEGER', () => {
  const state = fresh();
  state.generatorCounts[1] = Number.MAX_SAFE_INTEGER;
  recalculateRate(state);
  const expected = (BigInt(Number.MAX_SAFE_INTEGER) * 6n).toString();
  assert.equal(state.productionRateScaled, (BigInt(expected) * 1_000_000_000n).toString());
  tick(state, 1);
  assert.equal(state.points, expected);
  assert.equal(state.lifetimePoints, expected);
});

test('fixed-point production carries fractional earnings across ticks without floating drift', () => {
  const state = fresh();
  state.perSecond = 0.1;
  for (let i = 0; i < 10; i++) tick(state, 1);
  assert.equal(state.points, 1);
  assert.equal(state.lifetimePoints, 1);
  assert.equal(state.productionRemainder, '0');
});

test('legacy fractional passive progress migrates into the fixed-point carry', () => {
  const migrated = normalizeSaveData({ ...fresh(), passiveProgress: 0.375, productionRemainder: undefined });
  assert.equal(migrated.passiveProgress, 0.375);
  assert.equal(migrated.productionRemainder, '375000000000000');
});

test('offline and active production share the same exact fractional carry', () => {
  const state = fresh();
  state.perSecond = 0.1;
  state.lastSeen = 1000;
  const offline = applyOfflineProgress(state, 2000);
  assert.equal(offline.earned, 0);
  assert.equal(state.productionRemainder, '100000000000000');
  tick(state, 9);
  assert.equal(state.points, 1);
  assert.equal(state.productionRemainder, '0');
});

test('offline production preserves balances beyond Number.MAX_SAFE_INTEGER', () => {
  const state = fresh();
  state.generatorCounts[1] = Number.MAX_SAFE_INTEGER;
  recalculateRate(state);
  state.lastSeen = 1000;
  const result = applyOfflineProgress(state, 2000);
  const expected = (BigInt(Number.MAX_SAFE_INTEGER) * 6n).toString();
  assert.equal(result.earned, expected);
  assert.equal(state.points, expected);
});


test('Save Rank caps at SR 120 and converts every 10 overflow EXP into Gems', () => {
  const state = fresh();
  state.saveRank = { ...normalizeSaveRank(), rank: 119, exp: 0 };
  const result = awardSaveRankExp(state, 'developer', { amount: saveRankThreshold(119) + 25, bypassDailyCap: true, now: 1000 });
  assert.equal(state.saveRank.rank, 120);
  assert.equal(state.saveRank.exp, 5);
  assert.equal(state.gems, 2);
  assert.equal(state.lifetimeGemsEarned, 2);
  assert.deepEqual(result.rankUps, [120]);
  assert.equal(result.convertedGems, 2);
  assert.equal(result.maxRank, true);
  assert.equal(result.nextThreshold, 10);
  const next = awardSaveRankExp(state, 'developer', { amount: 5, bypassDailyCap: true, now: 1001 });
  assert.equal(state.saveRank.rank, 120);
  assert.equal(state.saveRank.exp, 0);
  assert.equal(state.gems, 3);
  assert.equal(next.convertedGems, 1);
});

test('Save Rank normalization clamps ranks above the new maximum', () => {
  assert.equal(normalizeSaveRank({ rank: 999 }).rank, 120);
});

test('save migration converts stored SR 120 overflow EXP into Gems exactly once at the 10-to-1 rate', () => {
  const saved = normalizeSaveData({
    ...fresh(),
    saveRank: { rank: 120, exp: 25, lifetimeExp: 50000 }
  });
  assert.equal(saved.saveRank.rank, 120);
  assert.equal(saved.saveRank.exp, 5);
  assert.equal(saved.gems, 2);
  assert.equal(saved.lifetimeGemsEarned, 2);
  const loadedAgain = normalizeSaveData(saved);
  assert.equal(loadedAgain.gems, 2);
  assert.equal(loadedAgain.saveRank.exp, 5);
});
