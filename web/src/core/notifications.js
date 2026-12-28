import { addCurrencyValue, currencyStateValue, toCurrencyBigInt } from './bigint-currency.js';
const MAX_NOTIFICATIONS = 50;
const MAX_HISTORY = 100;
const DAY_MS = 24 * 60 * 60 * 1000;

export const DEFAULT_NOTIFICATION_PREFERENCES = Object.freeze({
  enabled: true,
  reminders: true,
  nudges: true,
  androidEnabled: false,
  windowsEnabled: false,
  quietHours: { enabled: false, start: '22:00', end: '08:00' },
  maxPerDay: 3,
  preferredTimeEnabled: false,
  preferredTime: '18:00',
  categoryCooldownMinutes: 240,
  suppressWhileActive: true
});

export function normalizeNotificationState(value) {
  if (!Array.isArray(value)) return [];
  const normalized = value.slice(-MAX_NOTIFICATIONS)
    .filter(item => item && typeof item === 'object' && !Array.isArray(item) && typeof item.id === 'string' && item.id.length > 0 && !item.id.split('').some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127))
    .map(item => {
      const safeTimestamp = value => value === null || value === undefined || value === '' ? null : Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null;
      const safeReward = value => currencyStateValue(toCurrencyBigInt(value));
      const safeExp = value => Number.isSafeInteger(Number(value)) && Number(value) >= 0 ? Number(value) : 0;
      const actionPage = ['home', 'shop', 'team', 'more', 'events', 'minigames', 'achievements', 'wishes', 'objectives'].includes(item.action?.page)
        ? item.action.page : null;
      return {
        id: item.id.slice(0, 128),
        type: ['reminder', 'event', 'achievement', 'reward', 'nudge', 'system'].includes(item.type) ? item.type : 'system',
        title: String(item.title || '').slice(0, 100),
        body: String(item.body || '').slice(0, 360),
        createdAt: safeTimestamp(item.createdAt) ?? 0,
        readAt: safeTimestamp(item.readAt),
        dismissedAt: safeTimestamp(item.dismissedAt),
        snoozedUntil: safeTimestamp(item.snoozedUntil),
        dedupeKey: typeof item.dedupeKey === 'string' ? item.dedupeKey.slice(0, 120) : null,
        priority: ['low', 'normal', 'high'].includes(item.priority) ? item.priority : 'normal',
        action: actionPage ? { page: actionPage } : null,
        rewards: item.rewards && typeof item.rewards === 'object' && !Array.isArray(item.rewards)
          ? { gems: safeReward(item.rewards.gems), saveRankExp: safeExp(item.rewards.saveRankExp) } : null,
        claimedAt: safeTimestamp(item.claimedAt)
      };
    });
  const unique = new Map();
  for (const item of normalized) {
    unique.delete(item.id);
    unique.set(item.id, item);
  }
  return [...unique.values()].slice(-MAX_NOTIFICATIONS);
}

export function normalizeNotificationPreferences(value = {}) {
  const source = value && typeof value === 'object' ? value : {};
  const quiet = source.quietHours && typeof source.quietHours === 'object' ? source.quietHours : {};
  const validTime = value => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ''));
  return {
    enabled: source.enabled !== false,
    reminders: source.reminders !== false,
    nudges: source.nudges !== false,
    androidEnabled: source.androidEnabled === true,
    windowsEnabled: source.windowsEnabled === true,
    quietHours: {
      enabled: quiet.enabled === true,
      start: validTime(quiet.start) ? quiet.start : '22:00',
      end: validTime(quiet.end) ? quiet.end : '08:00'
    },
    maxPerDay: Math.max(0, Math.min(10, Math.floor(Number(source.maxPerDay ?? 3) || 0))),
    preferredTimeEnabled: source.preferredTimeEnabled === true,
    preferredTime: validTime(source.preferredTime) ? source.preferredTime : '18:00',
    categoryCooldownMinutes: Math.max(0, Math.min(1440, Math.floor(Number(source.categoryCooldownMinutes ?? 240) || 0))),
    suppressWhileActive: source.suppressWhileActive !== false
  };
}

function isQuietTime(quietHours, now) {
  if (!quietHours.enabled) return false;
  const [sh, sm] = quietHours.start.split(':').map(Number);
  const [eh, em] = quietHours.end.split(':').map(Number);
  const current = now.getHours() * 60 + now.getMinutes();
  const start = sh * 60 + sm, end = eh * 60 + em;
  return start === end ? true : start < end ? current >= start && current < end : current >= start || current < end;
}

export function canDeliverNotification(save, type, preferences = {}, now = Date.now()) {
  const prefs = normalizeNotificationPreferences(preferences);
  if (!prefs.enabled || prefs.maxPerDay === 0) return false;
  if (type === 'reminder' && !prefs.reminders) return false;
  if (type === 'nudge' && !prefs.nudges) return false;
  const date = new Date(now);
  if (!Number.isFinite(date.getTime()) || isQuietTime(prefs.quietHours, date)) return false;
  const history = Array.isArray(save?.notificationHistory) ? save.notificationHistory : [];
  const recent = history.filter(item => Number.isFinite(Number(item?.createdAt)) && now - Number(item.createdAt) >= 0 && now - Number(item.createdAt) < DAY_MS);
  return recent.length < prefs.maxPerDay;
}

