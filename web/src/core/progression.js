export const SAVE_RANK_DAILY_CAPS = Object.freeze({
  tap: 10, activeTime: 5, generatorPurchase: 15, tapUpgrade: 10,
  gemUpgrade: 10, coreUpgrade: 20, teamAction: 15, minigame: 15,
  dailyReward: 2, eventReward: 15, wish: 10
});

export function saveRankThreshold(rank) {
  const safeRank = Math.max(1, Math.floor(Number(rank) || 1));
  return 100 + (safeRank - 1) * 50;
}

export function normalizeSaveRank(value = {}) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const daily = source.dailyAwards && typeof source.dailyAwards === 'object' ? source.dailyAwards : {};
  const totals = daily.totals && typeof daily.totals === 'object' ? daily.totals : {};
  return {
    rank: Math.max(1, Math.floor(Number(source.rank) || 1)),
    exp: Math.max(0, Math.floor(Number(source.exp) || 0)),
    lifetimeExp: Math.max(0, Math.floor(Number(source.lifetimeExp) || 0)),
    tapProgress: Math.max(0, Math.floor(Number(source.tapProgress) || 0)) % 25,
    activeSeconds: Math.max(0, Number(source.activeSeconds) || 0) % 300,
    lifetimeActiveSeconds: Math.max(0, Number(source.lifetimeActiveSeconds) || 0),
    dailyAwards: { day: typeof daily.day === 'string' ? daily.day : '', totals: Object.fromEntries(Object.entries(totals).map(([key, amount]) => [key, Math.max(0, Math.floor(Number(amount) || 0))])) },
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
  while (rank.exp >= saveRankThreshold(rank.rank)) {
    rank.exp -= saveRankThreshold(rank.rank);
    rank.rank += 1;
    rankUps.push(rank.rank);
  }
  state.saveRank = rank;
  return { ok: true, awarded, rankUps, rank: rank.rank, exp: rank.exp, nextThreshold: saveRankThreshold(rank.rank) };
}

export function getPrestigeSaveRankExp(state) {
  return 50 + Math.max(0, Math.floor(Number(state?.prestige) || 0)) * 25;
}
