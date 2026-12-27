import { addCurrencyValue, compareCurrency, subtractCurrencyValue, toCurrencyBigInt, currencyStateValue, toScaledBigInt, multiplyScaled, scaledRateToNumber, RATE_SCALE, RATE_TIME_SCALE, RATE_DENOMINATOR } from './bigint-currency.js';
import { DEFAULT_SAVE, GENERATORS, CORE_UPGRADES, GEM_SHOP_ITEMS, ACHIEVEMENTS } from '../data/game-data.js';
import { getTeamBonuses, normalizeTeamState } from './team.js';
import { getPetBonuses } from './pets.js';
import { awardSaveRankExp, getPrestigeSaveRankExp, getSaveRankBonuses } from './progression.js';
import { getWorldProductionMultiplier, normalizeWorldState, WORLDS } from './worlds.js';
import { grantGems } from './currency.js';
import { getEconomicScale } from './economy-progression.js';

export const cloneState = state => structuredClone(state);
export const GENERATOR_UPGRADE_MULTIPLIER = 1.65;
// Generator prices use fixed-point BigInt arithmetic so valid late-game prices
// do not turn into Infinity merely because they exceed Number.MAX_SAFE_INTEGER.
const GENERATOR_COST_SCALE = 1_000_000_000_000_000_000n;
const MAX_GENERATOR_COST_EXPONENT = 10_000;
const asSafeCost = value => value <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(value) : value;
function scaledPower(base, exponent) {
  let factor = toScaledBigInt(base, GENERATOR_COST_SCALE);
  let result = GENERATOR_COST_SCALE;
  let remaining = exponent;
  while (remaining > 0) {
    if (remaining % 2 === 1) result = multiplyScaled(result, factor, GENERATOR_COST_SCALE);
    remaining = Math.floor(remaining / 2);
    if (remaining > 0) factor = multiplyScaled(factor, factor, GENERATOR_COST_SCALE);
  }
  return result;
}
function calculateGeneratorCost(baseCost, growth, exponent, state, multiplier = 1) {
  const safeExponent = Math.max(0, Math.floor(Number(exponent) || 0));
  if (!Number.isSafeInteger(safeExponent) || safeExponent > MAX_GENERATOR_COST_EXPONENT) return Infinity;
  const coreDiscount = state ? Math.max(0.7, 1 - (state.permanentDiscountLevel || 0) * 0.03) : 1;
  const gemDiscount = state ? Math.max(0.75, 1 - (state.gemUpgrades?.discount || 0) * 0.05) : 1;
  const teamDiscount = state ? getTeamBonuses(state).discountMultiplier : 1;
  const rankDiscount = state ? getSaveRankBonuses(state).generatorCostMultiplier : 1;
  const discount = Math.max(0.5, coreDiscount * gemDiscount * teamDiscount * rankDiscount);
  let scaled = toScaledBigInt(baseCost * multiplier, GENERATOR_COST_SCALE);
  for (const factor of [
    scaledPower(growth, safeExponent),
    toScaledBigInt(getEconomicScale(state || 0), GENERATOR_COST_SCALE),
    toScaledBigInt(discount, GENERATOR_COST_SCALE)
  ]) scaled = multiplyScaled(scaled, factor, GENERATOR_COST_SCALE);
  const wholeCost = scaled / GENERATOR_COST_SCALE;
  return wholeCost >= 1n ? asSafeCost(wholeCost) : Infinity;
}
export function generatorUpgradeCost(index, level, state = null) {
  const item = GENERATORS[index];
  const safeLevel = Math.max(0, Math.floor(Number(level) || 0));
  if (!item || safeLevel >= 100) return Infinity;
  return calculateGeneratorCost(item.baseCost, 1.9, safeLevel, state, 2);
}
export const generatorCost = (index, owned, state = null) => {
  const item = GENERATORS[index];
  if (!item) return Infinity;
  return calculateGeneratorCost(item.baseCost, item.growth, owned, state);
};
function generatorCostBigInt(index, owned, state) {
  const cost = generatorCost(index, owned, state);
  if (typeof cost === 'bigint') return cost >= 0n ? cost : null;
  if (typeof cost === 'number') return Number.isSafeInteger(cost) && cost >= 0 ? BigInt(cost) : null;
  return null;
}
export const coreUpgradeCost = (upgrade, level) => Math.floor(upgrade.baseCost * (upgrade.costGrowth ** Math.max(0, level)));
const TAP_COST_SCALE = 1_000_000_000_000_000_000n;
export function getTapUpgradeCost(state) {
  const level = Math.max(0, Math.floor(Number(state?.upgradeLevel) || 0));
  if (!Number.isSafeInteger(level) || level > 10_000) return Infinity;
  let scaled = 10n * scaledPower(2.25, level);
  scaled = multiplyScaled(scaled, toScaledBigInt(getEconomicScale(state || 0), TAP_COST_SCALE), TAP_COST_SCALE);
  const cost = scaled / TAP_COST_SCALE;
  return cost >= 1n ? cost : 1n;
}
export function getPrestigeRequirement(state) {
  const worldId = state?.worldState?.activeWorldId || 'home';
  const completed = Math.min(10_000, Math.max(0, Math.floor(Number(state?.worldState?.prestigeCounts?.[worldId]) || 0)));
  return (1_000_000n * (3n ** BigInt(completed))).toString();
}
export const recalculateRate = state => {
  const team = getTeamBonuses(state);
  const pets = getPetBonuses(state);
  const core = 1 + (state.permanentIncomeLevel || 0) * 0.2;
  const gems = 1 + (state.gemUpgrades?.income || 0) * 0.08;
  const rankPerks = getSaveRankBonuses(state);
  const economicScale = getEconomicScale(state);
  const tapUpgradeCost = getTapUpgradeCost(state);
  state.upgradeCost = tapUpgradeCost === Infinity ? Infinity : currencyStateValue(tapUpgradeCost);
  let generatorRate = GENERATORS.reduce((sum, item, index) =>
    sum + BigInt(Math.max(0, Math.floor(Number(state.generatorCounts[index]) || 0))) * multiplyScaled(toScaledBigInt(item.baseRate), toScaledBigInt(Math.pow(GENERATOR_UPGRADE_MULTIPLIER, Math.min(100, Math.max(0, Number(state.generatorUpgradeLevels?.[index]) || 0))))), 0n);
  for (const factor of [economicScale, state.prestigeMultiplier, core, gems, team.incomeMultiplier, pets.incomeMultiplier, rankPerks.incomeMultiplier]) {
    generatorRate = multiplyScaled(generatorRate, toScaledBigInt(factor));
  }
  let tapRate = toCurrencyBigInt(state.perClick, 1n) * RATE_SCALE;
  for (const factor of [
    economicScale,
    state.prestigeMultiplier,
    1 + (state.permanentClickLevel || 0) * 0.25,
    1 + (state.gemUpgrades?.tap || 0) * 0.1,
    team.tapMultiplier,
    pets.tapMultiplier,
    rankPerks.tapMultiplier
  ]) tapRate = multiplyScaled(tapRate, toScaledBigInt(factor));
  const automationRate = multiplyScaled(tapRate, toScaledBigInt(team.autoRate));
  const totalRate = generatorRate + automationRate;
  state.productionRateScaled = totalRate.toString();
  state.perSecond = scaledRateToNumber(totalRate);
  return state.perSecond;
};
export function getProductionBreakdown(state) {
  const team = getTeamBonuses(state);
  const pets = getPetBonuses(state);
  const core = 1 + (state.permanentIncomeLevel || 0) * 0.2;
  const gems = 1 + (state.gemUpgrades?.income || 0) * 0.08;
  const rankPerks = getSaveRankBonuses(state);
  const economicScale = getEconomicScale(state);
  const generatorFactors = [economicScale, state.prestigeMultiplier, core, gems, team.incomeMultiplier, pets.incomeMultiplier, rankPerks.incomeMultiplier].map(value => toScaledBigInt(value));
  const rows = GENERATORS.map((item, index) => {
    let rateScaled = BigInt(Math.max(0, Math.floor(Number(state.generatorCounts[index]) || 0))) * multiplyScaled(toScaledBigInt(item.baseRate), toScaledBigInt(Math.pow(GENERATOR_UPGRADE_MULTIPLIER, Math.min(100, Math.max(0, Number(state.generatorUpgradeLevels?.[index]) || 0)))));
    for (const factor of generatorFactors) rateScaled = multiplyScaled(rateScaled, factor);
    return { id: item.id, name: item.name, rate: scaledRateToNumber(rateScaled), rateScaled: rateScaled.toString(), owned: state.generatorCounts[index] || 0 };
  }).filter(item => item.owned > 0);
  let tapRate = toCurrencyBigInt(state.perClick, 1n) * RATE_SCALE;
  for (const factor of [
    economicScale,
    state.prestigeMultiplier,
    1 + (state.permanentClickLevel || 0) * 0.25,
    1 + (state.gemUpgrades?.tap || 0) * 0.1,
    team.tapMultiplier,
    pets.tapMultiplier,
    rankPerks.tapMultiplier
  ]) tapRate = multiplyScaled(tapRate, toScaledBigInt(factor));
  const automationRate = multiplyScaled(tapRate, toScaledBigInt(team.autoRate));
  if (automationRate > 0n) rows.push({ id: 'team-automation', name: 'Team automation', rate: scaledRateToNumber(automationRate), rateScaled: automationRate.toString(), owned: 1 });
  return rows.sort((a, b) => {
    const left = BigInt(a.rateScaled), right = BigInt(b.rateScaled);
    return left > right ? -1 : left < right ? 1 : 0;
  });
}