export function addNotification(save, input, { preferences = {}, now = Date.now(), force = false } = {}) {
  if (!save || typeof save !== 'object' || !input || typeof input !== 'object') return { ok: false, reason: 'invalid' };
  const type = ['reminder', 'event', 'achievement', 'reward', 'nudge', 'system'].includes(input.type) ? input.type : 'system';
  if (!force && !canDeliverNotification(save, type, preferences, now)) return { ok: false, reason: 'suppressed' };
  const notifications = normalizeNotificationState(save.notifications);
  const dedupeKey = typeof input.dedupeKey === 'string' ? input.dedupeKey.slice(0, 120) : null;
  if (dedupeKey && notifications.some(item => item.dedupeKey === dedupeKey)) {
    return { ok: false, reason: 'duplicate' };
  }
  const notification = {
    id: typeof input.id === 'string' && input.id ? input.id : 'notice-' + now.toString(36) + '-' + Math.random().toString(36).slice(2, 8),
    type,
    title: String(input.title || '').trim().slice(0, 100),
    body: String(input.body || '').trim().slice(0, 360),
    createdAt: now,
    readAt: null,
    dismissedAt: null,
    snoozedUntil: null,
    dedupeKey,
    priority: ['low', 'normal', 'high'].includes(input.priority) ? input.priority : 'normal',
    action: input.action && typeof input.action === 'object' ? input.action : null,
    rewards: input.rewards && typeof input.rewards === 'object' ? { gems: currencyStateValue(toCurrencyBigInt(input.rewards.gems)), saveRankExp: Number.isSafeInteger(Number(input.rewards.saveRankExp)) && Number(input.rewards.saveRankExp) >= 0 ? Number(input.rewards.saveRankExp) : 0 } : null,
    claimedAt: null
  };
  if (!notification.title || !notification.body) return { ok: false, reason: 'invalid' };
  save.notifications = [...notifications, notification].slice(-MAX_NOTIFICATIONS);
  save.notificationHistory = [...(Array.isArray(save.notificationHistory) ? save.notificationHistory : []), { type, createdAt: now }].slice(-MAX_HISTORY);
  return { ok: true, notification };
}

export function getNotifications(save, { includeRead = true, now = Date.now() } = {}) {
  return normalizeNotificationState(save?.notifications)
    .filter(item => !item.dismissedAt && (!item.snoozedUntil || item.snoozedUntil <= now) && (includeRead || !item.readAt))
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function markNotificationRead(save, id, now = Date.now()) {
  const item = normalizeNotificationState(save?.notifications).find(entry => entry.id === id);
  if (!item || item.dismissedAt) return false;
  item.readAt = now;
  save.notifications = normalizeNotificationState(save.notifications).map(entry => entry.id === id ? item : entry);
  return true;
}

export function markClaimedEventNotificationsRead(save, claimedTaskIds, now = Date.now()) {
  if (!save || typeof save !== 'object') return false;
  const claimed = new Set(Array.isArray(claimedTaskIds) ? claimedTaskIds : []);
  if (!claimed.size) return false;
  const items = normalizeNotificationState(save.notifications);
  let changed = false;
  for (const item of items) {
    const prefix = 'beta-reward:';
    if (item.type === 'event' && item.dedupeKey?.startsWith(prefix) && claimed.has(item.dedupeKey.slice(prefix.length)) && !item.readAt) {
      item.readAt = now;
      changed = true;
    }
  }
  if (changed) save.notifications = items;
  return changed;
}

export function dismissNotification(save, id, now = Date.now()) {
  const items = normalizeNotificationState(save?.notifications);
  const item = items.find(entry => entry.id === id);
  if (!item) return false;
  item.dismissedAt = now;
  item.readAt ||= now;
  save.notifications = items;
  return true;
}

export function snoozeNotification(save, id, durationMs, now = Date.now()) {
  const duration = Number(durationMs);
  if (!Number.isFinite(duration) || duration <= 0) return false;
  const items = normalizeNotificationState(save?.notifications);
  const item = items.find(entry => entry.id === id && !entry.dismissedAt);
  if (!item) return false;
  item.snoozedUntil = now + Math.min(duration, 30 * DAY_MS);
  save.notifications = items;
  return true;
}

export function claimNotificationRewards(save, id, now = Date.now()) {
  const items = normalizeNotificationState(save?.notifications);
  const item = items.find(entry => entry.id === id && !entry.dismissedAt && !entry.claimedAt && entry.rewards);
  if (!item) return { ok: false, rewards: { gems: 0, saveRankExp: 0 } };
  item.claimedAt = now;
  item.readAt ||= now;
  save.notifications = items;
  return { ok: true, rewards: { ...item.rewards } };
}

export function claimAllNotificationRewards(save, now = Date.now()) {
  const items = normalizeNotificationState(save?.notifications);
  const pending = items.filter(item => !item.dismissedAt && !item.claimedAt && item.rewards);
  const rewards = pending.reduce((total, item) => ({
    gems: addCurrencyValue(total.gems, item.rewards.gems),
    saveRankExp: total.saveRankExp + item.rewards.saveRankExp
  }), { gems: 0, saveRankExp: 0 });
  for (const item of pending) { item.claimedAt = now; item.readAt ||= now; }
  save.notifications = items;
  return { count: pending.length, rewards };
}

export function hasUnreadEventContent(save, events = []) {
  const readState = save?.eventReadState && typeof save.eventReadState === 'object' ? save.eventReadState : {};
  return events.some(event => {
    if (!event || typeof event.id !== 'string') return false;
    const currentVersion = String(event.contentVersion ?? event.updatedAt ?? '1');
    return String(readState[event.id]?.contentVersion ?? '') !== currentVersion;
  });
}

export function markEventContentRead(save, eventId, contentVersion = '1', now = Date.now()) {
  if (!save || typeof save !== 'object' || typeof eventId !== 'string' || !eventId) return false;
  if (!save.eventReadState || typeof save.eventReadState !== 'object' || Array.isArray(save.eventReadState)) save.eventReadState = {};
  save.eventReadState[eventId] = { contentVersion: String(contentVersion), readAt: now };
  return true;
}
