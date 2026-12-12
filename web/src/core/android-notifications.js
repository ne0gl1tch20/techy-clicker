import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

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
}
