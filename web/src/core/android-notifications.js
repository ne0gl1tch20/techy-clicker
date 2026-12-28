import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { getNativeNotificationId, getNotificationScopeKey, resolveNotificationDeliveryTime, selectNotificationCandidatesWithCooldown } from './notification-scheduling.js';
const SCHEDULED_KEY = 'techy-clicker-native-notification-registry-v2';
const LEGACY_SCHEDULED_KEY = 'techy-clicker-native-notification-ids-v1';
const MAX_REGISTRY_ENTRIES = 300;
const CHANNELS = [
  { id: 'rewards', name: 'Rewards and achievements', description: 'Optional reminders about rewards ready to claim', importance: 3 },
  { id: 'events', name: 'Events', description: 'New event content and event rewards', importance: 3 },
  { id: 'reminders', name: 'Gameplay reminders', description: 'Optional gameplay reminders and suggestions', importance: 2 },
  { id: 'gameplay', name: 'Gameplay', description: 'Progress and production updates', importance: 3 },
  { id: 'system', name: 'System', description: 'Important game status information', importance: 2 }
];
const translate = (fn, value) => typeof fn === 'function' ? fn(value) : value;
const localDayKey = timestamp => {
  const date = new Date(timestamp);
  return Number.isFinite(date.getTime()) ? [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-') : '';
};
export function supportsAndroidNotifications() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}
export async function getAndroidNotificationPermission() {
  if (!supportsAndroidNotifications()) return { supported: false, display: 'unsupported' };
  try {
    const result = await LocalNotifications.checkPermissions();
    return { supported: true, display: result.display || 'prompt' };
  } catch (error) { return { supported: true, display: 'unavailable', error }; }
}
async function ensureNotificationChannels(translateText = value => value) {
  for (const channel of CHANNELS) await LocalNotifications.createChannel({
    ...channel, name: translate(translateText, channel.name), description: translate(translateText, channel.description)
  });
}
export async function enableAndroidNotifications({ translate: translateText = value => value } = {}) {
  if (!supportsAndroidNotifications()) return { ok: false, reason: 'unsupported' };
  try {
    let permission = await LocalNotifications.checkPermissions();
    if (permission.display !== 'granted') {
      if (permission.display === 'denied') return { ok: false, reason: 'denied' };
      permission = await LocalNotifications.requestPermissions();
    }
    if (permission.display !== 'granted') return { ok: false, reason: 'denied' };
    await ensureNotificationChannels(translateText);
    return { ok: true };
  } catch (error) { return { ok: false, reason: 'unavailable', error }; }
}
function readRegistry() {
  try {
    const value = JSON.parse(localStorage.getItem(SCHEDULED_KEY) || '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch { return {}; }
}
function writeRegistry(value) {
  try {
    localStorage.setItem(SCHEDULED_KEY, JSON.stringify(Object.fromEntries(Object.entries(value).slice(-MAX_REGISTRY_ENTRIES))));
    localStorage.removeItem(LEGACY_SCHEDULED_KEY);
  } catch (error) { console.warn('Could not persist the Android notification registry.', error); }
}
function isManagedNotification(item) {
  return item?.extra?.source === 'techy-clicker' || typeof item?.extra?.notificationId === 'string';
}
function channelFor(type) {
  if (type === 'achievement' || type === 'reward') return 'rewards';
  if (type === 'event') return 'events';
  if (type === 'system') return 'system';
  if (type === 'gameplay') return 'gameplay';
  return 'reminders';
}
async function cancelManagedNotifications(pending) {
  const managed = (pending || []).filter(isManagedNotification);
  if (managed.length) await LocalNotifications.cancel({ notifications: managed.map(item => ({ id: item.id })) });
  return managed.length;
}
async function removeManagedDeliveredNotifications(delivered) {
  const managed = (delivered || []).filter(isManagedNotification);
  if (managed.length) await LocalNotifications.removeDeliveredNotifications({ notifications: managed.map(item => ({ id: item.id })) });
  return managed.length;
}
export async function syncAndroidNotifications(notifications, {
  enabled, quietHours, saveSlotId = 'default', maxPerDay = 3,
  preferredTimeEnabled = false, preferredTime = '18:00', categoryCooldownMinutes = 0,
  isAppActive = false, suppressWhileActive = true,
  translate: translateText = value => value
} = {}) {
  if (!supportsAndroidNotifications()) return { ok: false, reason: 'unsupported' };
  const pendingResult = await LocalNotifications.getPending();
  const pending = pendingResult.notifications || [];
  const deliveredResult = await LocalNotifications.getDeliveredNotifications().catch(() => ({ notifications: [] }));
  const delivered = deliveredResult.notifications || [];
  if (!enabled) {
    const cancelled = await cancelManagedNotifications(pending);
    const removedDelivered = await removeManagedDeliveredNotifications(delivered);
    writeRegistry({});
    return { ok: true, scheduled: 0, cancelled, removedDelivered, retained: 0, failed: 0, deferred: 0 };
  }
  const permission = await getAndroidNotificationPermission();
  if (permission.display !== 'granted') return { ok: false, reason: permission.display };
  await ensureNotificationChannels(translateText);
  const now = Date.now(), slotId = String(saveSlotId || 'default');
  const registryBefore = readRegistry();
  if (suppressWhileActive && isAppActive) {
    const cancelled = await cancelManagedNotifications(pending);
    const retainedRegistry = Object.fromEntries(Object.entries(registryBefore).filter(([, entry]) => entry?.status === 'delivered'));
    writeRegistry(retainedRegistry);
    return { ok: true, scheduled: 0, cancelled, retained: 0, failed: 0, deferred: (notifications || []).length, suppressedWhileActive: true };
  }
  const dailyLimit = Math.max(0, Math.min(10, Math.floor(Number(maxPerDay) || 0)));
  const deliveredByDay = new Map(), countedDeliveredScopes = new Set();
  const countDelivered = (scopeKey, scheduledAt) => {
    if (!scopeKey || countedDeliveredScopes.has(scopeKey)) return;
    const day = localDayKey(Number(scheduledAt));
    if (!day) return;
    countedDeliveredScopes.add(scopeKey);
    deliveredByDay.set(day, (deliveredByDay.get(day) || 0) + 1);
  };
  for (const [scopeKey, entry] of Object.entries(registryBefore)) {
    if (entry?.status === 'delivered') countDelivered(scopeKey, entry.deliveredAt ?? entry.scheduledAt);
  }
  for (const item of delivered) {
    if (!isManagedNotification(item) || item?.extra?.test === true) continue;
    const extra = item.extra || {};
    const scopeKey = typeof extra.scopeKey === 'string' ? extra.scopeKey :
      (typeof extra.notificationId === 'string' ? getNotificationScopeKey(extra.saveSlotId || 'default', extra.notificationId) : null);
    countDelivered(scopeKey, registryBefore[scopeKey]?.scheduledAt);
  }
  const candidatesByDay = new Map(), nativeIds = new Map(), desired = new Map();
  let failed = 0;
  for (const item of notifications || []) {
    if (!item || item.readAt || item.dismissedAt || item.claimedAt) continue;
    const notificationId = String(item.id || '');
    if (!notificationId) continue;
    const scopeKey = getNotificationScopeKey(slotId, notificationId);
    const nativeId = getNativeNotificationId(scopeKey), collision = nativeIds.get(nativeId);
    if (collision && collision !== scopeKey) { failed++; continue; }
    nativeIds.set(nativeId, scopeKey);
    const deliveryAt = resolveNotificationDeliveryTime(item, { now, quietHours, preferredTimeEnabled, preferredTime });
    if (deliveryAt === null) continue;
    const day = localDayKey(deliveryAt);
    if (!day) continue;
    if (!candidatesByDay.has(day)) candidatesByDay.set(day, []);
    const target = { item, scopeKey, nativeId, deliveryAt };
    // Previously delivered items remain in the registry but must not consume a
    // second slot in the same day's delivery budget.
    if (registryBefore[scopeKey]?.status === 'delivered') {
      desired.set(scopeKey, target);
      continue;
    }
    candidatesByDay.get(day).push(target);
  }
  let deferred = 0;
  const cooldownMs = Math.max(0, Math.min(1440, Number(categoryCooldownMinutes) || 0)) * 60_000;
  const previousDeliveries = Object.entries(registryBefore)
    .filter(([, entry]) => entry && ['delivered', 'scheduled'].includes(entry.status))
    .map(([scopeKey, entry]) => ({ scopeKey, type: String(entry.type || 'system'), at: Number(entry.scheduledAt) }));
  for (const [day, candidates] of candidatesByDay) {
    const remaining = Math.max(0, dailyLimit - (deliveredByDay.get(day) || 0));
    const selected = selectNotificationCandidatesWithCooldown(candidates, remaining, cooldownMs, previousDeliveries);
    for (const target of selected) desired.set(target.scopeKey, target);
    deferred += Math.max(0, candidates.length - selected.length);
  }
  const pendingByScope = new Map(), deliveredByScope = new Map(), stale = [], staleDelivered = [], staleScopes = new Set();
  for (const item of pending) {
    if (!isManagedNotification(item)) continue;
    const extra = item.extra || {};
    if (extra.test === true) continue;
    const scopeKey = typeof extra.scopeKey === 'string' ? extra.scopeKey :
      (typeof extra.notificationId === 'string' ? getNotificationScopeKey(extra.saveSlotId || 'default', extra.notificationId) : null);
    const target = scopeKey ? desired.get(scopeKey) : null;
    if (!target || Number(item.id) !== target.nativeId) { stale.push(item); continue; }
    const previous = registryBefore[scopeKey];
    const previousAt = Number(previous?.scheduledAt);
    const timeChanged = Number.isFinite(previousAt) && Math.abs(previousAt - target.deliveryAt) > 60_000;
    const previousSnooze = Number(previous?.snoozedUntil) || 0;
    const currentSnooze = Number(target.item.snoozedUntil) || 0;
    const snoozeChanged = previousSnooze !== currentSnooze;
    const contentChanged = String(item.title || '') !== String(target.item.title || '') || String(item.body || '') !== String(target.item.body || '');
    if (timeChanged || snoozeChanged || contentChanged) { stale.push(item); staleScopes.add(scopeKey); continue; }
    pendingByScope.set(scopeKey, item);
  }
  for (const item of delivered) {
    if (!isManagedNotification(item)) continue;
    const extra = item.extra || {};
    if (extra.test === true) continue;
    const scopeKey = typeof extra.scopeKey === 'string' ? extra.scopeKey :
      (typeof extra.notificationId === 'string' ? getNotificationScopeKey(extra.saveSlotId || 'default', extra.notificationId) : null);
    const target = scopeKey ? desired.get(scopeKey) : null;
    const previous = scopeKey ? registryBefore[scopeKey] : null;
    const snoozedUntil = Number(target?.item?.snoozedUntil);
    const snoozeAdvanced = Boolean(target && Number.isFinite(snoozedUntil) && snoozedUntil > (Number(previous?.snoozedUntil) || 0));
    if (!target || snoozeAdvanced) staleDelivered.push(item);
    else deliveredByScope.set(scopeKey, item);
  }
  let cancelled = 0;
  if (stale.length) {
    await LocalNotifications.cancel({ notifications: stale.map(item => ({ id: item.id })) });
    cancelled = stale.length;
  }
  if (staleDelivered.length) {
    try { await LocalNotifications.removeDeliveredNotifications({ notifications: staleDelivered.map(item => ({ id: item.id })) }); }
    catch (error) { console.warn('Could not remove obsolete delivered Android notifications.', error); }
  }
  const registry = {};
  let scheduled = 0, retained = 0;
  const toSchedule = [];
  const scheduleTargets = [];
  for (const [scopeKey, target] of desired) {
    const previous = registryBefore[scopeKey];
    if (pendingByScope.has(scopeKey)) {
      registry[scopeKey] = { id: target.nativeId, scheduledAt: target.deliveryAt, status: 'scheduled', type: target.item.type || 'system', expiresAt: target.item.expiresAt ?? null, snoozedUntil: target.item.snoozedUntil ?? null, title: target.item.title || '', body: target.item.body || '' };
      retained++;
      continue;
    }
    const snoozedUntil = Number(target.item.snoozedUntil);
    const snoozeAdvanced = Number.isFinite(snoozedUntil) && snoozedUntil > (Number(previous?.snoozedUntil) || 0);
    if (!staleScopes.has(scopeKey) && !snoozeAdvanced && (deliveredByScope.has(scopeKey) || previous?.status === 'delivered' || (Number.isFinite(Number(previous?.scheduledAt)) && Number(previous.scheduledAt) <= now))) {
      registry[scopeKey] = { ...(previous || {}), id: target.nativeId, scheduledAt: Number(previous?.scheduledAt) || target.deliveryAt, status: 'delivered', type: target.item.type || previous?.type || 'system', deliveredAt: Number(previous?.scheduledAt) || target.deliveryAt, expiresAt: target.item.expiresAt ?? previous?.expiresAt ?? null, snoozedUntil: target.item.snoozedUntil ?? null };
      retained++;
      continue;
    }
    toSchedule.push({
      id: target.nativeId,
      title: String(target.item.title || 'Techy Clicker').slice(0, 100),
      body: String(target.item.body || '').slice(0, 180),
      schedule: { at: new Date(target.deliveryAt) },
      channelId: channelFor(target.item.type),
      extra: { source: 'techy-clicker', notificationId: String(target.item.id), saveSlotId: slotId, scopeKey, actionPage: target.item.action?.page || '' }
    });
    scheduleTargets.push({ scopeKey, target });
  }
  if (toSchedule.length) {
    try {
      await LocalNotifications.schedule({ notifications: toSchedule });
      for (const { scopeKey, target } of scheduleTargets) {
        registry[scopeKey] = { id: target.nativeId, scheduledAt: target.deliveryAt, status: 'scheduled', type: target.item.type || 'system', expiresAt: target.item.expiresAt ?? null, snoozedUntil: target.item.snoozedUntil ?? null, title: target.item.title || '', body: target.item.body || '' };
        scheduled++;
      }
    } catch (batchError) {
      console.warn('Batched Android notification scheduling failed; retrying individually.', batchError);
      for (const { scopeKey, target } of scheduleTargets) {
        try {
          const notification = toSchedule.find(item => item.id === target.nativeId);
          await LocalNotifications.schedule({ notifications: [notification] });
          registry[scopeKey] = { id: target.nativeId, scheduledAt: target.deliveryAt, status: 'scheduled', expiresAt: target.item.expiresAt ?? null, snoozedUntil: target.item.snoozedUntil ?? null, title: target.item.title || '', body: target.item.body || '' };
          scheduled++;
        } catch (error) { failed++; console.warn('Could not schedule an Android notification.', error); }
      }
    }
  }
  writeRegistry(registry);
  return { ok: failed === 0, scheduled, cancelled, retained, failed, deferred };
}
export async function disableAndroidNotifications() {
  if (!supportsAndroidNotifications()) return { ok: false, reason: 'unsupported' };
  try {
    const pending = await LocalNotifications.getPending();
    const delivered = await LocalNotifications.getDeliveredNotifications();
    const cancelled = await cancelManagedNotifications(pending.notifications || []);
    const removedDelivered = await removeManagedDeliveredNotifications(delivered.notifications || []);
    writeRegistry({});
    return { ok: true, cancelled, removedDelivered };
  } catch (error) {
    console.warn('Could not cancel pending Android notifications.', error);
    return { ok: false, reason: 'unavailable', error };
  }
}
export async function getAndroidNotificationDiagnostics() {
  const permission = await getAndroidNotificationPermission();
  if (!permission.supported) return { supported: false, permission, pendingCount: 0, scheduledCount: 0 };
  try {
    const pending = await LocalNotifications.getPending();
    const managed = (pending.notifications || []).filter(isManagedNotification);
    const deliveredResult = await LocalNotifications.getDeliveredNotifications().catch(() => ({ notifications: [] }));
    const deliveredCount = (deliveredResult.notifications || []).filter(isManagedNotification).length;
    const registry = readRegistry();
    const scheduledCount = Object.values(registry).filter(item => item?.status !== 'delivered').length;
    return { supported: true, permission, pendingCount: managed.length, deliveredCount, scheduledCount,
      pending: managed.map(item => ({ id: item.id, title: String(item.title || ''), notificationId: item.extra?.notificationId || '', saveSlotId: item.extra?.saveSlotId || 'legacy' })) };
  } catch (error) {
    return { supported: true, permission, pendingCount: 0, scheduledCount: Object.keys(readRegistry()).length, error };
  }
}
export async function scheduleAndroidTestNotification({ title, body, translate: translateText = value => value } = {}) {
  if (!supportsAndroidNotifications()) return { ok: false, reason: 'unsupported' };
  const permission = await getAndroidNotificationPermission();
  if (permission.display !== 'granted') return { ok: false, reason: permission.display };
  try {
    await ensureNotificationChannels(translateText);
    const id = getNativeNotificationId('techy-clicker::developer-test::' + Date.now());
    await LocalNotifications.schedule({ notifications: [{
      id, title: String(title || translate(translateText, 'Techy Clicker notification test')).slice(0, 100),
      body: String(body || translate(translateText, 'Your Android notification delivery is working.')).slice(0, 180),
      schedule: { at: new Date(Date.now() + 10_000) }, channelId: 'reminders',
      extra: { source: 'techy-clicker', test: true }
    }] });
    return { ok: true, id };
  } catch (error) { return { ok: false, reason: error?.message || 'unavailable', error }; }
}
export function addAndroidNotificationActionListener(callback) {
  if (!supportsAndroidNotifications() || typeof callback !== 'function') return null;
  return LocalNotifications.addListener('localNotificationActionPerformed', event => callback(event?.notification?.extra || {}));
}
