# Techy Clicker Notification Engine

## Scope

The notification engine separates the save-backed in-game Mailbox from Android system delivery. The Mailbox remains the authoritative place for claimable rewards and notification history. Android notifications are optional reminders that may be delivered while the app is closed.

## Architecture

- `notification-rules.js`: evaluates current gameplay conditions and produces notification candidates.
- `notification-sync.js`: coordinates contextual rules, app-wide preferences, the active save slot and delivery reconciliation.
- `notification-scheduling.js`: pure time, quiet-hour, expiration, snooze and stable-ID helpers.
- `android-notifications.js`: Capacitor Local Notifications permission, channel, pending-list, scheduling, cancellation and diagnostics adapter.
- `game-session.js`: starts a non-blocking reconciliation after settings and the active save have loaded.
- `developer-tools.js`: exposes local diagnostics and native test commands.

## Current gameplay rules

1. A completed, unclaimed event task creates a save-backed event notification with a deduplication key and an Events destination.
2. After the daily login objective is claimed, a local Android reminder is scheduled for the next device-local midnight. It expires 24 hours later and opens Objectives. It is not inserted into the Mailbox.
3. Other reminder types can use the same scheduling contract when a real game-state trigger is added.

The current game uses continuous passive TP production and does not have an energy-refill meter or finite production queue. The engine deliberately does not invent TP-completion or energy-full notifications. Those rules can be registered when the corresponding mechanics exist.

## Scheduling and reliability

- Native IDs are deterministic and namespaced by save-slot ID plus notification ID.
- Android's pending and delivered-notification lists are reconciled against the active save. The local registry remembers delivered attempts so an unread item is not repeatedly re-posted after the player swipes it away.
- Reconciliation cancels obsolete Techy Clicker schedules, repairs missing schedules and refreshes changed copy or due times.
- Native schedules are prioritized by notice priority, capped by the configured per-day limit for each device-local calendar day, and submitted in a batch with an individual-schedule fallback if the batch fails.
- Quiet-hours deferral is revalidated against both expiry and maximum age after the deferral is calculated, so a notice cannot be resurrected beyond its valid delivery window.
- Players can choose an optional preferred local delivery time, set a per-category cooldown, and pause system notifications while actively using the game. These settings are persisted with app preferences and localized across all 23 supported locales.
- Foreground/background transitions trigger reconciliation: pending optional system notices are cancelled while the player is active and eligible notices are recalculated when the app backgrounds. Returning to the app reconciles stale schedules again.
- Category cooldowns are applied during priority selection, with existing schedules retained and repeated notices in the same category spaced apart.
- Device-local dates are recalculated during each reconciliation. Startup and app-resume reconciliation repair stale schedules after timezone changes or process restarts; actual reboot behavior still requires a physical-device check.
- Quiet hours defer reminders to the next allowed local time. A 24-hour quiet window suppresses scheduling.
- Snoozed items are scheduled no earlier than their snooze timestamp. Expired and over-age items are not delivered.
- Only Techy Clicker-owned notifications are cancelled. The test notification is preserved during ordinary reconciliation and removed when Android notifications are disabled.
- Startup delivery reconciliation is fire-and-forget and must never delay the game screen.
- The system uses ordinary Capacitor scheduling. It does not request exact-alarm access.

## Channels

Stable Android channel IDs: `rewards`, `events`, `reminders`, `gameplay`, and `system`. Channel names and descriptions use the selected game locale. Android users remain in control of channel importance and sound after channel creation.

## Developer commands

- `notifications`: show permission, pending and registered schedule counts.
- `syncnotifications`: run a reconciliation pass.
- `testnotification`: schedule a localized test notification for approximately ten seconds later.

These commands are for the developer console. Native delivery requires the installed Android app and notification permission.

## Remote delivery

Firebase Cloud Messaging is not configured. There is no device-token registration or remote sender in this implementation. Remote announcements should be added only with an authenticated backend, consent-aware token lifecycle, server-side targeting and a separate remote-delivery adapter. Local gameplay reminders must remain offline-capable.

## Validation

Run from `web/`:

```sh
npm test
npm run build
npm run build:bootstrap:check
```

Physical-device checks are still required for app-closed delivery, permission revocation, reboot restoration, timezone changes, save-slot switching and Android channel settings. No emulator is required by the project test plan.
