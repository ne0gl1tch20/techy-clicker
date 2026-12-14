export const SAVE_RANK_DAILY_CAPS = Object.freeze({
  tap: 10, activeTime: 5, generatorPurchase: 15, tapUpgrade: 10,
  gemUpgrade: 10, coreUpgrade: 20, teamAction: 15, minigame: 15,
  dailyReward: 2, eventReward: 15, wish: 10
});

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
    rank: Math.max(1, safeWholeNumber(source.rank) || 1),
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
  const slotAward = awardSaveSlotProgressionExp(state, action, { ...options, amount, now });
  const day = localDayKey(now);
  if (rank.dailyAwards.day !== day) rank.dailyAwards = { day, totals: {} };
  let awarded = amount;
  if (!options.bypassDailyCap) {
    const cap = SAVE_RANK_DAILY_CAPS[action] ?? 0;
    const used = rank.dailyAwards.totals[action] || 0;
    awarded = Math.min(amount, Math.max(0, cap - used));
    if (!awarded) { state.saveRank = rank; return { ok: false, reason: 'daily-cap', awarded: 0, rankUps: [], slotAward }; }
    rank.dailyAwards.totals[action] = used + awarded;
  }
  if (uniqueKey) rank.awardKeys.push(uniqueKey);
  rank.exp += awarded;
  rank.lifetimeExp += awarded;
  const rankUps = [];
  while (rank.exp >= saveRankThreshold(rank.rank)) {
    rank.exp -= saveRankThreshold(rank.rank);
    rank.rank += 1;
    rankUps.push(rank.rank);
  }
  state.saveRank = rank;
  return { ok: true, awarded, rankUps, rank: rank.rank, exp: rank.exp, nextThreshold: saveRankThreshold(rank.rank), slotAward };
}


export const SLOT_PROGRESSION_PERKS = Object.freeze([
  { level: 2, id: 'tap-calibration', name: 'Tap Calibration', description: 'Tap power +5%', tapMultiplier: 1.05 },
  { level: 3, id: 'idle-optimizer', name: 'Idle Optimizer', description: 'Passive production +5%', incomeMultiplier: 1.05 },
  { level: 5, id: 'smart-routing', name: 'Smart Routing', description: 'Generator costs -3%', generatorCostMultiplier: 0.97 },
  { level: 8, id: 'precision-click', name: 'Precision Click', description: 'Tap power +5%', tapMultiplier: 1.05 },
  { level: 10, id: 'parallel-processing', name: 'Parallel Processing', description: 'Passive production +5%', incomeMultiplier: 1.05 }
]);

export function saveSlotLevelThreshold(level) {
  const safeLevel = Math.max(1, Math.floor(Number(level) || 1));
  return 100 + (safeLevel - 1) * 50;
}

export function normalizePendingSaveSlotReveals(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map(level => Math.floor(Number(level)))
    .filter(level => Number.isSafeInteger(level) && level >= 2))]
    .sort((a, b) => a - b);
}

export function normalizeSaveSlotProgression(value = {}) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const daily = source.dailyAwards && typeof source.dailyAwards === 'object' ? source.dailyAwards : {};
  const totals = daily.totals && typeof daily.totals === 'object' ? daily.totals : {};
  return {
    level: Math.max(1, safeWholeNumber(source.level) || 1),
    exp: safeWholeNumber(source.exp),
    lifetimeExp: safeWholeNumber(source.lifetimeExp),
    dailyAwards: {
      day: typeof daily.day === 'string' ? daily.day : '',
      totals: Object.fromEntries(Object.entries(totals).map(([key, amount]) => [key, safeWholeNumber(amount)]))
    },
    awardKeys: Array.isArray(source.awardKeys) ? [...new Set(source.awardKeys.filter(key => typeof key === 'string'))].slice(-100) : [],
    pendingReveals: normalizePendingSaveSlotReveals(source.pendingReveals)
  };
}

export function getSaveSlotLevelPerks(level) {
  const safeLevel = Math.max(1, Math.floor(Number(level) || 1));
  return SLOT_PROGRESSION_PERKS.filter(perk => perk.level === safeLevel);
}

export function getSaveSlotProgressionBonuses(state) {
  const level = normalizeSaveSlotProgression(state?.slotProgression).level;
  return SLOT_PROGRESSION_PERKS.filter(perk => perk.level <= level).reduce((bonus, perk) => ({
    tapMultiplier: bonus.tapMultiplier * (perk.tapMultiplier || 1),
    incomeMultiplier: bonus.incomeMultiplier * (perk.incomeMultiplier || 1),
    generatorCostMultiplier: bonus.generatorCostMultiplier * (perk.generatorCostMultiplier || 1)
  }), { tapMultiplier: 1, incomeMultiplier: 1, generatorCostMultiplier: 1 });
}

export function awardSaveSlotProgressionExp(state, action, options = {}) {
  const amount = Math.max(0, Math.floor(Number(options.amount ?? 1) || 0));
  if (!amount || action === 'developer') return { ok: false, reason: 'ineligible-action', awarded: 0, levelUps: [] };
  const progression = normalizeSaveSlotProgression(state.slotProgression);
  const uniqueKey = typeof options.uniqueKey === 'string' ? options.uniqueKey : '';
  if (uniqueKey && progression.awardKeys.includes(uniqueKey)) {
    state.slotProgression = progression;
    return { ok: false, reason: 'duplicate', awarded: 0, levelUps: [] };
  }
  const now = Number.isFinite(Number(options.now)) ? Number(options.now) : Date.now();
  const day = localDayKey(now);
  if (progression.dailyAwards.day !== day) progression.dailyAwards = { day, totals: {} };
  let awarded = amount;
  if (!options.bypassDailyCap) {
    const cap = SAVE_RANK_DAILY_CAPS[action] ?? 0;
    const used = progression.dailyAwards.totals[action] || 0;
    awarded = Math.min(amount, Math.max(0, cap - used));
    if (!awarded) {
      state.slotProgression = progression;
      return { ok: false, reason: 'daily-cap', awarded: 0, levelUps: [] };
    }
    progression.dailyAwards.totals[action] = used + awarded;
  }
  if (uniqueKey) progression.awardKeys.push(uniqueKey);
  progression.exp += awarded;
  progression.lifetimeExp += awarded;
  const levelUps = [];
  while (progression.exp >= saveSlotLevelThreshold(progression.level)) {
    progression.exp -= saveSlotLevelThreshold(progression.level);
    progression.level += 1;
    levelUps.push(progression.level);
    progression.pendingReveals.push(progression.level);
  }
  progression.pendingReveals = normalizePendingSaveSlotReveals(progression.pendingReveals);
  state.slotProgression = progression;
  return { ok: true, awarded, levelUps, level: progression.level, exp: progression.exp, nextThreshold: saveSlotLevelThreshold(progression.level) };
}

export function getPrestigeSaveRankExp(state) {
  return 50 + Math.max(0, Math.floor(Number(state?.prestige) || 0)) * 25;
}
