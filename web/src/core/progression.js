export const MAX_SAVE_RANK = 120;
// At the max rank, every 10 overflow EXP converts into 1 Gem.
export const SAVE_RANK_GEM_CONVERSION_RATE = 10;

export const SAVE_RANK_DAILY_CAPS = Object.freeze({
  tap: 10, activeTime: 5, generatorPurchase: 15, tapUpgrade: 10,
  gemUpgrade: 10, coreUpgrade: 20, teamAction: 15, minigame: 15,
  dailyReward: 2, eventReward: 15, wish: 10
});

import { grantGems } from './currency.js';

const finiteNumber = value => Number.isFinite(Number(value)) ? Number(value) : 0;
const safeWholeNumber = value => Number.isSafeInteger(Math.floor(finiteNumber(value))) ? Math.max(0, Math.floor(finiteNumber(value))) : 0;

export function saveRankThreshold(rank) {
  const safeRank = Math.max(1, safeWholeNumber(rank) || 1);
  return 100 + (safeRank - 1) * 50;
}

export function normalizeSaveRank(value = {}) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const daily = source.dailyAwards && typeof source.dailyAwards === 'object' ? source.dailyAwards : {};
  const totals = daily.totals && typeof daily.totals === 'object' ? daily.totals : {};
  return {
    rank: Math.min(MAX_SAVE_RANK, Math.max(1, safeWholeNumber(source.rank) || 1)),
    exp: safeWholeNumber(source.exp),
    lifetimeExp: safeWholeNumber(source.lifetimeExp),
    tapProgress: safeWholeNumber(source.tapProgress) % 25,
    activeSeconds: Math.max(0, finiteNumber(source.activeSeconds)) % 300,
    lifetimeActiveSeconds: Math.max(0, finiteNumber(source.lifetimeActiveSeconds)),
    dailyAwards: { day: typeof daily.day === 'string' ? daily.day : '', totals: Object.fromEntries(Object.entries(totals).map(([key, amount]) => [key, safeWholeNumber(amount)])) },
    awardKeys: Array.isArray(source.awardKeys) ? [...new Set(source.awardKeys.filter(key => typeof key === 'string'))].slice(-100) : []
  };
}

function localDayKey(now) {
  const date = new Date(now);
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
}

export function awardSaveRankExp(state, action, options = {}) {
  const now = Number.isFinite(Number(options.now)) ? Number(options.now) : Date.now();
  const rank = normalizeSaveRank(state.saveRank);
  const amount = Math.max(0, Math.floor(Number(options.amount ?? 1) || 0));
  if (!amount) return { ok: false, reason: 'invalid-amount', awarded: 0, rankUps: [] };
  const uniqueKey = typeof options.uniqueKey === 'string' ? options.uniqueKey : '';
  if (uniqueKey && rank.awardKeys.includes(uniqueKey)) return { ok: false, reason: 'duplicate', awarded: 0, rankUps: [] };
  const day = localDayKey(now);
  if (rank.dailyAwards.day !== day) rank.dailyAwards = { day, totals: {} };
  let awarded = amount;
  if (!options.bypassDailyCap) {
    const cap = SAVE_RANK_DAILY_CAPS[action] ?? 0;
    const used = rank.dailyAwards.totals[action] || 0;
    awarded = Math.min(amount, Math.max(0, cap - used));
    if (!awarded) { state.saveRank = rank; return { ok: false, reason: 'daily-cap', awarded: 0, rankUps: [] }; }
    rank.dailyAwards.totals[action] = used + awarded;
  }
  if (uniqueKey) rank.awardKeys.push(uniqueKey);
  rank.exp += awarded;
  rank.lifetimeExp += awarded;
  const rankUps = [];
  while (rank.rank < MAX_SAVE_RANK && rank.exp >= saveRankThreshold(rank.rank)) {
    rank.exp -= saveRankThreshold(rank.rank);
    rank.rank += 1;
    rankUps.push(rank.rank);
  }
  let convertedGems = 0;
  if (rank.rank >= MAX_SAVE_RANK && rank.exp >= SAVE_RANK_GEM_CONVERSION_RATE) {
    convertedGems = Math.floor(rank.exp / SAVE_RANK_GEM_CONVERSION_RATE);
    rank.exp %= SAVE_RANK_GEM_CONVERSION_RATE;
    grantGems(state, convertedGems);
  }
  state.saveRank = rank;
  return {
    ok: true, awarded, rankUps, rank: rank.rank, exp: rank.exp,
    convertedGems, maxRank: rank.rank >= MAX_SAVE_RANK,
    nextThreshold: rank.rank >= MAX_SAVE_RANK ? SAVE_RANK_GEM_CONVERSION_RATE : saveRankThreshold(rank.rank)
  };
}


export const SLOT_PROGRESSION_PERKS = Object.freeze([
  { level: 2, id: 'tap-calibration', name: 'Tap Calibration', description: 'Tap power +5%', tapMultiplier: 1.05 },
  { level: 3, id: 'idle-optimizer', name: 'Idle Optimizer', description: 'Passive production +5%', incomeMultiplier: 1.05 },
  { level: 5, id: 'smart-routing', name: 'Smart Routing', description: 'Generator costs -3%', generatorCostMultiplier: 0.97 },
  { level: 8, id: 'precision-click', name: 'Precision Click', description: 'Tap power +5%', tapMultiplier: 1.05 },
  { level: 10, id: 'parallel-processing', name: 'Parallel Processing', description: 'Passive production +5%', incomeMultiplier: 1.05 }
]);

// Former Save Slot perks now belong to Save Rank milestones. Their original
// unlock ranks are retained so migrated saves keep every earned bonus.
export const SAVE_RANK_PERKS = Object.freeze([
  { rank: 2, id: 'tap-calibration', name: 'Tap Calibration', description: 'Tap power +5%', tapMultiplier: 1.05 },
  { rank: 3, id: 'idle-optimizer', name: 'Idle Optimizer', description: 'Passive production +5%', incomeMultiplier: 1.05 },
  { rank: 5, id: 'smart-routing', name: 'Smart Routing', description: 'Generator costs -3%', generatorCostMultiplier: 0.97 },
  { rank: 8, id: 'precision-click', name: 'Precision Click', description: 'Tap power +5%', tapMultiplier: 1.05 },
  { rank: 10, id: 'parallel-processing', name: 'Parallel Processing', description: 'Passive production +5%', incomeMultiplier: 1.05 }
]);

export function getSaveRankPerks(rank) {
  const safeRank = Math.max(1, Math.floor(Number(rank) || 1));
  return SAVE_RANK_PERKS.filter(perk => perk.rank === safeRank);
}

export function getSaveRankBonuses(state) {
  const rank = normalizeSaveRank(state?.saveRank).rank;
  return SAVE_RANK_PERKS.filter(perk => perk.rank <= rank).reduce((bonus, perk) => ({
    tapMultiplier: bonus.tapMultiplier * (perk.tapMultiplier || 1),
    incomeMultiplier: bonus.incomeMultiplier * (perk.incomeMultiplier || 1),
    generatorCostMultiplier: bonus.generatorCostMultiplier * (perk.generatorCostMultiplier || 1)
  }), { tapMultiplier: 1, incomeMultiplier: 1, generatorCostMultiplier: 1 });
}

// Compatibility alias for older imports. This now reads Save Rank only.
export const getSaveSlotProgressionBonuses = getSaveRankBonuses;

export function getPrestigeSaveRankExp(state) {
  return 50 + Math.max(0, Math.floor(Number(state?.prestige) || 0)) * 25;
}
