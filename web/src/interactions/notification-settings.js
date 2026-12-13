// Owns notification preference controls and native permission rechecks.
export function setupNotificationPreferencesInteractions({
  $, settings, normalizeNotificationPreferences, supportsAndroidNotifications,
  window, enableAndroidNotifications, disableAndroidNotifications,
  saveSettings, syncAndroidNotificationDelivery, App,
  getAndroidNotificationPermission, toast
}) {
  settings.notificationPreferences = normalizeNotificationPreferences(settings.notificationPreferences);
    const prefs = settings.notificationPreferences;
    const controls = {
      'notifications-enabled': 'enabled',
      'notifications-reminders': 'reminders',
      'notifications-nudges': 'nudges'
    };
    for (const [id, key] of Object.entries(controls)) {
      const input = $('#' + id);
      if (!input) continue;
      input.checked = prefs[key];
      input.addEventListener('change', async () => {
        prefs[key] = input.checked;
        settings.notificationPreferences = normalizeNotificationPreferences(prefs);
        await saveSettings(settings);
        void syncAndroidNotificationDelivery();
      });
    }
    const quiet = $('#notifications-quiet-hours');
    if (quiet) {
      quiet.checked = prefs.quietHours.enabled;
      quiet.addEventListener('change', async () => {
        prefs.quietHours.enabled = quiet.checked;
        settings.notificationPreferences = normalizeNotificationPreferences(prefs);
        await saveSettings(settings);
        void syncAndroidNotificationDelivery();
      });
    }
    const android = $('#notifications-android');
    if (android) {
      const supported = supportsAndroidNotifications();
      android.disabled = !supported;
      android.checked = supported && prefs.androidEnabled;
      android.closest('.setting-row')?.classList.toggle('hidden', !supported);
      android.addEventListener('change', async () => {
        if (android.checked) {
          const accepted = window.confirm('Allow Techy Clicker to send optional Android notifications for rewards, events and reminders? You can still use the in-game inbox without this permission.');
          if (!accepted) { android.checked = false; return; }
          const result = await enableAndroidNotifications();
          if (!result.ok) {
            android.checked = false;
            prefs.androidEnabled = false;
            settings.notificationPreferences = normalizeNotificationPreferences(prefs);
            await saveSettings(settings);
            toast(result.reason === 'denied' ? 'Android notification permission is off. You can enable it in Android app settings.' : 'Android notifications are unavailable. The in-game inbox still works.');
            return;
          }
          prefs.androidEnabled = true;
        } else {
          prefs.androidEnabled = false;
          await disableAndroidNotifications();
        }
        settings.notificationPreferences = normalizeNotificationPreferences(prefs);
        await saveSettings(settings);
        void syncAndroidNotificationDelivery();
      });
      if (supported) {
        App.addListener('appStateChange', async ({ isActive }) => {
          if (!isActive || !prefs.androidEnabled) return;
          const permission = await getAndroidNotificationPermission();
          if (permission.display !== 'granted') {
            prefs.androidEnabled = false;
            android.checked = false;
            settings.notificationPreferences = normalizeNotificationPreferences(prefs);
            await saveSettings(settings);
            await disableAndroidNotifications();
            toast('Android notification permission was turned off. Your in-game inbox is unaffected.');
          } else {
            void syncAndroidNotificationDelivery();
          }
        });
      }
    }
}
