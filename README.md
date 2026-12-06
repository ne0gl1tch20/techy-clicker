# Techy Clicker Rust

A mobile-minded incremental clicker built with a Rust + Macroquad client and Lua-driven game rules.

## Current gameplay

- Tech Points earned by tapping
- Click upgrades with scaling prices
- Three generators: Auto Tapper, Mini Server and Cloud Cluster
- Passive income
- Prestige reset with a permanent multiplier
- Automatic save every 10 seconds and after purchases
- Up to 8 hours of offline progress

## Customization

The resource bundle contains:

- resources/ui/theme.json for colors and custom font path
- resources/fonts/ for licensed TTF/OTF fonts
- resources/assets/ for PNG/JPG artwork and UI textures
- resources/game.lua for game rules

Add a font named custom.ttf to resources/fonts, or change the font path in ui/theme.json. If no custom font exists, the built-in font is used. Only redistribute fonts whose licenses allow bundling.

The theme currently controls the palette and font. Artwork folders are packaged and ready for the next UI asset pass.

## Architecture

- Rust + Macroquad: rendering, save system, updater and Lua host.
- Lua: clicker rules, generator definitions, upgrades and prestige.
- GitHub Releases: versioned downloadable resource bundles.
- GitHub Actions: validation, Android APK build and resource publishing.

## Development

Run:

```sh
cargo fmt --all -- --check
cargo test --all-targets
cargo clippy --all-targets -- -D warnings
cargo run
```

Create a resource release by pushing a tag such as resources-v0.2.0, or run Publish game resources manually.

## Android

The Android workflow builds an arm64 APK and uploads it as a workflow artifact. The APK can be downloaded from the successful Android APK workflow run.

The first-launch resource downloader still uses the desktop filesystem installer. Android runtime resource installation and persistence need a platform-specific storage pass before claiming the downloaded-resource updater works on-device.
