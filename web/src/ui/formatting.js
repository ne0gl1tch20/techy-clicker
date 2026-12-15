import { formatCurrency, formatScaledRate, toScaledBigInt } from '../core/bigint-currency.js';

const NUMBER_SUFFIXES = [
  [1e63, 'Vgn'], [1e60, 'Nod'], [1e57, 'Ocd'], [1e54, 'Spd'],
  [1e51, 'Sxd'], [1e48, 'Qid'], [1e45, 'Qad'], [1e42, 'Td'],
  [1e39, 'Dd'], [1e36, 'Ud'], [1e33, 'Dc'], [1e30, 'No'],
  [1e27, 'Oc'], [1e24, 'Sp'], [1e21, 'Sx'], [1e18, 'Qi'],
  [1e15, 'Qa'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']
];

function parseScientificInteger(value) {
  if (typeof value !== 'string') return null;
  const match = value.trim().match(/^(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/);
  if (!match) return null;
  const exponent = Number(match[3]);
  if (!Number.isSafeInteger(exponent) || Math.abs(exponent) > 10000) return null;
  const fraction = match[2] || '';
  const digits = match[1] + fraction;
  const shift = exponent - fraction.length;
  if (shift >= 0) return BigInt(digits) * (10n ** BigInt(shift));
  const divisor = 10n ** BigInt(-shift);
  const numerator = BigInt(digits);
  return numerator % divisor === 0n ? numerator / divisor : null;
}

export function createFormatters({ getSettings, getLanguage }) {
  const format = value => {
    const settings = getSettings();
    const scientificInteger = parseScientificInteger(value);
    if (scientificInteger !== null) {
      return formatCurrency(scientificInteger, { compact: settings?.compact !== false, locale: getLanguage() });
    }
    if (typeof value === 'bigint' || (typeof value === 'string' && /^\d+$/.test(value))) {
      return formatCurrency(value, { compact: settings?.compact !== false, locale: getLanguage() });
    }
    if (typeof value === 'number' && Number.isInteger(value) && value >= 0) {
      return formatCurrency(value, { compact: settings?.compact !== false, locale: getLanguage() });
    }
    const n = Math.max(0, Number(value) || 0);
    if (settings?.compact && n >= 1e3) {
      const [threshold, suffix] = NUMBER_SUFFIXES.find(([limit]) => n >= limit) || [1, ''];
      const scaled = n / threshold;
      const digits = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
      return scaled.toFixed(digits).replace(/\.?0+$/, '') + suffix;
    }
    if (!Number.isFinite(n)) return '∞';
    return Math.floor(n).toLocaleString(getLanguage());
  };
  const formatRate = (value, isScaled = false) => {
    const settings = getSettings();
    if (isScaled) return formatScaledRate(value, { compact: settings?.compact !== false, locale: getLanguage() });
    const n = Math.max(0, Number(value) || 0);
    if (settings?.compact && n >= 1e3) return format(n);
    if (!Number.isFinite(n)) return '∞';
    return n.toLocaleString(getLanguage(), { maximumFractionDigits: 2 });
  };
  return { format, formatRate };
}
