import { grantGems } from './currency.js';
import { addCurrencyValue, subtractCurrencyValue, toCurrencyBigInt } from './bigint-currency.js';
import { getWorldPointsPackAmounts } from './currency-store.js';

const DAY_MS = 86400000;
const SPIN_COSTS = Object.freeze({ free: 0, regular: 240, gold: 480 });
const SPIN_TYPES = Object.freeze(Object.keys(SPIN_COSTS));
const dayKey = value => {
  const date = new Date(value);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
};
const validUsed = value => Object.fromEntries(SPIN_TYPES.map(type => [type, value?.[type] === true]));

function seedFor(value) {
  let seed = 2166136261;
  for (const char of String(value)) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  return seed >>> 0;
}

export function getAdaptiveDailyGemReward(balance) {
  const gems = toCurrencyBigInt(balance);
  // Scale against the shop's 100 / 550 / 1,200-Gem bundle tiers so free rewards
  // remain useful without becoming a fixed, economy-breaking faucet.
  if (gems < 100n) return 10;
  if (gems < 550n) return 15;
  if (gems < 1200n) return 25;
  if (gems < 12000n) return 40;
  if (gems < 120000n) return 60;
  return 100;
}

export function normalizeDailySpins(value) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const key = typeof source.dayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(source.dayKey) ? source.dayKey : '';
  const raw = source.pending && typeof source.pending === 'object' ? source.pending : null;
  const pending = raw && SPIN_TYPES.includes(raw.type) && /^\d+$/.test(String(raw.points)) && Number.isSafeInteger(Number(raw.gems)) && Number(raw.gems) > 0
    ? { type: raw.type, cost: SPIN_COSTS[raw.type], points: String(raw.points), gems: Number(raw.gems), dayKey: typeof raw.dayKey === 'string' && /^\\d{4}-\\d{2}-\\d{2}$/.test(raw.dayKey) ? raw.dayKey : key }
    : null;
  return { dayKey: key, used: validUsed(source.used), pending };
}

export function ensureDailySpins(state, now = Date.now()) {
  const current = dayKey(Math.max(0, Number(now) || Date.now()));
  const previous = normalizeDailySpins(state.dailySpins);
  const next = previous.dayKey === current ? previous : { dayKey: current, used: validUsed(null), pending: previous.pending };
  const changed = JSON.stringify(state.dailySpins ?? null) !== JSON.stringify(next);
  state.dailySpins = next;
  return { spins: next, changed, dayKey: current, resetsAt: new Date(new Date(now).getFullYear(), new Date(now).getMonth(), new Date(now).getDate() + 1).getTime() };
}

export function getDailySpinSummary(state, now = Date.now()) {
  const { spins, resetsAt } = ensureDailySpins(state, now);
  return {
    resetsAt,
    spins: SPIN_TYPES.map(type => ({ type, cost: SPIN_COSTS[type], used: spins.used[type], available: !spins.pending && !spins.used[type] && (type === 'free' || toCurrencyBigInt(state.gems) >= BigInt(SPIN_COSTS[type])) })), pending: spins.pending
  };
}

export function spinDailyReward(state, type, now = Date.now()) {
  if (!SPIN_TYPES.includes(type)) return { ok: false, reason: 'invalid-spin' };
  const { spins } = ensureDailySpins(state, now);
  if (spins.used[type]) return { ok: false, reason: 'already-used' };
  if (spins.pending) return { ok: false, reason: 'claim-pending' };
  const cost = SPIN_COSTS[type];
  const balance = subtractCurrencyValue(state.gems, cost);
  if (balance === null) return { ok: false, reason: 'insufficient-gems', cost };
  const packs = getWorldPointsPackAmounts(state.perSecond);
  const base = BigInt(packs.starter);
  const seed = seedFor(spins.dayKey + ':' + type);
  const pointBands = { free: [25, 50, 75, 100], regular: [200, 300, 400, 500], gold: [500, 750, 1000, 1500] };
  const gemMultipliers = { free: 1, regular: 2 + seed % 3, gold: 4 + seed % 4 };
  const points = (base * BigInt(pointBands[type][seed % pointBands[type].length])) / 100n;
  const gems = getAdaptiveDailyGemReward(state.gems) * gemMultipliers[type];
  state.gems = balance;
  spins.pending = { type, cost, points: points.toString(), gems, dayKey: spins.dayKey };
  return { ok: true, ...spins.pending, pending: true };
}

export function claimDailySpinReward(state, type, now = Date.now()) {
  const { spins } = ensureDailySpins(state, now);
  const pending = spins.pending;
  if (!pending || pending.type !== type) return { ok: false, reason: 'no-pending-reward' };
  const gemGrant = grantGems(state, pending.gems);
  if (!gemGrant.ok) return { ok: false, reason: 'gem-grant-failed' };
  state.points = addCurrencyValue(state.points, pending.points);
  state.lifetimePoints = addCurrencyValue(state.lifetimePoints, pending.points);
  spins.used[type] = true;
  spins.pending = null;
  return { ok: true, type, cost: pending.cost, points: pending.points, gems: gemGrant.amount, dayKey: spins.dayKey };
}

export { SPIN_COSTS, SPIN_TYPES };
