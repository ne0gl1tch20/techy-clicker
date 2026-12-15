// Centralized Gem grants. Spending Gems must never affect lifetime earnings.
import { toCurrencyBigInt, currencyStateValue, addCurrency } from './bigint-currency.js';

// Retained as a compatibility export for older UI/tests. There is no longer a wallet cap.
export const MAX_GEM_BALANCE = Number.MAX_SAFE_INTEGER; // Legacy reference only; no longer enforced.

export function normalizeLifetimeGemsEarned(value) {
  return currencyStateValue(toCurrencyBigInt(value));
}

/** Exact preflight check. Rewards are no longer rejected at Number.MAX_SAFE_INTEGER. */
export function canGrantGems(state, amount) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) return false;
  const normalizedAmount = typeof amount === 'number' && Number.isFinite(amount) && amount >= 0 ? Math.floor(amount) : amount;
  const requested = toCurrencyBigInt(normalizedAmount, -1n);
  if (requested <= 0n) return false;
  // BigInt has no application-defined maximum balance.
  return true;
}

export function grantGems(state, amount) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) {
    return { ok: false, reason: 'invalid-state', amount: 0 };
  }
  const normalizedAmount = typeof amount === 'number' && Number.isFinite(amount) && amount >= 0 ? Math.floor(amount) : amount;
  const requested = toCurrencyBigInt(normalizedAmount, -1n);
  if (requested <= 0n) return { ok: false, reason: 'invalid-amount', amount: 0 };
  const balance = toCurrencyBigInt(state.gems);
  const lifetime = toCurrencyBigInt(state.lifetimeGemsEarned);
  state.gems = currencyStateValue(addCurrency(balance, requested));
  state.lifetimeGemsEarned = currencyStateValue(addCurrency(lifetime, requested));
  return { ok: true, amount: currencyStateValue(requested), balance: state.gems, lifetimeGemsEarned: state.lifetimeGemsEarned };
}
