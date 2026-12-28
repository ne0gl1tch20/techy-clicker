# Windows desktop bootloader

The Windows Debug installer contains a small Tauri/Rust bootloader only. Its executable and installer are stamped and named Debug, and the bootstrap log panel is enabled automatically. It does not bundle the React, PixiJS or ThreeJS game.

## Startup and resources
1. The bootloader checks the resource manifest on GitHub Releases, with GitHub Pages as fallback.
2. On first launch it asks before downloading the game resource ZIP.
3. Rust downloads the archive, verifies SHA-256, safely extracts it into the per-user application data directory, then atomically switches the active resource version.
4. The game is served from the local versioned resource directory on a fixed loopback origin. A single-instance guard prevents competing hosts, and the stable origin keeps IndexedDB saves and browser storage persistent between launches. The executable stays unchanged for ordinary game updates.
5. If offline after a successful install, the bootloader launches the last verified cached game.

Only trusted, fixed GitHub archive URLs are accepted. ZIP path traversal, oversized archives, invalid versions and checksum mismatches are rejected. Existing active resources are not overwritten during staging.

## Build
Requirements: Windows 10/11 x64, Node.js 22, Rust stable/MSVC, WebView2 Runtime and Inno Setup 6.

~~~powershell
npm ci
npm run dev:windows
npm run verify:windows
npm run package:windows
~~~

The installer output is dist-windows/Techy Clicker Debug Setup.exe. GitHub Actions caches npm and Rust build outputs, builds the bootstrap-only shell, creates the Inno Setup installer, uploads an artifact, and publishes the Debug installer on the debug-latest GitHub Release.

## Cross-device save sharing
The Debug build uses the fixed localhost game origin, which is a secure context and supports WebRTC. Save Slots exposes a SEND/RECEIVE sharing dialog. Wi-Fi transfers use a direct encrypted WebRTC data channel; devices exchange offer/answer codes manually and must be able to reach one another over the same local network. Multiple selected slots are sent as validated save envelopes and imported as new slots, never overwriting existing saves. The receiver reviews the incoming slot names and explicitly approves import. Connection and transfer failures have timeouts, disconnect handling and cancellation by closing the dialog.

Bluetooth transfer and automatic nearby discovery are not implemented yet. The Bluetooth choice reports the limitation rather than pretending a connection exists. A usable peer-to-peer Bluetooth feature needs a GATT peripheral/server role on both Android and Windows plus a matching client protocol; the available BLE client APIs alone do not provide that server role. Do not use Bluetooth mode for real transfers until the native server and client paths are implemented and tested on both devices.

## Bootstrap status parity

Android and Windows now use the same bootstrap phase identifiers (`connecting`, `downloading`, `verifying`, `preparing`, `activating`) and the same localized status copy. Windows Rust progress events report those phase identifiers instead of platform-specific raw status sentences, so both launchers display the same progress language.

## Boundaries
- Installer contains the bootloader, not the game.
- Resources are stored separately in the user's application data directory.
- Game updates do not require rebuilding the installer.
- Native updater, permissions or a Windows Bluetooth adapter change requires a new installer.
