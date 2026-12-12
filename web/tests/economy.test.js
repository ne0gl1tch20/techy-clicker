import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SAVE, CORE_UPGRADES, ACHIEVEMENTS } from '../src/data/game-data.js';
import { buyGenerator, buyTapUpgrade, buyCoreUpgrade, buyGemShopItem, gemShopCost, click, generatorCost, prestige, recalculateRate, getProductionBreakdown, tick, applyOfflineProgress, evaluateAchievements, claimAchievementReward, getAchievementProgress } from '../src/core/economy.js';
import { GEM_SHOP_ITEMS } from '../src/data/game-data.js';
import { awardSaveRankExp, saveRankThreshold, getPrestigeSaveRankExp, normalizeSaveRank } from '../src/core/progression.js';
const fresh = () => structuredClone(DEFAULT_SAVE);

test('manual tap increments points, lifetime and tap count without auto-claiming achievements', () => {
  const state = fresh(); assert.equal(click(state), 1);
  assert.equal(state.points, 1); assert.equal(state.lifetimePoints, 1); assert.equal(state.totalClicks, 1);
});
test('generator purchase uses geometric cost and adds production without auto-granting achievement rewards', () => {
  const state = fresh(); state.points = 25;
  assert.equal(generatorCost(0, 0, state), 25); assert.equal(buyGenerator(state, 0), true);
  assert.equal(state.points, 0); assert.equal(state.generatorCounts[0], 1); assert.equal(state.achievementStates['first-machine'].status, 'claimable'); assert.equal(state.perSecond, 1); assert.equal(state.saveRank.exp, 3);
});
test('passive income preserves fractional progress', () => {
  const state = fresh(); state.perSecond = 2.5;
  tick(state, 1); tick(state, 1); assert.equal(state.points, 5); assert.equal(state.passiveProgress, 0);
});
test('tap upgrade doubles tap strength and scales its next cost', () => {
  const state = fresh(); state.points = 10;
  assert.equal(buyTapUpgrade(state), true); assert.equal(state.perClick, 2); assert.equal(state.upgradeCost, 23); assert.equal(state.saveRank.exp, 2);
});
test('prestige resets run progress and retains lifetime without auto-granting milestone rewards', () => {
  const state = fresh(); state.points = 1_000_000; state.lifetimePoints = 1_500_000;
  assert.equal(prestige(state), true); assert.equal(state.points, 0); assert.equal(state.prestige, 1);
  assert.equal(state.cores, 1); assert.equal(state.lifetimePoints, 1_500_000); assert.equal(state.achievementStates['first-prestige'].status, 'claimable'); assert.equal(state.saveRank.lifetimeExp, 50); assert.equal(state.saveRank.rank, 1);
  assert.equal(state.prestigeMultiplier, 1.25);
});
test('Core upgrades spend Cores, improve stats and persist through prestige', () => {
  const state = fresh(); state.cores = 3;
  assert.equal(buyCoreUpgrade(state, 'core-tap'), true);
  assert.equal(state.cores, 2); assert.equal(state.permanentClickLevel, 1);
  assert.equal(click(state), 1); assert.equal(state.points, 1);
  state.points = 1_000_000; assert.equal(prestige(state), true);
  assert.equal(state.permanentClickLevel, 1);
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
  assert.ok(Math.abs(recalculateRate(state) - 14.4) < 1e-9);
});
test('configured progression identifiers are unique', () => {
  assert.equal(new Set(ACHIEVEMENTS.map(a => a.id)).size, ACHIEVEMENTS.length);
  assert.equal(new Set(CORE_UPGRADES.map(a => a.id)).size, CORE_UPGRADES.length);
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
    rank: 1, exp: 0, lifetimeExp: 20, tapProgress: 2, activeSeconds: 100,
    dailyAwards: { day: '', totals: {} }, awardKeys: ['a']
  });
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
