import { MAX_SAVE_RANK } from './progression.js';

export function normalizePendingSaveRankReveals(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value
    .map(rank => Math.floor(Number(rank)))
    .filter(rank => Number.isSafeInteger(rank) && rank >= 2 && rank <= MAX_SAVE_RANK))]
    .sort((a, b) => a - b);
}

export function enqueueSaveRankReveals(pending, previousRank, currentRank) {
  const queue = normalizePendingSaveRankReveals(pending);
  const previous = Math.max(1, Math.floor(Number(previousRank) || 1));
  const current = Math.min(MAX_SAVE_RANK, Math.max(1, Math.floor(Number(currentRank) || 1)));
  if (current <= previous) return queue;
  for (let rank = previous + 1; rank <= current; rank += 1) queue.push(rank);
  return normalizePendingSaveRankReveals(queue);
}

export function consumeNextSaveRankReveal(pending) {
  const queue = normalizePendingSaveRankReveals(pending);
  return { rank: queue[0] ?? null, remaining: queue.slice(1) };
}
