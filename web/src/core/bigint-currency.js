// Exact whole-number currency primitives. Gameplay integration is intentionally
// separate so legacy Number-based saves can be migrated without a mixed-type state.
export const CURRENCY_SCALE = 1_000_000n;

export const RATE_SCALE = 1_000_000_000n;
export const RATE_TIME_SCALE = 1_000_000n;
export const RATE_DENOMINATOR = RATE_SCALE * RATE_TIME_SCALE;

// Convert a finite non-negative decimal into fixed-point units without routing
// large integer portions through floating-point arithmetic.
export function toScaledBigInt(value, scale = RATE_SCALE) {
  if (typeof value === 'bigint') return value * scale;
  if (typeof value !== 'number' && typeof value !== 'string') return 0n;
  if (typeof value === 'number' && (!Number.isFinite(value) || value < 0)) return 0n;
  const source = String(value).trim();
  const match = source.match(/^(\d+)(?:\.(\d*))?(?:e([+-]?\d+))?$/i);
  if (!match) return 0n;
  const fraction = match[2] || '';
  const exponent = Number(match[3] || 0);
  if (!Number.isSafeInteger(exponent) || Math.abs(exponent) > 10000) return 0n;
  let numerator = BigInt(match[1] + fraction) * scale;
  const decimalPlaces = fraction.length - exponent;
  if (decimalPlaces <= 0) return numerator * (10n ** BigInt(-decimalPlaces));
  const denominator = 10n ** BigInt(decimalPlaces);
  return (numerator + denominator / 2n) / denominator;
}

export function multiplyScaled(valueScaled, factorScaled, scale = RATE_SCALE) {
  return (valueScaled * factorScaled + scale / 2n) / scale;
}

export function scaledRateToNumber(value) {
  const scaled = typeof value === 'bigint' ? value : toCurrencyBigInt(value);
  const integer = scaled / RATE_SCALE;
  if (integer > BigInt(Number.MAX_VALUE)) return Number.MAX_VALUE;
  const numeric = Number(scaled) / Number(RATE_SCALE);
  return Number.isFinite(numeric) ? numeric : Number.MAX_VALUE;
}

export function formatScaledRate(value, { compact = true, locale = 'en' } = {}) {
  const scaled = typeof value === 'bigint' ? value : toCurrencyBigInt(value);
  const whole = scaled / RATE_SCALE;
  const fraction = scaled % RATE_SCALE;
  const base = formatCurrency(whole, { compact, locale });
  if (compact && whole >= 1000n || fraction === 0n) return base;
  const decimals = (fraction * 100n / RATE_SCALE).toString().padStart(2, '0').replace(/0+$/, '');
  return decimals ? base + (locale === 'en' ? '.' : '.') + decimals : base;
}


export function toCurrencyBigInt(value, fallback = 0n) {
  if (typeof value === 'bigint') return value >= 0n ? value : fallback;
  if (typeof value === 'number') {
    // Preserve the integer value JavaScript currently holds, even if legacy arithmetic
    // already lost precision above MAX_SAFE_INTEGER. The original exact value cannot
    // be reconstructed, but converting it must never silently reset the balance.
    return Number.isFinite(value) && Number.isInteger(value) && value >= 0 ? BigInt(value) : fallback;
  }
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    try { return BigInt(value); } catch { return fallback; }
  }
  return fallback;
}

export function serializeCurrency(value) {
  return toCurrencyBigInt(value).toString();
}

export function addCurrency(balance, amount) {
  const current = toCurrencyBigInt(balance);
  const addition = toCurrencyBigInt(amount);
  return current + addition;
}

export function subtractCurrency(balance, amount) {
  const current = toCurrencyBigInt(balance);
  const cost = toCurrencyBigInt(amount);
  return cost > current ? null : current - cost;
}

export function canAffordCurrency(balance, cost) {
  return toCurrencyBigInt(balance) >= toCurrencyBigInt(cost);
}

export function multiplyCurrency(value, multiplier) {
  const current = toCurrencyBigInt(value);
  const factor = toCurrencyBigInt(multiplier);
  return current * factor;
}