export function getAchievementProgress(achievement, state) {
  const raw = typeof achievement?.progress === 'function' ? achievement.progress(state) : { current: 0, target: 1 };
  const target = Math.max(1, Number(raw?.target) || 1);
  const current = Math.max(0, Number(raw?.current) || 0);
  return { current: Math.min(current, target), target, ratio: Math.min(1, current / target) };
}

export function evaluateAchievements(state, now = Date.now()) {
  state.achievements ||= [];
  state.achievementStates ||= {};
  const unlocked = [];
  for (const achievement of ACHIEVEMENTS) {
    const current = state.achievementStates[achievement.id];
    if (current?.status === 'claimed' || current?.status === 'claimable' || state.achievements.includes(achievement.id)) continue;
    if (achievement.test(state)) {
      state.achievementStates[achievement.id] = { status: 'claimable', completedAt: now, claimedAt: null };
      state.achievements.push(achievement.id);
      unlocked.push(achievement);
    }
  }
  return unlocked;
}

/**
 * Claims both achievement rewards as one in-memory save mutation. The caller
 * persists the resulting save object in one IndexedDB put, so the rewards and
 * claimed marker cannot be split across separate writes.
 */
export function claimAchievementReward(state, achievementId, now = Date.now()) {
  const achievement = ACHIEVEMENTS.find(item => item.id === achievementId);
  if (!achievement) return { ok: false, reason: 'unknown-achievement' };
  state.achievementStates ||= {};
  const current = state.achievementStates[achievementId];
  if (current?.status !== 'claimable') return { ok: false, reason: 'not-claimable' };
  const gems = Math.max(0, Math.floor(Number(achievement.gems) || 0));
  const exp = Math.max(0, Math.floor(Number(achievement.saveRankExp) || 0));
  if (gems <= 0 || exp <= 0) return { ok: false, reason: 'invalid-reward' };
  const rankAward = awardSaveRankExp(state, 'achievement', {
    amount: exp, uniqueKey: 'achievement:' + achievementId, bypassDailyCap: true, now
  });
  if (!rankAward.ok) return { ok: false, reason: rankAward.reason };
  const gemGrant = grantGems(state, gems);
  if (!gemGrant.ok || gemGrant.amount !== gems) return { ok: false, reason: gemGrant.reason || 'reward-failed' };
  state.achievementStates[achievementId] = { ...current, status: 'claimed', claimedAt: now, reward: { gems, saveRankExp: exp } };
  return { ok: true, achievement, rewards: { gems, saveRankExp: exp }, rankUps: rankAward.rankUps };
}
export function click(state) {
  const economicScaleBefore = getEconomicScale(state);
  const team = getTeamBonuses(state);
  const pets = getPetBonuses(state);
  const rankPerks = getSaveRankBonuses(state);
  let earnedScaled = toCurrencyBigInt(state.perClick, 1n) * RATE_SCALE;
  for (const factor of [
    getEconomicScale(state), state.prestigeMultiplier,
    1 + (state.permanentClickLevel || 0) * 0.25,
    1 + (state.gemUpgrades?.tap || 0) * 0.1,
    team.tapMultiplier, pets.tapMultiplier, rankPerks.tapMultiplier
  ]) earnedScaled = multiplyScaled(earnedScaled, toScaledBigInt(factor), RATE_SCALE);
  let earned = earnedScaled / RATE_SCALE;
  if (earned < 1n) earned = 1n;
  state.points = addCurrencyValue(state.points, earned); state.lifetimePoints = addCurrencyValue(state.lifetimePoints, earned); state.totalClicks += 1;
  const rank = state.saveRank || (state.saveRank = {});
  rank.tapProgress = (Number(rank.tapProgress) || 0) + 1;
  if (rank.tapProgress >= 25) { rank.tapProgress -= 25; awardSaveRankExp(state, 'tap', { amount: 1 }); }
  evaluateAchievements(state);
  if (state.productionRateScaled !== '0' && Math.abs(getEconomicScale(state) - economicScaleBefore) >= 0.001) recalculateRate(state);
  return currencyStateValue(earned);
}
function accrueProduction(state, elapsedMicros, productionMultiplier = 1) {
  const storedRate = typeof state.productionRateScaled === 'string' && /^\d+$/.test(state.productionRateScaled) ? BigInt(state.productionRateScaled) : 0n;
  const rate = storedRate > 0n || !(Number(state.perSecond) > 0) ? storedRate : toScaledBigInt(state.perSecond);
  const multiplier = toScaledBigInt(productionMultiplier);
  const effectiveRate = multiplyScaled(rate, multiplier);
  const previousRemainder = toCurrencyBigInt(state.productionRemainder);
  const numerator = effectiveRate * elapsedMicros + previousRemainder;
  const earned = numerator / RATE_DENOMINATOR;
  const remainder = numerator % RATE_DENOMINATOR;
  state.productionRemainder = remainder.toString();
  state.passiveProgress = Number(remainder) / Number(RATE_DENOMINATOR);
  if (earned > 0n) {
    state.points = addCurrencyValue(state.points, earned);
    state.lifetimePoints = addCurrencyValue(state.lifetimePoints, earned);
    evaluateAchievements(state);
  }
  return earned;
}

