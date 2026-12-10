import { DEFAULT_SAVE, GENERATORS, CORE_UPGRADES, ACHIEVEMENTS } from '../data/game-data.js';

export const cloneState = state => structuredClone(state);
export const generatorCost = (index, owned, state = null) => {
  const item = GENERATORS[index];
  if (!item) return Infinity;
  const discount = state ? Math.max(0.7, 1 - (state.permanentDiscountLevel || 0) * 0.03) : 1;
  return Math.max(1, Math.floor(item.baseCost * (item.growth ** Math.max(0, owned)) * discount));
};
export const coreUpgradeCost = (upgrade, level) => Math.floor(upgrade.baseCost * (upgrade.costGrowth ** Math.max(0, level)));
export const recalculateRate = state => {
  const base = GENERATORS.reduce((sum, item, index) => sum + (state.generatorCounts[index] || 0) * item.baseRate, 0);
  state.perSecond = base * state.prestigeMultiplier * (1 + (state.permanentIncomeLevel || 0) * 0.2);
  return state.perSecond;
};
export function evaluateAchievements(state) {
  state.achievements ||= [];
  const unlocked = [];
  for (const achievement of ACHIEVEMENTS) {
    if (!state.achievements.includes(achievement.id) && achievement.test(state)) {
      state.achievements.push(achievement.id);
      state.points += achievement.reward;
      state.lifetimePoints += achievement.reward;
      unlocked.push(achievement);
    }
  }
  return unlocked;
}
export function click(state) {
  const earned = Math.max(1, Math.floor(state.perClick * state.prestigeMultiplier * (1 + (state.permanentClickLevel || 0) * 0.25)));
  state.points += earned; state.lifetimePoints += earned; state.totalClicks += 1;
  evaluateAchievements(state);
  return earned;
}
export function tick(state, seconds) {
  const safeSeconds = Math.max(0, Math.min(Number(seconds) || 0, 60));
  state.passiveProgress += state.perSecond * safeSeconds;
  const earned = Math.floor(state.passiveProgress);
  if (earned > 0) {
    state.points += earned; state.lifetimePoints += earned; state.passiveProgress -= earned;
    evaluateAchievements(state);
  }
  return earned;
}
export function buyGenerator(state, index) {
  if (!GENERATORS[index]) return false;
  const cost = generatorCost(index, state.generatorCounts[index] || 0, state);
  if (state.points < cost) return false;
  state.points -= cost; state.generatorCounts[index] = (state.generatorCounts[index] || 0) + 1;
  recalculateRate(state); evaluateAchievements(state); return true;
}
export function buyTapUpgrade(state) {
  if (state.points < state.upgradeCost) return false;
  state.points -= state.upgradeCost; state.upgradeLevel += 1; state.perClick *= 2;
  state.upgradeCost = Math.floor(state.upgradeCost * 2.35); return true;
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
  recalculateRate(state); evaluateAchievements(state); return true;
}
export function prestige(state) {
  if (state.points < state.prestigeCost) return false;
  state.prestige += 1; state.cores += 1; state.prestigeMultiplier = 1 + state.prestige * 0.25;
  state.points = 0; state.perClick = 1; state.upgradeCost = 10; state.upgradeLevel = 0;
  state.generatorCounts = [0, 0, 0, 0, 0, 0]; state.passiveProgress = 0;
  recalculateRate(state); evaluateAchievements(state); return true;
}
export function applyOfflineProgress(state, now = Date.now()) {
  const previous = Number(state.lastSeen) || now;
  const elapsed = Math.max(0, Math.min((now - previous) / 1000, 8 * 60 * 60));
  const earned = Math.floor(elapsed * state.perSecond);
  state.points += earned; state.lifetimePoints += earned; state.lastSeen = now;
  evaluateAchievements(state);
  return { elapsed, earned };
}
export function newGame() { return cloneState(DEFAULT_SAVE); }
