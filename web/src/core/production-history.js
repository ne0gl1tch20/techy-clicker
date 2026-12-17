import { RATE_SCALE, toScaledBigInt } from './bigint-currency.js';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const MAX_HOURS = 48;
const MAX_DAYS = 30;

function localHourKey(date) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0'), String(date.getHours()).padStart(2,'0')].join('-');
}
function localDayKey(date) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
}
function safeRate(value) {
  return typeof value === 'string' && /^\d+$/.test(value) ? value : '0';
}
export function normalizeProductionHistory(value) {
  const source = value && typeof value === 'object' ? value : {};
  const normalizeRows = (rows, limit) => (Array.isArray(rows) ? rows : []).filter(row =>
    row && typeof row.key === 'string' && row.key.length <= 32
  ).slice(-limit).map(row => ({
    key: row.key,
    generated: safeRate(String(row.generated ?? '0')),
    peakRate: safeRate(String(row.peakRate ?? '0')),
    samples: Math.max(0, Math.min(1000000, Math.floor(Number(row.samples) || 0)))
  }));
  return {
    startedAt: Math.max(0, Number(source.startedAt) || 0),
    bestRate: safeRate(String(source.bestRate ?? '0')),
    bestRateAt: Math.max(0, Number(source.bestRateAt) || 0),
    productionRemainder: safeRate(String(source.productionRemainder ?? '0')),
    hours: normalizeRows(source.hours, MAX_HOURS),
    days: normalizeRows(source.days, MAX_DAYS)
  };
}
export function recordProductionHistory(state, deltaSeconds, seasonalMultiplier = 1, now = Date.now()) {
  if (!state || !Number.isFinite(now)) return false;
  const history = state.productionHistory = normalizeProductionHistory(state.productionHistory);
  if (!history.startedAt) history.startedAt = now;
  const baseRate = BigInt(safeRate(String(state.productionRateScaled ?? '0')));
  const multiplier = toScaledBigInt(Math.max(0, Number(seasonalMultiplier) || 0));
  const effectiveRate = baseRate * multiplier / RATE_SCALE;
  const rate = effectiveRate.toString();
  const elapsedMs = BigInt(Math.max(0, Math.min(60000, Math.round((Number(deltaSeconds) || 0) * 1000))));
  const denominator = RATE_SCALE * 1000n;
  const producedNumerator = effectiveRate * elapsedMs + BigInt(history.productionRemainder);
  const generated = producedNumerator / denominator;
  history.productionRemainder = (producedNumerator % denominator).toString();
  if (BigInt(rate) > BigInt(history.bestRate)) {
    history.bestRate = rate;
    history.bestRateAt = now;
  }
  const date = new Date(now);
  const hourKey = localHourKey(date);
  const dayKey = localDayKey(date);
  const update = (rows, key, limit) => {
    let row = rows.find(item => item.key === key);
    if (!row) {
      row = { key, generated: '0', peakRate: '0', samples: 0 };
      rows.push(row);
    }
    row.generated = (BigInt(row.generated) + generated).toString();
    if (BigInt(rate) > BigInt(row.peakRate)) row.peakRate = rate;
    row.samples = Math.min(1000000, row.samples + 1);
    if (rows.length > limit) rows.splice(0, rows.length - limit);
  };
  update(history.hours, hourKey, MAX_HOURS);
  update(history.days, dayKey, MAX_DAYS);
  return true;
}
export function getProductionHistorySummary(state) {
  const history = normalizeProductionHistory(state?.productionHistory);
  return {
    history,
    trackedHours: history.hours.length,
    trackedDays: history.days.length,
    totalHourly: history.hours.reduce((sum, row) => sum + BigInt(row.generated), 0n).toString(),
    totalDaily: history.days.reduce((sum, row) => sum + BigInt(row.generated), 0n).toString()
  };
}
