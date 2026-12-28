import { evaluateNotificationRules } from './notification-rules.js';

export function createNotificationSync({
  getState,
  getSettings,
  getEventView,
  getActiveSaveSlotId = () => 'default',
  normalizeNotificationPreferences,
  markClaimedEventNotificationsRead,
  addNotification,
  persist,
  supportsAndroidNotifications,
  syncAndroidNotifications,
  supportsWindowsNotifications = () => false,
  syncWindowsNotifications = async () => ({ ok: false, reason: 'unsupported' }),
  getAndroidNotificationPermission,
  saveSettings,
  disableAndroidNotifications,
  getNotifications,
  isAppActive = () => false,
  $,
  toast,
  translate = value => value
}) {
  let deliverySync = null;

  function syncContextualNotifications() {
    const state = getState();
    const settings = getSettings();
    if (!state || !settings) return;

    const preferences = normalizeNotificationPreferences(settings.notificationPreferences);
    let changed = false;
    const mailboxItems = Array.isArray(state.notifications) ? state.notifications : [];
    const retainedMail = mailboxItems.filter(item =>
      !['achievement', 'nudge', 'reminder'].includes(item?.type)
    );
    if (retainedMail.length !== mailboxItems.length) {
      state.notifications = retainedMail;
      changed = true;
    }

    const eventView = getEventView(state);
    changed = markClaimedEventNotificationsRead(
      state, eventView.tasks.filter(item => item.claimed).map(item => item.id)
    ) || changed;

    for (const candidate of evaluateNotificationRules({ eventView, state, translate }).filter(item => item.type === 'event')) {
      changed = addNotification(state, candidate, { preferences }).ok || changed;
    }

    if (changed) {
      void persist();
      void syncAndroidNotificationDelivery().catch(error => console.warn('Contextual notification delivery sync failed.', error));
    }
  }

  function syncAndroidNotificationDelivery() {
    if (deliverySync) return deliverySync;
    deliverySync = (async () => {
      const state = getState(), settings = getSettings();
      if (!state || !settings) return { ok: false, reason: 'not-ready' };
      const preferences = normalizeNotificationPreferences(settings.notificationPreferences);
      const saveSlotId = getActiveSaveSlotId() || 'default';
      if (supportsWindowsNotifications()) {
        const eligible = (Array.isArray(state.notifications) ? state.notifications : []).filter(item =>
          (item?.type !== 'reminder' || preferences.reminders) && (item?.type !== 'nudge' || preferences.nudges)
        );
        const dailyCandidates = evaluateNotificationRules({ eventView: getEventView(state), state, now: Date.now(), translate })
          .filter(item => item.type === 'reminder' && preferences.reminders);
        return syncWindowsNotifications([...eligible, ...dailyCandidates], {
          enabled: preferences.windowsEnabled && preferences.enabled,
          quietHours: preferences.quietHours, maxPerDay: preferences.maxPerDay,
          preferredTimeEnabled: preferences.preferredTimeEnabled, preferredTime: preferences.preferredTime,
          categoryCooldownMinutes: preferences.categoryCooldownMinutes,
          suppressWhileActive: preferences.suppressWhileActive, isAppActive: Boolean(isAppActive()), saveSlotId
        });
      }
      // Browser/Chrome sessions must never enter the Android plugin permission or scheduling path.
      // Keep the in-game inbox active while treating native delivery as an unavailable optional feature.
      if (!supportsAndroidNotifications()) {
        return { ok: true, scheduled: 0, cancelled: 0, retained: 0, failed: 0, deferred: 0, reason: 'unsupported-platform' };
      }
      if (!preferences.androidEnabled || !preferences.enabled) {
        if (supportsAndroidNotifications()) return syncAndroidNotifications([], { enabled: false, saveSlotId });
        return { ok: true, scheduled: 0, cancelled: 0, retained: 0, failed: 0, deferred: 0 };
      }
      const permission = await getAndroidNotificationPermission();
      if (permission.display !== 'granted') {
        if (permission.display === 'denied' || permission.display === 'prompt') {
          preferences.androidEnabled = false;
          settings.notificationPreferences = normalizeNotificationPreferences(preferences);
          await saveSettings(settings);
          await disableAndroidNotifications();
          const control = $('#notifications-android');
          if (control) control.checked = false;
          if (permission.display === 'denied') toast(translate('Android notification permission is unavailable. The in-game inbox remains active.'));
        }
        return { ok: false, reason: permission.display };
      }
      const eligible = (Array.isArray(state.notifications) ? state.notifications : []).filter(item =>
        (item?.type !== 'reminder' || preferences.reminders) &&
        (item?.type !== 'nudge' || preferences.nudges)
      );
      const dailyCandidates = evaluateNotificationRules({
        eventView: getEventView(state), state, now: Date.now(), translate
      }).filter(item => item.type === 'reminder');
      const scheduledItems = [...eligible, ...dailyCandidates.filter(item => preferences.reminders)];
      return syncAndroidNotifications(scheduledItems, {
        enabled: true, quietHours: preferences.quietHours, maxPerDay: preferences.maxPerDay,
        preferredTimeEnabled: preferences.preferredTimeEnabled, preferredTime: preferences.preferredTime,
        categoryCooldownMinutes: preferences.categoryCooldownMinutes,
        suppressWhileActive: preferences.suppressWhileActive, isAppActive: Boolean(isAppActive()), saveSlotId, translate
      });
    })().catch(error => {
      console.warn('Android notification reconciliation failed.', error);
      return { ok: false, reason: 'unavailable', error };
    }).finally(() => { deliverySync = null; });
    return deliverySync;
  }

  async function reconcileNotificationDelivery() {
    syncContextualNotifications();
    return syncAndroidNotificationDelivery();
  }

  return { syncContextualNotifications, syncAndroidNotificationDelivery, reconcileNotificationDelivery };
}
