import { currencyStateValue, toCurrencyBigInt, toScaledBigInt, RATE_DENOMINATOR, RATE_TIME_SCALE } from '../core/bigint-currency.js';
import { DEFAULT_SAVE, GENERATORS } from '../data/game-data.js';
import { normalizeNotificationState } from '../core/notifications.js';
import { normalizeSaveRank, MAX_SAVE_RANK, SAVE_RANK_GEM_CONVERSION_RATE } from '../core/progression.js';
import { grantGems } from '../core/currency.js';
import { normalizeCollection } from '../core/wishes.js';
import { normalizePetState } from '../core/pets.js';
import { enqueueSaveRankReveals, normalizePendingSaveRankReveals } from '../core/save-rank-reveals.js';
import { WORLDS, normalizeWorldState, getWorldProductionMultiplier } from '../core/worlds.js';
import { normalizeObjectivesState } from '../core/objectives.js';
import { normalizeProductionHistory } from '../core/production-history.js';

const GENERATORS_COUNT = GENERATORS.length;

export const CURRENT_SAVE_VERSION = 18;

const RESERVED_SAVE_RECORD_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

export function isSafeSaveRecordKey(id) {
  return typeof id === 'string'
    && id.length > 0
    && id.length <= 128
    && !RESERVED_SAVE_RECORD_KEYS.has(id)
    && !/[\u0000-\u001f\u007f]/.test(id);
}

export function normalizeSaveRevision(value) {
  const revision = Number(value);
  return Number.isSafeInteger(revision) && revision >= 0 ? revision : 0;
}

export function nextSaveRevision(value) {
  const revision = normalizeSaveRevision(value);
  if (revision >= Number.MAX_SAFE_INTEGER) {
    throw new Error('The save revision limit has been reached. Close other tabs and create a fresh save slot before continuing.');
  }
  return revision + 1;
}

export function isSupportedSavePayloadVersion(save) {
  if (!save || typeof save !== 'object' || Array.isArray(save)) return false;
  if (save.version === undefined || save.version === null) return true;
  return Number.isSafeInteger(save.version)
    && save.version >= 1
    && save.version <= CURRENT_SAVE_VERSION;
}

export function isValidSavePayload(save) {
  const validPoints = !!save && (typeof save.points === 'number'
    ? Number.isFinite(save.points) && save.points >= 0
    : typeof save.points === 'string' && /^\d+$/.test(save.points));
  return !!save && typeof save === 'object' && !Array.isArray(save)
    && validPoints
    && Array.isArray(save.generatorCounts)
    && save.generatorCounts.length > 0 && save.generatorCounts.length <= GENERATORS_COUNT
    && save.generatorCounts.every(value => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER);
}

export function isValidLiveSaveState(save) {
  return isValidSavePayload(save) && isSupportedSavePayloadVersion(save) && save.generatorCounts.every(value => Number.isSafeInteger(value));
}

