export function createNotificationSync({
  getState,
  getSettings,
  getEventView,
  normalizeNotificationPreferences,
  markClaimedEventNotificationsRead,
  addNotification,
  persist,
  supportsAndroidNotifications,
  syncAndroidNotifications,
  getAndroidNotificationPermission,
  saveSettings,
  disableAndroidNotifications,
  getNotifications,
  $,
  toast
}) {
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

    if (eventView.enabled) {
      for (const task of eventView.tasks.filter(item => item.complete && !item.claimed)) {
        changed = addNotification(state, {
          type: 'event',
          title: 'Event reward ready',
          body: task.title + ' is complete. Open Events to review and claim its Gem reward.',
          dedupeKey: 'beta-reward:' + task.id,
          priority: 'high',
          action: { page: 'events' }
        }, { preferences }).ok || changed;
      }
    }

    if (changed) persist();
  }

  async function syncAndroidNotificationDelivery() {
    const state = getState();
    const settings = getSettings();
    if (!state || !settings) return;

    const preferences = normalizeNotificationPreferences(settings.notificationPreferences);
    if (!preferences.androidEnabled || !preferences.enabled) {
      if (supportsAndroidNotifications()) {
        await syncAndroidNotifications([], { enabled: false });
      }
      return;
    }

    const permission = await getAndroidNotificationPermission();
    if (permission.display !== 'granted') {
      preferences.androidEnabled = false;
      settings.notificationPreferences = normalizeNotificationPreferences(preferences);
      await saveSettings(settings);
      await disableAndroidNotifications();
      const control = $('#notifications-android');
      if (control) control.checked = false;
      toast('Android notification permission is unavailable. The in-game inbox remains active.');
      return;
    }

    const eligible = getNotifications(state, { includeRead: false }).filter(item =>
      (item.type !== 'reminder' || preferences.reminders) &&
      (item.type !== 'nudge' || preferences.nudges)
    );
    await syncAndroidNotifications(eligible, {
      enabled: true,
      quietHours: preferences.quietHours
    });
  }

  return { syncContextualNotifications, syncAndroidNotificationDelivery };
}