export function tick(state, seconds, productionMultiplier = 1) {
  const safeSeconds = Math.max(0, Math.min(Number(seconds) || 0, 60));
  const safeProductionMultiplier = Number.isFinite(Number(productionMultiplier))
    ? Math.max(0, Math.min(Number(productionMultiplier), 10)) : 1;
  const elapsedMicros = BigInt(Math.max(0, Math.round(safeSeconds * Number(RATE_TIME_SCALE))));
  const economicScaleBefore = getEconomicScale(state);
  const earned = accrueProduction(state, elapsedMicros, safeProductionMultiplier);
  if (state.productionRateScaled !== '0' && getEconomicScale(state) !== economicScaleBefore) recalculateRate(state);
  state.saveRank ||= {};
  // Seasonal production bonuses must not accelerate real active-playtime rewards.
  state.saveRank.activeSeconds = (Number(state.saveRank.activeSeconds) || 0) + safeSeconds;
  state.saveRank.lifetimeActiveSeconds = Math.max(0, Number(state.saveRank.lifetimeActiveSeconds) || 0) + safeSeconds;
  while (state.saveRank.activeSeconds >= 300) {
    state.saveRank.activeSeconds -= 300;
    awardSaveRankExp(state, 'activeTime', { amount: 1 });
  }
  return earned <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(earned) : earned.toString();
}
/**
 * Calculates a generator purchase result without mutating the live save.
 */
