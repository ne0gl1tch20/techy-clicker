export const MIN_EXPANSION_SLOTS = 4;
export const MAX_EXPANSION_SLOTS = 12;

export function getSlotExpansionCost(slots) {
  const count = Math.max(MIN_EXPANSION_SLOTS, Math.floor(Number(slots) || MIN_EXPANSION_SLOTS));
  return Math.floor(2500 * Math.pow(2.15, count - 2));
}

export function getSlotCapacityForRank(rank) {
  const level = Math.max(1, Math.floor(Number(rank) || 1));
  return level >= 10 ? MAX_EXPANSION_SLOTS : level >= 5 ? 8 : MIN_EXPANSION_SLOTS;
}
