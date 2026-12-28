# Windows desktop bootloader

The Windows installer contains a small Tauri/Rust bootloader only. It does not bundle the React, PixiJS or ThreeJS game.

## Startup and resources
1. The bootloader checks the resource manifest on GitHub Releases, with GitHub Pages as fallback.
2. On first launch it asks before downloading the game resource ZIP.
3. Rust downloads the archive, verifies SHA-256, safely extracts it into the per-user application data directory, then atomically switches the active resource version.
4. The game is served from the local versioned resource directory on loopback. The executable stays unchanged for ordinary game updates.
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

The installer output is dist-windows/Techy Clicker Setup.exe. GitHub Actions caches npm and Rust build outputs, builds the bootstrap-only shell, creates the Inno Setup installer, uploads an artifact, and publishes the installer on the debug-latest GitHub Release.

## Cross-device save sharing
The downloaded game retains the existing save-slot transfer system. Wi-Fi transfer uses encrypted WebRTC data channels and locally exchanged signaling codes. Receiving saves are imported as new slots, preserving existing saves. The Tauri localhost game origin is a secure context, so WebRTC works inside the Windows app.

Bluetooth is still adapter-dependent. Compatible Chrome browsers and Android can expose the existing Web Bluetooth capability. Windows WebView2 does not guarantee Web Bluetooth, so a native Windows Bluetooth adapter is still required before Bluetooth can be advertised as supported there. Wi-Fi sharing remains available on Windows.

## Boundaries
- Installer contains the bootloader, not the game.
- Resources are stored separately in the user's application data directory.
- Game updates do not require rebuilding the installer.
- Native updater, permissions or a Windows Bluetooth adapter change requires a new installer.