const SUFFIXES = [
  [10n ** 63n, 'Vgn'], [10n ** 60n, 'Nod'], [10n ** 57n, 'Ocd'],
  [10n ** 54n, 'Spd'], [10n ** 51n, 'Sxd'], [10n ** 48n, 'Qid'],
  [10n ** 45n, 'Qad'], [10n ** 42n, 'Td'], [10n ** 39n, 'Dd'],
  [10n ** 36n, 'Ud'], [10n ** 33n, 'Dc'], [10n ** 30n, 'No'],
  [10n ** 27n, 'Oc'], [10n ** 24n, 'Sp'], [10n ** 21n, 'Sx'],
  [10n ** 18n, 'Qi'], [10n ** 15n, 'Qa'], [10n ** 12n, 'T'],
  [10n ** 9n, 'B'], [10n ** 6n, 'M'], [10n ** 3n, 'K']
];

function extendedSuffix(group) {
  let index = group - 22;
  let letters = '';
  do {
    letters = String.fromCharCode(97 + (index % 26)) + letters;
    index = Math.floor(index / 26) - 1;
  } while (index >= 0);
  return 'a' + letters;
}

function scientificExponentLabel(exponent) {
  // Keep smaller exponents exact; compact very large exponent counts with the
  // same suffix system used by currency (1000 -> 1K).
  return exponent >= 1000
    ? formatCurrency(BigInt(exponent), { compact: true })
    : String(exponent);
}

function formatScientificCurrency(amount) {
  const digits = amount.toString();
  const exponent = digits.length - 1;
  return digits[0] + '.' + (digits[1] || '0') + 'e+' + scientificExponentLabel(exponent);
}

export function formatCurrency(value, { compact = true, locale = 'en' } = {}) {
  const amount = toCurrencyBigInt(value);
  // Switch beyond 1000 Vgn (10^66) to scientific notation for every currency.
  if (compact && amount >= 10n ** 66n) return formatScientificCurrency(amount);
  if (compact && amount >= 1000n) {
    const known = SUFFIXES.find(([limit]) => amount >= limit);
    const group = Math.floor((amount.toString().length - 1) / 3);
    const [threshold, suffix] = group > 21
      ? [10n ** BigInt(group * 3), extendedSuffix(group)]
      : known;
    const whole = amount / threshold;
    const remainder = amount % threshold;
    const tenths = (remainder * 10n) / threshold;
    const hundredths = (remainder * 100n) / threshold;
    const scaled = whole < 100n
      ? (whole < 10n ? whole.toString() + (hundredths ? '.' + hundredths.toString().padStart(2, '0').replace(/0+$/, '') : '') : whole.toString() + (tenths ? '.' + tenths.toString() : ''))
      : whole.toString();
    return scaled + suffix;
  }
  return amount.toLocaleString(locale);
}

// JSON-safe conversion for save payloads, backups and exports.
export function serializeCurrencyFields(save, fields = ['points', 'lifetimePoints', 'gems', 'lifetimeGemsEarned']) {
  const result = { ...save };
  for (const field of fields) {
    if (result[field] !== undefined) result[field] = serializeCurrency(result[field]);
  }
  return result;
}

export function currencyStateValue(value) {
  const amount = toCurrencyBigInt(value);
  return amount <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(amount) : amount.toString();
}

export function compareCurrency(a, b) {
  // Costs may be Infinity when an item is unavailable or its price overflows.
  // Never coerce that sentinel to zero through the general currency parser.
  if (b === Infinity) return a === Infinity ? 0 : -1;
  if (a === Infinity) return 1;
  const left = toCurrencyBigInt(a), right = toCurrencyBigInt(b);
  return left < right ? -1 : left > right ? 1 : 0;
}

export function subtractCurrencyValue(balance, cost) {
  const result = subtractCurrency(balance, cost);
  return result === null ? null : currencyStateValue(result);
}

export function addCurrencyValue(balance, amount) {
  return currencyStateValue(addCurrency(balance, amount));
}