// Lightweight corruption checksum for recovery snapshots. This is not a
// security signature; it detects accidental changes to stored backup payloads.
export function checksumSaveData(save) {
  let serialized;
  try {
    serialized = JSON.stringify(save);
  } catch {
    throw new Error('Save data cannot be checksummed safely.');
  }
  if (typeof serialized !== 'string') throw new Error('Save data cannot be checksummed safely.');
  let hash = 0x811c9dc5;
  for (let index = 0; index < serialized.length; index++) {
    hash ^= serialized.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return 'fnv1a32:' + (hash >>> 0).toString(16).padStart(8, '0');
}

export function hasValidSaveChecksum(save, checksum) {
  if (typeof checksum !== 'string') return false;
  try { return checksum === checksumSaveData(save); }
  catch { return false; }
}

/**
 * Idempotent save migration. Legacy achievement IDs were rewarded with Tech
 * Points immediately, so they are marked as legacy-claimed to prevent a second
 * reward when the new manual claim flow is introduced.
 */
export function normalizeSaveData(saved) {
  const source = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  const merged = { ...structuredClone(DEFAULT_SAVE), ...structuredClone(source) };
  merged.version = CURRENT_SAVE_VERSION;
  merged.productionHistory = normalizeProductionHistory(merged.productionHistory);
  merged.objectives = normalizeObjectivesState(merged.objectives);
  merged.purchaseQuantity = ['MAX', 1, 10, 100].includes(merged.purchaseQuantity) ? merged.purchaseQuantity : 1;
  merged.saveRevision = normalizeSaveRevision(merged.saveRevision);
  // Keep legacy Number saves readable while preserving arbitrary-size decimal balances.
  merged.points = currencyStateValue(toCurrencyBigInt(merged.points));
  merged.perClick = currencyStateValue(toCurrencyBigInt(merged.perClick, 1n) || 1n);
  merged.upgradeCost = currencyStateValue(toCurrencyBigInt(merged.upgradeCost, 10n) || 10n);
  merged.lifetimePoints = currencyStateValue(toCurrencyBigInt(merged.lifetimePoints));
  const savedRemainder = source.productionRemainder === undefined ? -1n : toCurrencyBigInt(source.productionRemainder, -1n);
  const legacyFraction = toScaledBigInt(Math.max(0, Number(merged.passiveProgress) || 0)) * RATE_TIME_SCALE;
  const remainder = savedRemainder >= 0n && savedRemainder < RATE_DENOMINATOR ? savedRemainder : legacyFraction % RATE_DENOMINATOR;
  merged.productionRemainder = remainder.toString();
  merged.passiveProgress = Number(remainder) / Number(RATE_DENOMINATOR);
  merged.productionRateScaled = typeof source.productionRateScaled === 'string' && /^\d+$/.test(source.productionRateScaled)
    ? source.productionRateScaled
    : toScaledBigInt(merged.perSecond || 0).toString();
  merged.generatorCounts = Array.from({ length: GENERATORS_COUNT }, (_, i) => {
    const count = Number(merged.generatorCounts?.[i]);
    return Number.isFinite(count) && count >= 0 ? Math.floor(count) : 0;
  });
  merged.generatorUpgradeLevels = Array.from({ length: GENERATORS_COUNT }, (_, i) =>
    Math.min(100, Math.max(0, Math.floor(Number(merged.generatorUpgradeLevels?.[i]) || 0)))
  );
  merged.achievements = Array.isArray(merged.achievements)
    ? [...new Set(merged.achievements.filter(isSafeSaveRecordKey))].slice(-500)
    : [];
  merged.achievementStates = normalizeAchievementStates(merged.achievementStates);
  for (const id of merged.achievements) {
    if (!merged.achievementStates[id]) {
      merged.achievementStates[id] = { status: 'claimed', completedAt: null, claimedAt: null, legacy: true };
    }
  }
  const legacySlot = merged.slotProgression && typeof merged.slotProgression === 'object' ? merged.slotProgression : {};
  const rank = normalizeSaveRank(merged.saveRank);
  const legacySlotRank = Number.isSafeInteger(Number(legacySlot.level)) ? Math.min(MAX_SAVE_RANK, Math.max(1, Number(legacySlot.level))) : 1;
  // Both old systems earned EXP from the same eligible actions. Keep the
  // higher progression track rather than adding duplicated EXP together.
  if (legacySlotRank > rank.rank) {
    const previousRank = rank.rank;
    rank.rank = legacySlotRank;
    rank.exp = Math.max(0, Math.floor(Number(legacySlot.exp) || 0));
    merged.pendingSaveRankReveals = enqueueSaveRankReveals(
      merged.pendingSaveRankReveals, previousRank, rank.rank
    );
  }
  if (rank.rank >= MAX_SAVE_RANK && rank.exp >= SAVE_RANK_GEM_CONVERSION_RATE) {
    const convertedGems = Math.floor(rank.exp / SAVE_RANK_GEM_CONVERSION_RATE);
    rank.exp %= SAVE_RANK_GEM_CONVERSION_RATE;
    grantGems(merged, convertedGems);
  }
  rank.lifetimeExp = Math.max(rank.lifetimeExp, Math.max(0, Math.floor(Number(legacySlot.lifetimeExp) || 0)));
  merged.saveRank = rank;
  if (Array.isArray(legacySlot.pendingReveals)) {
    const converted = legacySlot.pendingReveals
      .map(level => Math.floor(Number(level)))
      .filter(level => Number.isSafeInteger(level) && level >= 2);
    merged.pendingSaveRankReveals = normalizePendingSaveRankReveals([
      ...merged.pendingSaveRankReveals,
      ...converted.filter(level => level <= rank.rank)
    ]);
  }
  delete merged.slotProgression;
  const hadWorldEconomies = !!(source.worldState && typeof source.worldState === 'object'
    && source.worldState.economies && typeof source.worldState.economies === 'object');
  merged.worldState = normalizeWorldState(merged.worldState, merged.prestige, merged.saveRank?.rank);
  const worldEconomy = () => Object.fromEntries([
    'points', 'perClick', 'perSecond', 'passiveProgress', 'productionRateScaled',
    'productionRemainder', 'upgradeCost', 'upgradeLevel', 'generatorCounts', 'generatorUpgradeLevels'
  ].map(key => [key, (key === 'generatorCounts' || key === 'generatorUpgradeLevels') ? [...merged[key]] : merged[key]]));
  if (!hadWorldEconomies) {
    // Existing shared-economy saves are preserved as Techy World progress.
    // Candy and Cosmic begin fresh on their first visit, as intended.
    merged.worldState.economies.home = worldEconomy();
    const active = merged.worldState.activeWorldId;
    if (active !== 'home') {
      const destination = merged.worldState.economies[active];
      for (const key of Object.keys(destination)) merged[key] = key === 'generatorCounts' ? [...destination[key]] : destination[key];
    }
  } else {
    // The live root fields are authoritative for the currently active world.
    merged.worldState.economies[merged.worldState.activeWorldId] = worldEconomy();
  }
  // Recompute the multiplier from prestige so old saves receive the global world bonus consistently.
  merged.prestigeMultiplier = getWorldProductionMultiplier(merged);
  merged.pendingSaveRankReveals = normalizePendingSaveRankReveals(merged.pendingSaveRankReveals);
  merged.minigameRecords = normalizeMinigameRecords(merged.minigameRecords);
  merged.collection = normalizeCollection(merged.collection);
  merged.eventReadState = normalizeEventReadState(merged.eventReadState);
  merged.notifications = normalizeNotificationState(merged.notifications);
  merged.notificationHistory = Array.isArray(merged.notificationHistory)
    ? merged.notificationHistory.filter(item => item && typeof item === 'object' && !Array.isArray(item) && item.createdAt !== null && item.createdAt !== undefined && item.createdAt !== '' && Number.isFinite(Number(item.createdAt)) && Number(item.createdAt) >= 0).slice(-100)
      .map(item => ({ type: ['reminder', 'event', 'achievement', 'reward', 'nudge', 'system'].includes(item.type) ? item.type : 'system', createdAt: Number(item.createdAt) }))
    : [];
  const legacyTeam = normalizeTeamSave(merged.team);
  const hadWorldTeams = !!(source.worldState && typeof source.worldState === 'object' && source.worldState.teams && typeof source.worldState.teams === 'object');
  merged.worldState.teams = Object.fromEntries(WORLDS.map(world => [world.id, normalizeTeamSave(hadWorldTeams ? source.worldState.teams[world.id] : world.id === 'home' ? legacyTeam : {})]));
  merged.team = normalizeTeamSave(merged.worldState.teams[merged.worldState.activeWorldId]);
  normalizePetState(merged);
  const safeLevel = value => Number.isSafeInteger(Number(value)) && Number(value) >= 0 ? Number(value) : 0;
  merged.permanentClickLevel = safeLevel(merged.permanentClickLevel);
  merged.permanentIncomeLevel = safeLevel(merged.permanentIncomeLevel);
  merged.permanentDiscountLevel = safeLevel(merged.permanentDiscountLevel);
  // Currency fields accept legacy numbers and decimal strings. Big balances remain exact.
  merged.gems = currencyStateValue(toCurrencyBigInt(merged.gems));
  // Legacy saves cannot reconstruct already-spent historical Gems. Start an honest counter at zero.
  merged.lifetimeGemsEarned = currencyStateValue(toCurrencyBigInt(merged.lifetimeGemsEarned));
  return merged;
}

export function normalizeAchievementStates(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const normalized = {};
  for (const [id, entry] of Object.entries(value).slice(-500)) {
    if (!isSafeSaveRecordKey(id) || !entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const safeTimestamp = value => value === null || value === undefined || value === '' ? null : Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null;
    const completedAt = safeTimestamp(entry.completedAt);
    const claimedAt = safeTimestamp(entry.claimedAt);
    const status = ['claimable', 'claimed'].includes(entry.status)
      ? entry.status
      : claimedAt !== null || entry.reward && typeof entry.reward === 'object' && !Array.isArray(entry.reward) ? 'claimed'
      : completedAt !== null ? 'claimable' : null;
    if (!status) continue;
    const reward = entry.reward && typeof entry.reward === 'object' && !Array.isArray(entry.reward)
      ? {
          gems: currencyStateValue(toCurrencyBigInt(entry.reward.gems)),
          saveRankExp: Number.isSafeInteger(Number(entry.reward.saveRankExp)) && Number(entry.reward.saveRankExp) >= 0 ? Number(entry.reward.saveRankExp) : 0
        }
      : undefined;
    normalized[id] = {
      status,
      completedAt,
      claimedAt,
      ...(entry.legacy === true ? { legacy: true } : {}),
      ...(reward ? { reward } : {})
    };
  }
  return normalized;
}

export function normalizeEventReadState(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const normalized = {};
  for (const [id, entry] of Object.entries(value).slice(-200)) {
    if (!isSafeSaveRecordKey(id)) continue;
    if (entry === true) {
      normalized[id] = { contentVersion: '1', readAt: null };
      continue;
    }
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    normalized[id] = {
      contentVersion: (typeof entry.contentVersion === 'string' || typeof entry.contentVersion === 'number' ? String(entry.contentVersion) : '1').slice(0, 64),
      readAt: entry.readAt === null || entry.readAt === undefined || entry.readAt === '' ? null : Number.isFinite(Number(entry.readAt)) && Number(entry.readAt) >= 0 ? Number(entry.readAt) : null
    };
  }
  return normalized;
}

export function normalizeTeamSave(team) {
  const source = team && typeof team === 'object' ? team : {};
  const allEmployees = Array.isArray(source.employees) ? [...new Set(source.employees.filter(id => typeof id === 'string' && id.length > 0))] : [];
  const employees = allEmployees.slice(0, 12);
  const resting = Array.isArray(source.resting) ? [...new Set(source.resting.filter(id => typeof id === 'string' && id.length > 0 && !allEmployees.includes(id)))] .slice(0, 12) : [];
  const rawLevels = source.levels && typeof source.levels === 'object' && !Array.isArray(source.levels) ? source.levels : {};
  const levels = Object.fromEntries(Object.entries(rawLevels).filter(([id, value]) =>
    isSafeSaveRecordKey(id) && Number.isSafeInteger(Number(value)) && Number(value) >= 0
  ).map(([id, value]) => [id, Number(value)]).slice(0, 64));
  const requestedSlots = Math.floor(Number(source.slots) || 4);
  const presets = Array.isArray(source.presets) ? source.presets.slice(0,12).flatMap(item => {
    if (!item || typeof item !== 'object' || Array.isArray(item) || typeof item.id !== 'string' || !item.id || typeof item.name !== 'string') return [];
    const safeIds = value => Array.isArray(value) ? [...new Set(value.filter(id => typeof id === 'string' && id.length > 0 && id.length <= 96))] .slice(0,12) : [];
    return [{id:item.id.slice(0,96),name:item.name.trim().slice(0,32) || 'Team preset',employees:safeIds(item.employees),resting:safeIds(item.resting),...(Object.hasOwn(item,'activeCharacterId')?{activeCharacterId:typeof item.activeCharacterId==='string'&&item.activeCharacterId.length<=96?item.activeCharacterId:null}:{})}];
  }) : [];
  return {
    slots: Math.max(4, Math.min(12, Math.max(requestedSlots, employees.length))),
    slotSchema: source.slotSchema === 2 ? 2 : 0,
    employees,
    resting,
    levels,
    presets
  };
}
export function normalizeMinigameRecords(records) {
  if (!records || typeof records !== 'object' || Array.isArray(records)) return {};
  const normalized = {};
  for (const [id, value] of Object.entries(records).slice(0, 10)) {
    if (!isSafeSaveRecordKey(id) || !value || typeof value !== 'object' || Array.isArray(value)) continue;
    normalized[id] = {
      bestScore: Number.isFinite(Number(value.bestScore)) && Number(value.bestScore) >= 0 && Number(value.bestScore) <= Number.MAX_SAFE_INTEGER ? Math.floor(Number(value.bestScore)) : 0,
      runs: Number.isFinite(Number(value.runs)) && Number(value.runs) >= 0 && Number(value.runs) <= Number.MAX_SAFE_INTEGER ? Math.floor(Number(value.runs)) : 0,
      completedStages: [...new Set((Array.isArray(value.completedStages) ? value.completedStages : []).map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 20))].sort((a,b)=>a-b).slice(0,20),
      medals: Object.fromEntries(Object.entries(value.medals && typeof value.medals === 'object' && !Array.isArray(value.medals) ? value.medals : {}).filter(([stage,medal]) => Number.isInteger(Number(stage)) && Number(stage)>=1 && Number(stage)<=20 && ['bronze','silver','gold'].includes(medal)).map(([stage,medal])=>[String(Number(stage)),medal]))
    };
  }
  return normalized;
}
