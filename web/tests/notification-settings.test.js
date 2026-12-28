import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const gameSession = await readFile(new URL('../src/core/game-session.js', import.meta.url), 'utf8');
const moduleSource = await readFile(new URL('../src/interactions/notification-settings.js', import.meta.url), 'utf8');

test('notification preferences are isolated from the main game controller', () => {
  assert.match(main, /import \{ setupNotificationPreferencesInteractions \} from '\.\/interactions\/notification-settings\.js'/);
  assert.match(gameSession, /setupNotificationPreferencesInteractions\(\{/);
  assert.doesNotMatch(main, /function setupNotificationPreferences\(\)/);
});

test('notification settings preserve permission checks, quiet hours and persistence', () => {
  assert.match(moduleSource, /notifications-quiet-hours/);
  assert.match(moduleSource, /notifications-android/);
  assert.match(moduleSource, /getAndroidNotificationPermission\(\)/);
  assert.match(moduleSource, /await saveSettings\(settings\)/);
  assert.match(moduleSource, /syncAndroidNotificationDelivery\(\)/);
  assert.match(moduleSource, /await disableAndroidNotifications\(\)/);
});

test('quiet hours expose editable start and end times and persist both values', () => {
  assert.ok(moduleSource.includes('notifications-quiet-start'));
  assert.ok(moduleSource.includes('notifications-quiet-end'));
  assert.ok(moduleSource.includes('prefs.quietHours[key] = input.value'));
  assert.ok(moduleSource.includes('await saveQuietHours()'));
});

test('adaptive notification settings expose preferred time, cooldown and active-play suppression', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  for (const id of [
    'notifications-preferred-enabled', 'notifications-preferred-time',
    'notifications-category-cooldown', 'notifications-suppress-active'
  ]) assert.ok(html.includes(id), id);
  assert.match(moduleSource, /prefs\.preferredTimeEnabled = preferredEnabled\.checked/);
  assert.match(moduleSource, /prefs\.categoryCooldownMinutes = Math\.floor\(value\)/);
  assert.match(moduleSource, /prefs\.suppressWhileActive = suppressActive\.checked/);
  assert.match(main, /isAppActive: \(\) => !document\.hidden/);
});

test('adaptive notification controls are translated in every shipped locale', async () => {
  const localeDir = new URL('../src/locales/', import.meta.url);
  const files = (await readdir(localeDir)).filter(file => file.endsWith('.json'));
  assert.equal(files.length, 23);
  const keys = [
    'Use preferred delivery time', 'Send optional reminders at the time you choose.',
    'Preferred time', 'Category cooldown (minutes)',
    'Minimum spacing between reminders in the same category.',
    'Pause system notifications while playing',
    'Deliver eligible reminders after you leave the game.'
  ];
  for (const file of files) {
    const locale = JSON.parse(await readFile(new URL(file, localeDir), 'utf8'));
    for (const key of keys) {
      assert.equal(typeof locale[key], 'string', file + ' missing ' + key);
      assert.notEqual(locale[key], '', file + ' empty ' + key);
    }
  }
});

test('preferred-time label uses its localized source key', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('data-i18n="Preferred time">Preferred time</span>'));
});


test('native notification capability callbacks are safely injected and default to browser-safe no-ops', () => {
  assert.match(moduleSource, /supportsAndroidNotifications = \(\) => false/);
  assert.match(moduleSource, /supportsWindowsNotifications = \(\) => false/);
  assert.match(moduleSource, /supportsWindowsNotifications\(\)/);
  assert.match(moduleSource, /supportsAndroidNotifications\(\)/);
  assert.match(moduleSource, /typeof App\?\.addListener === 'function'/);
});

test('Windows verification only auto-runs when Tauri source changes', async () => {
  const workflow = await readFile(new URL('../../.github/workflows/windows-desktop-verify.yml', import.meta.url), 'utf8');
  assert.match(workflow, /paths:\s*\n\s*- ["']?web\/src-tauri\/\*\*["']?/);
  const pushTrigger = workflow.match(/push:[\s\S]*?workflow_dispatch:/)?.[0] ?? '';
  assert.ok(pushTrigger, 'workflow must define a push trigger before manual dispatch');
  assert.doesNotMatch(pushTrigger, /web\/bootstrap|web\/package\.json|web\/package-lock\.json|package-windows/);
});
