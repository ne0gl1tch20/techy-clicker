// Dynamic World Points bundles are pegged to the active world's current
// passive production. A small floor keeps the starter useful early-game.
export function getWorldPointsPackAmounts(perSecond = 0) {
  const rate = Number(perSecond);
  const safeRate = Number.isFinite(rate) && rate > 0 ? rate : 0;
  const starter = BigInt(Math.max(10_000, Math.min(Number.MAX_SAFE_INTEGER, Math.ceil(safeRate * 600))));
  return {
    starter: starter.toString(),
    value: (starter * 10n).toString(),
    mega: (starter * 100n).toString()
  };
}
