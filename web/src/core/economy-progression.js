import { toCurrencyBigInt } from './bigint-currency.js';

// Economic progression is based on lifetime earnings, not the spendable wallet.
// Thresholds are BigInts so balances remain exact beyond Number.MAX_SAFE_INTEGER.
export const ECONOMIC_STAGES = Object.freeze([
  Object.freeze({ id: 'startup', name: 'Startup', threshold: 0n, scale: 1 }),
  Object.freeze({ id: 'growing', name: 'Growing', threshold: 1_000n, scale: 1.35 }),
  Object.freeze({ id: 'corporate', name: 'Corporate', threshold: 1_000_000n, scale: 1.8 }),
  Object.freeze({ id: 'industrial', name: 'Industrial', threshold: 1_000_000_000n, scale: 2.5 }),
  Object.freeze({ id: 'advanced', name: 'Advanced', threshold: 1_000_000_000_000n, scale: 3.5 }),
  Object.freeze({ id: 'quantum', name: 'Quantum', threshold: 1_000_000_000_000_000n, scale: 5 }),
  Object.freeze({ id: 'cosmic', name: 'Cosmic', threshold: 1_000_000_000_000_000_000n, scale: 7.5 })
]);

const INTERPOLATION_SCALE = 1_000_000n;
const smoothStep = value => value * value * (3 - 2 * value);

export function getEconomicProgress(lifetimePoints = 0) {
  const lifetime = toCurrencyBigInt(lifetimePoints);
  let index = 0;
  for (let i = 1; i < ECONOMIC_STAGES.length; i++) {
    if (lifetime < ECONOMIC_STAGES[i].threshold) break;
    index = i;
  }

  const current = ECONOMIC_STAGES[index];
  const next = ECONOMIC_STAGES[index + 1] || null;
  if (!next) {
    return { stage: current, nextStage: null, progress: 1, scale: current.scale, lifetimePoints: lifetime.toString() };
  }

  const span = next.threshold - current.threshold;
  const elapsed = lifetime - current.threshold;
  const linear = Number((elapsed * INTERPOLATION_SCALE) / span) / Number(INTERPOLATION_SCALE);
  const eased = smoothStep(Math.max(0, Math.min(1, linear)));
  const scale = current.scale + (next.scale - current.scale) * eased;

  return {
    stage: current,
    nextStage: next,
    progress: linear,
    scale,
    lifetimePoints: lifetime.toString()
  };
}

export function getEconomicScale(stateOrLifetime = 0) {
  const lifetime = stateOrLifetime && typeof stateOrLifetime === 'object'
    ? stateOrLifetime.lifetimePoints
    : stateOrLifetime;
  return getEconomicProgress(lifetime).scale;
}

export function getEconomicStage(stateOrLifetime = 0) {
  const lifetime = stateOrLifetime && typeof stateOrLifetime === 'object'
    ? stateOrLifetime.lifetimePoints
    : stateOrLifetime;
  return getEconomicProgress(lifetime).stage;
}
