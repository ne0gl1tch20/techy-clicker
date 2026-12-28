import { Capacitor } from '@capacitor/core';
import { detectRuntimeEnvironment } from './runtime-environment.js';
import { resolveNotificationDeliveryTime, selectNotificationCandidatesWithCooldown } from './notification-scheduling.js';

export function supportsWindowsNotifications({ Capacitor: runtimeCapacitor = Capacitor, window: hostWindow = globalThis.window } = {}) {
  if (!hostWindow || typeof hostWindow.__TAURI__?.core?.invoke !== 'function') return false;
  return detectRuntimeEnvironment({ Capacitor: runtimeCapacitor, window: hostWindow }).platform === 'windows';
}

export async function syncWindowsNotifications(notifications, {
  enabled = true, quietHours = {}, maxPerDay = 3,
  preferredTimeEnabled = false, preferredTime = '18:00',
  categoryCooldownMinutes = 240, suppressWhileActive = true,
  isAppActive = false, saveSlotId = 'default'
} = {}) {
  if (!supportsWindowsNotifications()) return { ok: false, reason: 'unsupported' };
  const invoke = window.__TAURI__.core.invoke;
  if (!enabled) {
    return invoke('sync_windows_notifications', { items: [], enabled: false, suppressWhileActive });
  }
  const now = Date.now();
  const candidates = [];
  for (const item of Array.isArray(notifications) ? notifications : []) {
    if (!item || item.readAt || item.dismissedAt || item.claimedAt) continue;
    const deliverAt = resolveNotificationDeliveryTime(item, {
      now, quietHours, preferredTimeEnabled, preferredTime
    });
    if (deliverAt === null) continue;
    candidates.push({
      scopeKey: String(saveSlotId || 'default') + '::' + String(item.id || ''),
      deliveryAt: deliverAt,
      item
    });
  }
  const grouped = new Map();
  for (const candidate of candidates) {
    const date = new Date(candidate.deliveryAt);
    const day = [date.getFullYear(), date.getMonth(), date.getDate()].join('-');
    if (!grouped.has(day)) grouped.set(day, []);
    grouped.get(day).push(candidate);
  }
  const selected = [];
  const dailyLimit = Math.max(0, Math.min(10, Math.floor(Number(maxPerDay) || 0)));
  const cooldownMs = Math.max(0, Math.min(1440, Number(categoryCooldownMinutes) || 0)) * 60_000;
  for (const dayCandidates of grouped.values()) {
    selected.push(...selectNotificationCandidatesWithCooldown(dayCandidates, dailyLimit, cooldownMs, []));
  }
  selected.sort((a, b) => a.deliveryAt - b.deliveryAt);
  const items = selected.slice(0, 10).map(({ item, deliveryAt }) => ({
    id: String(item.id),
    title: String(item.title || 'Techy Clicker').slice(0, 100),
    body: String(item.body || '').slice(0, 300),
    deliverAt: new Date(deliveryAt).toISOString(),
    saveSlotId: String(saveSlotId || 'default')
  }));
  return invoke('sync_windows_notifications', { items, enabled: true, suppressWhileActive });
}

export async function disableWindowsNotifications() {
  if (!supportsWindowsNotifications()) return { ok: false, reason: 'unsupported' };
  return window.__TAURI__.core.invoke('sync_windows_notifications', { items: [], enabled: false, suppressWhileActive: true });
}

export async function scheduleWindowsTestNotification({ title, body } = {}) {
  if (!supportsWindowsNotifications()) return { ok: false, reason: 'unsupported' };
  const result = await window.__TAURI__.core.invoke('sync_windows_notifications', {
    enabled: true,
    suppressWhileActive: false,
    items: [{
      id: 'developer-test-' + Date.now(),
      title: String(title || 'Techy Clicker notification test'),
      body: String(body || 'Your Windows notification delivery is working.'),
      deliverAt: new Date(Date.now() + 10_000).toISOString(),
      saveSlotId: 'developer-test'
    }]
  });
  return { ok: true, ...result };
}
