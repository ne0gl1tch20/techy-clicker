# Techy Clicker Rust

A mobile-minded incremental clicker built with a Rust + Macroquad client and Lua-driven game rules.

## Current gameplay

- Tech Points earned by tapping
- Click upgrades with scaling prices
- Three generators: Auto Tapper, Mini Server and Cloud Cluster
- Fractional passive income
- Prestige reset with a permanent multiplier
- Automatic local save every 10 seconds and after purchases
- Up to 8 hours of offline progress

## Customization

The downloadable resource pack contains:

- resources/ui/theme.json for palette, font and optional texture paths
- resources/fonts/ for licensed TrueType fonts
- resources/assets/ for PNG/JPG artwork
- resources/game.lua for game rules

Add a licensed TrueType font as resources/fonts/custom.ttf, or change the font path in ui/theme.json. The game falls back to Macroquad's built-in font if the custom font is missing.

Optional theme keys are background_texture, panel_texture and button_texture. Point them to PNG/JPG files in resources/assets, for example assets/panel.png. These let a resource pack reskin the background, panels and buttons without changing Rust code.

Only redistribute fonts and artwork whose licenses permit bundling.

## Architecture

- Rust + Macroquad: rendering, local save storage, resource updates and Lua host.
- Lua: clicker rules, generator definitions, upgrades and prestige.
- GitHub Releases: versioned downloadable resource bundles for desktop and Android.
- GitHub Actions: validation, Android APK build and resource publishing.

## Development

```sh
cargo fmt --all -- --check
cargo test --all-targets
cargo clippy --all-targets -- -D warnings
cargo run
```

Create a resource release by pushing a tag such as resources-v0.2.0, or run Publish game resources manually.

## Android

The Android workflow builds an arm64 APK and uploads it as a workflow artifact. Save data uses local storage. Android starts with a tiny bundled fallback pack, then checks GitHub Releases in the background. Verified updates are extracted into the app-private data directory, so new Lua rules, fonts, themes and textures can be installed without replacing the APK. If GitHub is unavailable, the game keeps using its bundled or previously installed pack.
