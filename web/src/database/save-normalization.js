import { DEFAULT_SAVE, GENERATORS } from '../data/game-data.js';
import { normalizeNotificationState } from '../core/notifications.js';
import { normalizeSaveRank, normalizeSaveSlotProgression } from '../core/progression.js';
import { normalizeCollection } from '../core/wishes.js';
import { normalizePendingSaveRankReveals } from '../core/save-rank-reveals.js';
import { normalizeWorldState, getWorldProductionMultiplier } from '../core/worlds.js';

const GENERATORS_COUNT = GENERATORS.length;

export const CURRENT_SAVE_VERSION = 9;

export function isValidSavePayload(save) {
  return !!save && typeof save === 'object' && !Array.isArray(save)
    && Array.isArray(save.generatorCounts)
    && Number.isFinite(Number(save.points)) && Number(save.points) >= 0
    && save.generatorCounts.every(value => Number.isFinite(Number(value)) && Number(value) >= 0);
}

// Lightweight corruption checksum for recovery snapshots. This is not a
// security signature; it detects accidental changes to stored backup payloads.
export function checksumSaveData(save) {
  const serialized = JSON.stringify(save);
  let hash = 0x811c9dc5;
  for (let index = 0; index < serialized.length; index++) {
    hash ^= serialized.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return 'fnv1a32:' + (hash >>> 0).toString(16).padStart(8, '0');
}

export function hasValidSaveChecksum(save, checksum) {
  return typeof checksum === 'string' && checksum === checksumSaveData(save);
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
  merged.saveRevision = Math.max(0, Math.floor(Number(merged.saveRevision) || 0));
  const points = Number(merged.points);
  merged.points = Number.isFinite(points) && points >= 0 ? points : 0;
  merged.generatorCounts = Array.from({ length: GENERATORS_COUNT }, (_, i) => {
    const count = Number(merged.generatorCounts?.[i]);
    return Number.isFinite(count) && count >= 0 ? Math.floor(count) : 0;
  });
  merged.achievements = Array.isArray(merged.achievements) ? [...new Set(merged.achievements.filter(id => typeof id === 'string'))] : [];
  merged.achievementStates = merged.achievementStates && typeof merged.achievementStates === 'object' && !Array.isArray(merged.achievementStates)
    ? { ...merged.achievementStates } : {};
  for (const id of merged.achievements) {
    if (!merged.achievementStates[id]) {
      merged.achievementStates[id] = { status: 'claimed', completedAt: null, claimedAt: null, legacy: true };
    }
  }
  merged.saveRank = normalizeSaveRank(merged.saveRank);
  merged.slotProgression = normalizeSaveSlotProgression(merged.slotProgression);
  merged.worldState = normalizeWorldState(merged.worldState, merged.saveRank.rank);
  // Recompute the multiplier from prestige so old saves receive the global world bonus consistently.
  merged.prestigeMultiplier = getWorldProductionMultiplier(merged);
  merged.pendingSaveRankReveals = normalizePendingSaveRankReveals(merged.pendingSaveRankReveals);
  merged.minigameRecords = normalizeMinigameRecords(merged.minigameRecords);
  merged.collection = normalizeCollection(merged.collection);
  merged.eventReadState = merged.eventReadState && typeof merged.eventReadState === 'object' && !Array.isArray(merged.eventReadState)
    ? { ...merged.eventReadState } : {};
  merged.notifications = normalizeNotificationState(merged.notifications);
  merged.notificationHistory = Array.isArray(merged.notificationHistory)
    ? merged.notificationHistory.filter(item => item && Number.isFinite(Number(item.createdAt))).slice(-100)
    : [];
  merged.team = normalizeTeamSave(merged.team);
  merged.permanentClickLevel = Math.max(0, Number(merged.permanentClickLevel) || 0);
  merged.permanentIncomeLevel = Math.max(0, Number(merged.permanentIncomeLevel) || 0);
  merged.permanentDiscountLevel = Math.max(0, Number(merged.permanentDiscountLevel) || 0);
  merged.gems = Math.max(0, Math.floor(Number(merged.gems) || 0));
  return merged;
}

export function normalizeTeamSave(team) {
  const source = team && typeof team === 'object' ? team : {};
  const employees = Array.isArray(source.employees) ? [...new Set(source.employees.filter(id => typeof id === 'string'))] : [];
  const resting = Array.isArray(source.resting) ? [...new Set(source.resting.filter(id => typeof id === 'string' && !employees.includes(id)))] : [];
  const levels = source.levels && typeof source.levels === 'object' && !Array.isArray(source.levels) ? source.levels : {};
  const requestedSlots = Math.floor(Number(source.slots) || 2);
  return {
    slots: Math.max(2, Math.min(8, Math.max(requestedSlots, employees.length))),
    employees,
    resting,
    levels
  };
}
export function normalizeMinigameRecords(records) {
  if (!records || typeof records !== 'object' || Array.isArray(records)) return {};
  const normalized = {};
  for (const [id, value] of Object.entries(records).slice(0, 10)) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    normalized[id] = {
      bestScore: Math.max(0, Math.floor(Number(value.bestScore) || 0)),
      runs: Math.max(0, Math.floor(Number(value.runs) || 0)),
      completedStages: [...new Set((Array.isArray(value.completedStages) ? value.completedStages : []).map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 20))].sort((a,b)=>a-b).slice(0,20),
      medals: Object.fromEntries(Object.entries(value.medals && typeof value.medals === 'object' && !Array.isArray(value.medals) ? value.medals : {}).filter(([stage,medal]) => Number.isInteger(Number(stage)) && Number(stage)>=1 && Number(stage)<=20 && ['bronze','silver','gold'].includes(medal)).map(([stage,medal])=>[String(Number(stage)),medal]))
    };
  }
  return normalized;
}
