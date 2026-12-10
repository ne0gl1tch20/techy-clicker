import { DEFAULT_SAVE, GENERATORS } from '../data/game-data.js';

export const cloneState = state => structuredClone(state);
export const generatorCost = (index, owned) => Math.floor(GENERATORS[index].baseCost * (GENERATORS[index].growth ** owned));
export const recalculateRate = state => {
  const base = GENERATORS.reduce((sum, item, index) => sum + (state.generatorCounts[index] || 0) * item.baseRate, 0);
  state.perSecond = base * state.prestigeMultiplier * (1 + state.permanentIncomeLevel * 0.2);
  return state.perSecond;
};
export function click(state) {
  const earned = Math.max(1, Math.floor(state.perClick * state.prestigeMultiplier * (1 + state.permanentClickLevel * 0.25)));
  state.points += earned; state.lifetimePoints += earned; state.totalClicks += 1;
  return earned;
}
export function tick(state, seconds) {
  const safeSeconds = Math.max(0, Math.min(seconds, 60));
  state.passiveProgress += state.perSecond * safeSeconds;
  const earned = Math.floor(state.passiveProgress);
  if (earned > 0) { state.points += earned; state.lifetimePoints += earned; state.passiveProgress -= earned; }
  return earned;
}
export function buyGenerator(state, index) {
  if (!GENERATORS[index]) return false;
  const cost = generatorCost(index, state.generatorCounts[index] || 0);
  if (state.points < cost) return false;
  state.points -= cost; state.generatorCounts[index] = (state.generatorCounts[index] || 0) + 1;
  recalculateRate(state); return true;
}
export function buyTapUpgrade(state) {
  if (state.points < state.upgradeCost) return false;
  state.points -= state.upgradeCost; state.upgradeLevel += 1; state.perClick *= 2;
  state.upgradeCost = Math.floor(state.upgradeCost * 2.35); return true;
}
export function prestige(state) {
  if (state.points < state.prestigeCost) return false;
  state.prestige += 1; state.cores += 1; state.prestigeMultiplier = 1 + state.prestige * 0.25;
  state.points = 0; state.perClick = 1; state.upgradeCost = 10; state.upgradeLevel = 0;
  state.generatorCounts = [0, 0, 0, 0, 0, 0]; state.passiveProgress = 0;
  recalculateRate(state); return true;
}
export function applyOfflineProgress(state, now = Date.now()) {
  const elapsed = Math.max(0, Math.min((now - (state.lastSeen || now)) / 1000, 8 * 60 * 60));
  const earned = Math.floor(elapsed * state.perSecond);
  state.points += earned; state.lifetimePoints += earned; state.lastSeen = now;
  return { elapsed, earned };
}
export function newGame() { return cloneState(DEFAULT_SAVE); }
