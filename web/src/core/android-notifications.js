import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

const SCHEDULED_KEY = 'techy-clicker-native-notification-ids-v1';
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const DELIVERY_DELAY_MS = 30 * 60 * 1000;

export function supportsAndroidNotifications() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function getAndroidNotificationPermission() {
  if (!supportsAndroidNotifications()) return { supported: false, display: 'unsupported' };
  try {
    const result = await LocalNotifications.checkPermissions();
    return { supported: true, display: result.display || 'prompt' };
  } catch (error) {
    return { supported: true, display: 'unavailable', error };
  }
}

export async function enableAndroidNotifications() {
  if (!supportsAndroidNotifications()) return { ok: false, reason: 'unsupported' };
  try {
    let permission = await LocalNotifications.checkPermissions();
    if (permission.display !== 'granted') {
      if (permission.display === 'denied') return { ok: false, reason: 'denied' };
      permission = await LocalNotifications.requestPermissions();
    }
    if (permission.display !== 'granted') return { ok: false, reason: 'denied' };
    await LocalNotifications.createChannel({ id: 'rewards', name: 'Rewards and achievements', description: 'Optional reminders about rewards ready to claim', importance: 3 });
    await LocalNotifications.createChannel({ id: 'events', name: 'Events', description: 'New event content and event rewards', importance: 3 });
    await LocalNotifications.createChannel({ id: 'reminders', name: 'Gameplay reminders', description: 'Optional gameplay reminders and suggestions', importance: 2 });
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: 'unavailable', error };
  }
}

function readScheduledIds() {
  try {
    const value = JSON.parse(localStorage.getItem(SCHEDULED_KEY) || '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch { return {}; }
}

function writeScheduledIds(value) {
  try {
    const entries = Object.entries(value).slice(-200);
    localStorage.setItem(SCHEDULED_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {}
}

function numericId(value) {
  let hash = 2166136261;
  for (const char of String(value)) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % 2147483646 + 1;
}

function channelFor(type) {
  if (type === 'achievement' || type === 'reward') return 'rewards';
  if (type === 'event') return 'events';
  return 'reminders';
}

export async function syncAndroidNotifications(notifications, { enabled, quietHours } = {}) {
  if (!supportsAndroidNotifications()) return { ok: false, reason: 'unsupported' };
  if (!enabled) {
    await disableAndroidNotifications();
    return { ok: true, scheduled: 0 };
  }
  const permission = await getAndroidNotificationPermission();
  if (permission.display !== 'granted') return { ok: false, reason: permission.display };
  const now = Date.now();
  const quiet = quietHours && typeof quietHours === 'object' && quietHours.enabled === true;
  const current = new Date(now);
  if (quiet) {
    const [sh, sm] = String(quietHours.start || '22:00').split(':').map(Number);
    const [eh, em] = String(quietHours.end || '08:00').split(':').map(Number);
    const minute = current.getHours() * 60 + current.getMinutes();
    const start = sh * 60 + sm, end = eh * 60 + em;
    if (start === end || (start < end ? minute >= start && minute < end : minute >= start || minute < end)) {
      const pendingDuringQuiet = await LocalNotifications.getPending();
      if (pendingDuringQuiet.notifications.length) await LocalNotifications.cancel({ notifications: pendingDuringQuiet.notifications.map(item => ({ id: item.id })) });
      writeScheduledIds({});
      return { ok: true, scheduled: 0, reason: 'quiet-hours' };
    }
  }
  const pendingResult = await LocalNotifications.getPending();
  const pending = pendingResult.notifications || [];
  const scheduled = readScheduledIds();
  const active = new Set((notifications || []).filter(item => item && !item.readAt && !item.dismissedAt && (!item.snoozedUntil || item.snoozedUntil <= now)).map(item => String(item.id)));
  const stale = pending.filter(item => !active.has(String(item.extra?.notificationId || '')));
  if (stale.length) await LocalNotifications.cancel({ notifications: stale.map(item => ({ id: item.id })) });
  let count = 0;
  for (const item of notifications || []) {
    if (!item || item.readAt || item.dismissedAt || (item.snoozedUntil && item.snoozedUntil > now)) continue;
    const id = String(item.id);
    if (scheduled[id]) continue;
    const createdAt = Number(item.createdAt);
    if (!Number.isFinite(createdAt) || now - createdAt > MAX_AGE_MS || createdAt > now + 60_000) continue;
    const at = new Date(Math.max(now + 60_000, createdAt + DELIVERY_DELAY_MS));
    await LocalNotifications.schedule({ notifications: [{
      id: numericId(id),
      title: String(item.title || 'Techy Clicker').slice(0, 100),
      body: String(item.body || '').slice(0, 180),
      schedule: { at },
      channelId: channelFor(item.type),
      extra: { notificationId: id, actionPage: item.action?.page || '' }
    }] });
    scheduled[id] = numericId(id);
    count++;
  }
  writeScheduledIds(scheduled);
  return { ok: true, scheduled: count };
}

export async function disableAndroidNotifications() {
  if (!supportsAndroidNotifications()) return;
  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length) {
      await LocalNotifications.cancel({ notifications: pending.notifications.map(item => ({ id: item.id })) });
    }
  } catch (error) {
    console.warn('Could not cancel pending Android notifications.', error);
  }
  writeScheduledIds({});
}

export function addAndroidNotificationActionListener(callback) {
  if (!supportsAndroidNotifications() || typeof callback !== 'function') return null;
  return LocalNotifications.addListener('localNotificationActionPerformed', event => callback(event?.notification?.extra || {}));
}
