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
The Debug build uses the fixed localhost game origin, which is a secure context and supports WebRTC. Save Slots now exposes a SEND/RECEIVE sharing dialog. Wi-Fi transfers use a direct encrypted WebRTC data channel; devices exchange offer/answer codes manually and must be able to reach one another over the same local network. Multiple selected slots are sent as validated save envelopes and imported as new slots, never overwriting existing saves. The receiver reviews the incoming slot names and explicitly approves import.

Bluetooth transfer is not implemented yet. The dialog exposes the Bluetooth choice but reports the platform limitation instead of pretending discovery or transfer works. Windows WebView2 does not guarantee Web Bluetooth, so a native Windows Bluetooth adapter is required. Android also needs a native BLE transport bridge for consistent support.

## Boundaries
- Installer contains the bootloader, not the game.
- Resources are stored separately in the user's application data directory.
- Game updates do not require rebuilding the installer.
- Native updater, permissions or a Windows Bluetooth adapter change requires a new installer.
