// Owns notification preference controls and native permission rechecks.
export function setupNotificationPreferencesInteractions({
  $, settings, normalizeNotificationPreferences,
  supportsAndroidNotifications = () => false,
  supportsWindowsNotifications = () => false,
  window, enableAndroidNotifications, disableAndroidNotifications,
  saveSettings, syncAndroidNotificationDelivery, App,
  getAndroidNotificationPermission, toast, translate = value => value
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
    const windows = $('#notifications-windows');
    if (windows) {
      const supported = supportsWindowsNotifications();
      windows.disabled = !supported;
      windows.checked = supported && prefs.windowsEnabled;
      windows.closest('.setting-row')?.classList.toggle('hidden', !supported);
      windows.addEventListener('change', async () => {
        prefs.windowsEnabled = windows.checked;
        settings.notificationPreferences = normalizeNotificationPreferences(prefs);
        await saveSettings(settings);
        void syncAndroidNotificationDelivery();
      });
    }
    const quiet = $('#notifications-quiet-hours');
    const quietStart = $('#notifications-quiet-start');
    const quietEnd = $('#notifications-quiet-end');
    const quietInputs = [quietStart, quietEnd].filter(Boolean);
    const syncQuietControls = () => {
      if (quietStart) quietStart.value = prefs.quietHours.start;
      if (quietEnd) quietEnd.value = prefs.quietHours.end;
      for (const input of quietInputs) input.disabled = !prefs.quietHours.enabled;
    };
    const saveQuietHours = async () => {
      settings.notificationPreferences = normalizeNotificationPreferences(prefs);
      await saveSettings(settings);
      void syncAndroidNotificationDelivery();
    };
    if (quiet) {
      quiet.checked = prefs.quietHours.enabled;
      syncQuietControls();
      quiet.addEventListener('change', async () => {
        prefs.quietHours.enabled = quiet.checked;
        syncQuietControls();
        await saveQuietHours();
      });
    }
    for (const [input, key] of [[quietStart, 'start'], [quietEnd, 'end']]) {
      input?.addEventListener('change', async () => {
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.value)) {
          input.value = prefs.quietHours[key];
          return;
        }
        prefs.quietHours[key] = input.value;
        await saveQuietHours();
      });
    }

    const preferredEnabled = $('#notifications-preferred-enabled');
    const preferredTime = $('#notifications-preferred-time');
    const cooldown = $('#notifications-category-cooldown');
    const suppressActive = $('#notifications-suppress-active');
    const syncAdaptiveControls = () => {
      if (preferredEnabled) preferredEnabled.checked = prefs.preferredTimeEnabled;
      if (preferredTime) {
        preferredTime.value = prefs.preferredTime;
        preferredTime.disabled = !prefs.preferredTimeEnabled;
      }
      if (cooldown) cooldown.value = String(prefs.categoryCooldownMinutes);
      if (suppressActive) suppressActive.checked = prefs.suppressWhileActive;
    };
    const saveAdaptivePreferences = async () => {
      settings.notificationPreferences = normalizeNotificationPreferences(prefs);
      await saveSettings(settings);
      syncAdaptiveControls();
      void syncAndroidNotificationDelivery();
    };
    syncAdaptiveControls();
    preferredEnabled?.addEventListener('change', async () => {
      prefs.preferredTimeEnabled = preferredEnabled.checked;
      await saveAdaptivePreferences();
    });
    preferredTime?.addEventListener('change', async () => {
      if (!/^([01]\\d|2[0-3]):[0-5]\\d$/.test(preferredTime.value)) {
        preferredTime.value = prefs.preferredTime;
        return;
      }
      prefs.preferredTime = preferredTime.value;
      await saveAdaptivePreferences();
    });
    cooldown?.addEventListener('change', async () => {
      const value = Number(cooldown.value);
      if (!Number.isFinite(value) || value < 0 || value > 1440) {
        cooldown.value = String(prefs.categoryCooldownMinutes);
        return;
      }
      prefs.categoryCooldownMinutes = Math.floor(value);
      await saveAdaptivePreferences();
    });
    suppressActive?.addEventListener('change', async () => {
      prefs.suppressWhileActive = suppressActive.checked;
      await saveAdaptivePreferences();
    });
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
          const result = await enableAndroidNotifications({ translate });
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
      if (supported && typeof App?.addListener === 'function') {
        App.addListener('appStateChange', async ({ isActive }) => {
          if (!prefs.androidEnabled) return;
          if (!isActive) {
            void syncAndroidNotificationDelivery();
            return;
          }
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
