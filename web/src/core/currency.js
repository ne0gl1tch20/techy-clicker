// Centralized Gem grants. Spending Gems must never affect lifetime earnings.
export const MAX_GEM_BALANCE = Number.MAX_SAFE_INTEGER;

export function normalizeLifetimeGemsEarned(value) {
  const amount = Number(value);
  return Number.isSafeInteger(amount) && amount >= 0 ? amount : 0;
}

/** Check the full reward fits before marking an external claim as consumed. */
export function canGrantGems(state, amount) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) return false;
  const numeric = Number(amount);
  if (!Number.isFinite(numeric) || numeric <= 0 || numeric > MAX_GEM_BALANCE) return false;
  const requested = Math.floor(numeric);
  const balance = normalizeLifetimeGemsEarned(state.gems);
  return requested > 0 && requested <= MAX_GEM_BALANCE - balance;
}

export function grantGems(state, amount) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) {
    return { ok: false, reason: 'invalid-state', amount: 0 };
  }
  const numeric = Number(amount);
  if (!Number.isFinite(numeric) || numeric <= 0 || numeric > MAX_GEM_BALANCE) {
    return { ok: false, reason: 'invalid-amount', amount: 0 };
  }
  const requested = Math.floor(numeric);
  if (requested <= 0) return { ok: false, reason: 'invalid-amount', amount: 0 };

  const balance = normalizeLifetimeGemsEarned(state.gems);
  const lifetime = normalizeLifetimeGemsEarned(state.lifetimeGemsEarned);
  const granted = Math.min(requested, MAX_GEM_BALANCE - balance);
  if (granted <= 0) return { ok: false, reason: 'balance-limit', amount: 0 };

  state.gems = balance + granted;
  state.lifetimeGemsEarned = Math.min(MAX_GEM_BALANCE, lifetime + granted);
  return { ok: true, amount: granted, balance: state.gems, lifetimeGemsEarned: state.lifetimeGemsEarned };
}
