const MINIMUM_DELAY_MS = 60_000;
const DEFAULT_DELIVERY_DELAY_MS = 30 * 60_000;
const MAX_AGE_MS = 24 * 60 * 60_000;
function parseClock(value, fallback) {
  const match = /^(?:([01]\d|2[0-3])):([0-5]\d)$/.exec(String(value || ""));
  return match ? Number(match[1]) * 60 + Number(match[2]) : fallback;
}
export function isWithinQuietHours(timestamp, quietHours = {}) {
  if (quietHours?.enabled !== true) return false;
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return false;
  const start = parseClock(quietHours.start, 1320), end = parseClock(quietHours.end, 480);
  if (start === end) return true;
  const minute = date.getHours() * 60 + date.getMinutes();
  return start < end ? minute >= start && minute < end : minute >= start || minute < end;
}
export function deferUntilQuietHoursEnd(timestamp, quietHours = {}) {
  if (quietHours?.enabled !== true || !isWithinQuietHours(timestamp, quietHours)) return timestamp;
  const start = parseClock(quietHours.start, 1320), end = parseClock(quietHours.end, 480);
  if (start === end) return null;
  const date = new Date(timestamp), minute = date.getHours() * 60 + date.getMinutes();
  const endDate = new Date(date);
  endDate.setHours(Math.floor(end / 60), end % 60, 0, 0);
  if (start > end && minute >= start) endDate.setDate(endDate.getDate() + 1);
  if (endDate.getTime() <= timestamp) endDate.setDate(endDate.getDate() + 1);
  return endDate.getTime();
}
export function resolveNotificationDeliveryTime(item, { now = Date.now(), quietHours = {}, maxAgeMs = MAX_AGE_MS, deliveryDelayMs = DEFAULT_DELIVERY_DELAY_MS, preferredTimeEnabled = false, preferredTime = '18:00' } = {}) {
  if (!item || typeof item !== "object") return null;
  const createdAt = Number(item.createdAt);
  if (!Number.isFinite(createdAt) || createdAt < 0 || createdAt > now + MINIMUM_DELAY_MS || now - createdAt > maxAgeMs) return null;
  const expiresAt = item.expiresAt == null ? null : Number(item.expiresAt);
  if (expiresAt !== null && (!Number.isFinite(expiresAt) || expiresAt <= now)) return null;
  const explicitDelivery = item.deliverAt == null ? null : Number(item.deliverAt);
  const deliveryAt = explicitDelivery !== null && Number.isFinite(explicitDelivery) ? explicitDelivery : createdAt + deliveryDelayMs;
  const snoozedUntil = Number(item.snoozedUntil);
  const baseTime = Number.isFinite(snoozedUntil) && snoozedUntil > deliveryAt ? snoozedUntil : deliveryAt;
  let candidate = Math.max(now + MINIMUM_DELAY_MS, baseTime);
  if (preferredTimeEnabled && ['reminder', 'nudge'].includes(item.type)) {
    const preferredMinute = parseClock(preferredTime, 1080);
    const preferredDate = new Date(candidate);
    const currentMinute = preferredDate.getHours() * 60 + preferredDate.getMinutes();
    preferredDate.setHours(Math.floor(preferredMinute / 60), preferredMinute % 60, 0, 0);
    if (currentMinute > preferredMinute || (currentMinute === preferredMinute && preferredDate.getTime() < candidate)) {
      preferredDate.setDate(preferredDate.getDate() + 1);
    }
    candidate = Math.max(candidate, preferredDate.getTime());
  }
  if (expiresAt !== null && candidate >= expiresAt) return null;
  const allowedAt = deferUntilQuietHoursEnd(candidate, quietHours);
  // Quiet-hours deferral must not resurrect a notice after its expiry or age limit.
  if (allowedAt === null || allowedAt > now + maxAgeMs || allowedAt - createdAt > maxAgeMs) return null;
  if (expiresAt !== null && allowedAt >= expiresAt) return null;
  return allowedAt;
}
export function selectNotificationCandidates(candidates, limit) {
  const maximum = Math.max(0, Math.floor(Number(limit) || 0));
  return [...(Array.isArray(candidates) ? candidates : [])]
    .sort((a, b) => {
      const rank = value => value === 'high' ? 0 : value === 'low' ? 2 : 1;
      return rank(a?.item?.priority ?? a?.priority) - rank(b?.item?.priority ?? b?.priority) ||
        Number(a?.deliveryAt || 0) - Number(b?.deliveryAt || 0) ||
        String(a?.scopeKey || a?.id || '').localeCompare(String(b?.scopeKey || b?.id || ''));
    })
    .slice(0, maximum);
}
export function getNotificationScopeKey(saveSlotId, notificationId) {
  return String(saveSlotId || "default").slice(0, 80) + "::" + String(notificationId || "").slice(0, 128);
}
export function getNativeNotificationId(scopeKey) {
  let hash = 2166136261;
  for (const char of String(scopeKey)) { hash ^= char.charCodeAt(0); hash = Math.imul(hash, 16777619); }
  return (hash >>> 0) % 2147483646 + 1;
}

export function selectNotificationCandidatesWithCooldown(candidates, limit, cooldownMs = 0, previousDeliveries = []) {
  const selected = [];
  const ordered = selectNotificationCandidates(candidates, Array.isArray(candidates) ? candidates.length : 0);
  const history = (Array.isArray(previousDeliveries) ? previousDeliveries : [])
    .filter(entry => entry && Number.isFinite(Number(entry.at)) && typeof entry.type === 'string')
    .map(entry => ({ type: entry.type, at: Number(entry.at), scopeKey: String(entry.scopeKey || '') }));
  const cooldown = Math.max(0, Number(cooldownMs) || 0);
  const maximum = Math.max(0, Math.floor(Number(limit) || 0));
  for (const target of ordered) {
    if (selected.length >= maximum) break;
    const type = String(target?.item?.type || target?.type || 'system');
    const blocked = cooldown > 0 && history.some(entry =>
      entry.type === type && entry.scopeKey !== String(target.scopeKey || '') &&
      target.deliveryAt >= entry.at && target.deliveryAt - entry.at < cooldown
    );
    if (blocked) continue;
    selected.push(target);
    history.push({ type, at: Number(target.deliveryAt) || 0, scopeKey: String(target.scopeKey || '') });
  }
  return selected;
}