export function getGeneratorPurchasePreview(state, index, requestedQuantity = 1, { previewUnaffordable = false } = {}) {
  if (!GENERATORS[index]) return null;
  const owned = Math.max(0, Number(state.generatorCounts[index]) || 0);
  const maxMode = requestedQuantity === 'MAX';
  const wanted = maxMode ? 10000 : Math.max(1, Math.min(100, Math.floor(Number(requestedQuantity) || 1)));
  const available = toCurrencyBigInt(state.points);
  const previewState = cloneState(state);
  recalculateRate(previewState);
  // The generator card displays this generator's own production row, not
  // total game production. Keep the prediction on that same measurement.
  const generatorId = GENERATORS[index].id;
  const currentRateScaled = BigInt(getProductionBreakdown(previewState).find(row => row.id === generatorId)?.rateScaled || 0);
  let totalCost = 0n, count = 0;
  while (count < wanted) {
    const nextCost = generatorCostBigInt(index, owned + count, state);
    if (nextCost === null || (!previewUnaffordable && totalCost + nextCost > available)) break;
    totalCost += nextCost; count++;
  }
  const affordable = count > 0 && (maxMode || count === wanted) && totalCost <= available;
  if (!count || (!maxMode && count < wanted) || (!affordable && !previewUnaffordable)) {
    return { affordable: false, count, cost: totalCost.toString(), currentRateScaled: currentRateScaled.toString() };
  }
  previewState.generatorCounts[index] = owned + count;
  recalculateRate(previewState);
  const projectedRateScaled = BigInt(getProductionBreakdown(previewState).find(row => row.id === generatorId)?.rateScaled || 0);
  const gainRateScaled = projectedRateScaled > currentRateScaled ? projectedRateScaled - currentRateScaled : 0n;
  const percentHundredths = currentRateScaled > 0n ? gainRateScaled * 10000n / currentRateScaled : null;
  return { affordable, count, cost: totalCost.toString(), currentRateScaled: currentRateScaled.toString(), projectedRateScaled: projectedRateScaled.toString(), gainRateScaled: gainRateScaled.toString(), percent: percentHundredths === null ? null : (percentHundredths / 100n).toString() + '.' + (percentHundredths % 100n).toString().padStart(2, '0') };
}
export function buyGenerator(state, index, requestedQuantity = 1) {
  if (!GENERATORS[index]) return false;
  const owned = Math.max(0, Number(state.generatorCounts[index]) || 0);
  const available = toCurrencyBigInt(state.points);
  const maxMode = requestedQuantity === 'MAX';
  const quantity = maxMode ? 10000 : Math.max(1, Math.min(100, Math.floor(Number(requestedQuantity) || 1)));
  let totalCost = 0n, count = 0;
  while (count < quantity) {
    const cost = generatorCostBigInt(index, owned + count, state);
    if (cost === null || totalCost + cost > available) break;
    totalCost += cost;
    count++;
  }
  if (!count) return false;
  state.points = subtractCurrencyValue(state.points, totalCost);
  state.generatorCounts[index] = owned + count;
  recalculateRate(state);
  for (let i = 0; i < count; i++) awardSaveRankExp(state, 'generatorPurchase', { amount: 3 });
  evaluateAchievements(state);
  return true;
}
export function buyGeneratorUpgrade(state, index) {
  if (!GENERATORS[index] || !(Number(state.generatorCounts?.[index]) > 0)) return false;
  state.generatorUpgradeLevels ||= Array(GENERATORS.length).fill(0);
  const level = Math.max(0, Math.floor(Number(state.generatorUpgradeLevels[index]) || 0));
  const cost = generatorUpgradeCost(index, level, state);
  if (!(typeof cost === 'bigint' ? cost >= 1n : Number.isSafeInteger(cost) && cost >= 1) || compareCurrency(state.points, cost) < 0) return false;
  state.points = subtractCurrencyValue(state.points, cost);
  state.generatorUpgradeLevels[index] = level + 1;
  recalculateRate(state);
  awardSaveRankExp(state, 'generatorUpgrade', { amount: 4 });
  evaluateAchievements(state);
  return true;
}
export function buyTapUpgrade(state) {
  const cost = getTapUpgradeCost(state);
  if (compareCurrency(state.points, cost) < 0) return false;
  state.points = subtractCurrencyValue(state.points, cost);
  state.upgradeLevel += 1;
  state.perClick = currencyStateValue(toCurrencyBigInt(state.perClick, 1n) * 2n);
  recalculateRate(state);
  awardSaveRankExp(state, 'tapUpgrade', { amount: 2 });
  return true;
}
export function gemShopCost(item, level = 0) {
  if (!item || !Array.isArray(item.costs)) return Infinity;
  return item.costs[Math.max(0, Math.floor(level))] ?? Infinity;
}
export function buyGemShopItem(state, id) {
  const item = GEM_SHOP_ITEMS.find(entry => entry.id === id);
  if (!item) return false;
  state.gemUpgrades ||= {};
  const level = Math.max(0, Math.floor(Number(state.gemUpgrades[item.effect]) || 0));
  if (level >= item.maxLevel) return false;
  const cost = gemShopCost(item, level);
  if (compareCurrency(state.gems, cost) < 0) return false;
  state.gems = subtractCurrencyValue(state.gems, cost);
  state.gemUpgrades[item.effect] = level + 1;
  if (item.effect === 'income') recalculateRate(state);
  awardSaveRankExp(state, 'gemUpgrade', { amount: 2 });
  return true;
}
export function buyCoreUpgrade(state, id) {
  const upgrade = CORE_UPGRADES.find(item => item.id === id);
  if (!upgrade) return false;
  const key = upgrade.effect === 'tap' ? 'permanentClickLevel' : upgrade.effect === 'income' ? 'permanentIncomeLevel' : 'permanentDiscountLevel';
  const level = state[key] || 0;
  if (level >= upgrade.maxLevel) return false;
  const cost = coreUpgradeCost(upgrade, level);
  if (state.cores < cost) return false;
  state.cores -= cost; state[key] = level + 1;
  recalculateRate(state); awardSaveRankExp(state, 'coreUpgrade', { amount: 5 }); evaluateAchievements(state); return true;
}
export function prestige(state, now = Date.now()) {
  const prestigeCost = getPrestigeRequirement(state);
  if (compareCurrency(state.points, prestigeCost) < 0) return false;
  const worldState = normalizeWorldState(state.worldState, state.prestige, state.saveRank?.rank);
  const activeWorldId = worldState.activeWorldId || 'home';
  worldState.prestigeCounts[activeWorldId] = (worldState.prestigeCounts[activeWorldId] || 0) + 1;
  worldState.unlocked = [...new Set(['home', ...worldState.unlocked, ...WORLDS.filter(world => !world.requiredPrestige || worldState.prestigeCounts[world.requiredInWorld] >= world.requiredPrestige).map(world => world.id)])];
  state.worldState = worldState;
  const nextPrestige = (Number(state.prestige) || 0) + 1;
  awardSaveRankExp(state, 'prestige', { amount: getPrestigeSaveRankExp(state), uniqueKey: 'prestige:' + nextPrestige, bypassDailyCap: true, now });
  state.prestige = nextPrestige; state.cores += 1; state.prestigeMultiplier = getWorldProductionMultiplier(state);
  const nextPrestigeRequirement = BigInt(getPrestigeRequirement(state));
  state.prestigeCost = nextPrestigeRequirement <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(nextPrestigeRequirement) : Number.MAX_SAFE_INTEGER;
  state.points = 0; state.perClick = 1; state.upgradeCost = 10; state.upgradeLevel = 0;
  state.generatorCounts = Array(GENERATORS.length).fill(0); state.generatorUpgradeLevels = Array(GENERATORS.length).fill(0); state.passiveProgress = 0; state.productionRemainder = '0';
  // Team roster, hiring slots, employee levels and permanent perks deliberately survive prestige.
  normalizeTeamState(state);
  recalculateRate(state); evaluateAchievements(state); return true;
}
export function applyOfflineProgress(state, now = Date.now(), productionMultiplier = 1) {
  const safeProductionMultiplier = Number.isFinite(Number(productionMultiplier)) ? Math.max(0, Math.min(Number(productionMultiplier), 10)) : 1;
  const previous = Number(state.lastSeen) || now;
  const elapsed = Math.max(0, Math.min((now - previous) / 1000, 8 * 60 * 60));
  const elapsedMicros = BigInt(Math.max(0, Math.round(elapsed * Number(RATE_TIME_SCALE))));
  const sources = getProductionBreakdown(state);
  const totalRate = sources.reduce((sum, item) => sum + BigInt(item.rateScaled || '0'), 0n);
  const team = getTeamBonuses(state);
  const bonuses = [
    ['Celebration boost', safeProductionMultiplier],
    ['Economic stage', getEconomicScale(state)],
    ['Prestige', Number(state.prestigeMultiplier) || 1],
    ['Core income', 1 + (Number(state.permanentIncomeLevel) || 0) * 0.2],
    ['Gem income', 1 + (Number(state.gemUpgrades?.income) || 0) * 0.08],
    ['Team income', Number(team.incomeMultiplier) || 1],
    ['Save Rank income', Number(getSaveRankBonuses(state).incomeMultiplier) || 1]
  ];
  let earned = 0n;
  let remainingMicros = elapsedMicros;
  while (remainingMicros > 0n) {
    const chunk = remainingMicros > RATE_TIME_SCALE ? RATE_TIME_SCALE : remainingMicros;
    const scaleBefore = getEconomicScale(state);
    earned += accrueProduction(state, chunk, safeProductionMultiplier);
    remainingMicros -= chunk;
    if (state.productionRateScaled !== '0' && Math.abs(getEconomicScale(state) - scaleBefore) >= 0.001) {
      recalculateRate(state);
    }
  }
  if (state.productionRateScaled !== '0') recalculateRate(state);
  const sourceEarnings = sources.map(item => ({
    name: item.name,
    rate: item.rateScaled,
    earned: totalRate > 0n ? (earned * BigInt(item.rateScaled || '0') / totalRate).toString() : '0'
  }));
  state.lastSeen = now;
  evaluateAchievements(state);
  return {
    elapsed,
    earned: earned <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(earned) : earned.toString(),
    sources: sourceEarnings,
    bonuses
  };
}
export function newGame() { return cloneState(DEFAULT_SAVE); }
