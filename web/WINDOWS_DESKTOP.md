# Windows desktop build

Techy Clicker keeps its existing Vite game and hosts the production web build in a Tauri v2 Windows application. Rust is the native desktop host and integration layer; it does not replace the React, PixiJS or ThreeJS game.

## Requirements

- Windows 10/11 x64
- Node.js 20 or newer and npm
- Rust stable toolchain with the MSVC Windows target
- Microsoft C++ Build Tools (MSVC)
- Microsoft Edge WebView2 Runtime
- Inno Setup 6 for the final installer

## Development

From this directory:

~~~powershell
npm ci
npm run dev:windows
~~~

Tauri starts the existing Vite development server and opens the desktop window. The regular browser workflow remains available with `npm run dev`.

## Build

~~~powershell
npm run build:windows
~~~

This builds the Vite production assets and the Tauri Rust desktop executable without creating Tauri's default installer.

## Create the Inno Setup installer

Install Inno Setup 6, then run:

~~~powershell
npm run installer:windows
~~~

Or run both stages:

~~~powershell
npm run package:windows
~~~

The expected installer is `dist-windows/Techy Clicker Setup.exe`.

If Inno Setup is installed in a custom location, set `ISCC` to the full path of `ISCC.exe`.

## Verification

~~~powershell
npm run verify:windows
~~~

This checks the project configuration and packaging contract. It does not replace a real Windows build, installer launch test, or native feature test.

## Platform boundaries

- Android remains the existing Capacitor application.
- Chrome development remains the existing Vite browser application.
- Windows uses Tauri v2, Rust and WebView2.
- Game logic and web UI remain shared.
- Native Windows capabilities must be implemented behind platform-specific adapters before being advertised as available.
