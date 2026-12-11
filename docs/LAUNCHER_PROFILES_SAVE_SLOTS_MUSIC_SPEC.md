# Techy Clicker: Launcher, Profiles, Save Slots and Music Systems

Status: approved implementation specification

## Product goal

Turn the Android APK into a lightweight launcher shell that boots independently of the downloadable game bundle. The launcher prepares a local player profile and save slot, then downloads and verifies game resources only after the player explicitly confirms.

## First-launch flow

1. Start the APK and load the self-contained bootstrap shipped inside the APK. The bootstrap must not import or depend on the downloadable game bundle.
2. Create a local player profile with display name, selectable avatar and customizable banner.
3. Generate a stable, locally stored account ID. This is a local identity identifier, not an online account.
4. Create or select a save slot.
5. Show a final setup summary and an explicit **START DOWNLOAD** confirmation button. Do not contact the resource download endpoint or begin downloading required game resources before this button is pressed.
6. After confirmation, check the manifest, compare installed and remote versions, download the required bundle, report progress, verify SHA-256, safely install to app-private storage and launch the game.
7. If setup or downloading fails or is interrupted, retain the profile and selected slot, keep the bootstrap usable, and allow retry without recreating the profile.

If a compatible game bundle is already installed, skip first-time resource acquisition and proceed through the normal update check. Profile management and save-slot selection remain accessible after first launch.

## Bootstrap and native architecture

- Bundle a minimal HTML/CSS/JS bootstrap in the APK.
- Keep bootstrap assets separate from OTA game resources.
- The native Android shell owns the trusted bootstrap entry point and resource installation handoff.
- Keep downloaded game content in app-private storage; verify archives before activation and retain rollback behavior.
- Do not make bootstrap availability depend on GitHub Pages, network access or a successful prior download.
- Native launcher/bootstrap changes require a new APK. Game-only changes can continue using the existing OTA bundle mechanism.
- The bootstrap must recover cleanly after process death, device restart, network loss or failed installation.

## Download confirmation and diagnostics

- The final setup screen has a clear **START DOWNLOAD** button and a summary of profile name, account ID and selected save slot.
- No automatic download before confirmation.
- With debug mode enabled, show a live, timestamped log stream during manifest checks, connection, download, checksum verification, extraction, activation and launch. Include severity, progress and errors; support copy/export.
- With debug mode disabled, show the clean progress UI with status, percentage and an accessible error/retry state.
- Logs must be emitted as events while work is happening, not reconstructed after completion.
- Keep the existing native updater's HTTPS, SHA-256, safe extraction and rollback protections.

## Profiles

- Local profile creation and selection.
- Display name, avatar and customizable banner.
- Stable locally generated account ID.
- Profiles own their save-slot collection.
- Profile identity metadata must be stored separately from game progress and global app preferences.
- Clarify in UI that the ID is local-only unless a future server-backed account service is implemented.

## Save Slot Manager

Each slot stores game progress: coins/Tech Points, gems, upgrades, generators, production, progression, achievements, daily reward streak/history, statistics, playtime and applicable game-specific settings.

Slot actions:
- Create, rename, switch, duplicate and delete with confirmation.
- Export and import JSON with schema validation.
- Reset an individual slot.
- Show last-played time and a progress summary.
- Autosave before switching.
- Use atomic writes and create a backup before import/reset.
- Switching slots must never mutate another slot or global preferences.

## Global application preferences

Keep these outside save slots so they survive profile/slot changes:
- Music and sound-effect volume.
- Background music behavior and selected playlist.
- Display and interface preferences.
- Update channel and update preferences.
- Accessibility settings.

## Background Music Studio

- Import through Android ACTION_SEND / ACTION_SEND_MULTIPLE sharing and Android's file picker.
- Support MP3, WAV, OGG, FLAC and M4A where the platform decoder supports them.
- Copy imports into app-private storage so source-file deletion does not break playback.
- Validate file type and readability; handle unsupported/corrupt files with a useful error.
- Avoid loading whole tracks into memory.
- Use one playback manager to prevent overlapping audio sessions.
- Playlists, reorder, repeat-one, repeat-all and shuffle.
- Independent music volume, fade transitions, track metadata and remembered playlist/position.
- Continue between game screens; optional mute/pause while app is backgrounded.
- If the player attempts to import music during first-time setup/resource installation, show an **Import unavailable** popup explaining that importing unlocks after initial resource installation and game initialization. Do not interrupt downloads. Existing imports remain available on later launches.
- Android share-intent receiving requires native manifest/activity integration and therefore a new APK.

## More menu

Personalization:
- Background Music
- Audio Settings

Game Data:
- Save Slots
- Import / Export
- Save Backups

System:
- Update Settings
- Diagnostics

## Implementation order

1. Bootstrap/native launcher entry point, persistent setup state and explicit download confirmation.
2. Profile identity and save-slot data model with migration from the existing single-save database.
3. Downloader event stream, debug log panel, retry/recovery and verification tests.
4. More menu and Save Slot Manager, including backup/import/export tests.
5. Background Music Studio, private file storage, Android share intents and picker integration.
6. End-to-end Android APK build and packaged-plugin verification, plus web tests and OTA regression tests.

## Acceptance criteria

- Fresh install opens the bundled bootstrap even offline.
- No game-resource download starts until **START DOWNLOAD** is pressed.
- Profile, banner, account ID and selected slot survive app restarts and interrupted downloads.
- Successful download verifies SHA-256 before activation and then launches the game.
- Failed download leaves the bootstrap usable and allows retry.
- Debug logs stream live; production UI remains uncluttered.
- Slot switching preserves every other slot and all global preferences.
- Import/reset operations create recoverable backups.
- Music import is blocked only during first-time setup and becomes available after initialization.
- Android share and file-picker imports work for supported formats, with graceful unsupported-file handling.
- CI builds a new APK and validates native plugin packaging without requiring an emulator.
