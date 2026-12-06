# Techy Clicker Rust

A mobile-first incremental clicker built with a Rust + Macroquad client and Lua-driven game rules.

## Gameplay

- Tap to earn Tech Points, then automate production with six generator tiers
- Upgrade tap power and unlock permanent Core upgrades
- Prestige for Cores and permanent progression bonuses
- Claim a daily reward with a seven-step streak
- Unlock milestones for lifetime points, taps, generators and prestige
- Track lifetime production, taps, generators and progression in Statistics
- Automatic local saves every 10 seconds and after important actions
- Up to 8 hours of offline progress

## Mobile interface

- Five focused destinations: Home, Shop, Stats, Achievements and Settings
- Large touch targets, responsive scaling and swipe/wheel scrolling
- Animated screen transitions, tap feedback, floating point gains and ambient particles
- Optional reduced motion, particle and sound settings
- Generated tap/purchase sound effect, no bundled music or external audio asset required
- Portrait-first layout designed for narrow and short phone screens

## Customization and downloadable resources

The resource pack contains:

- `resources/ui/theme.json` for palette, font and optional texture paths
- `resources/fonts/` for licensed TrueType fonts
- `resources/assets/` for PNG/JPG artwork
- `resources/game.lua` for game rules, generator definitions, economy and progression

Add a licensed TrueType font as `resources/fonts/custom.ttf`, or change the font path in `ui/theme.json`. The game falls back to Macroquad's built-in font if the custom font is missing.

Optional theme keys are `background_texture`, `panel_texture` and `button_texture`. Point them to PNG/JPG files in `resources/assets`. Only redistribute fonts and artwork whose licenses permit bundling.

## Architecture

- Rust + Macroquad: rendering, mobile interaction, local save storage, resource updates and Lua host.
- Lua: clicker rules, generator economy, daily rewards, permanent upgrades and prestige.
- GitHub Releases: versioned downloadable resource bundles for desktop and Android.
- GitHub Actions: validation, Android debug APK build and resource publishing.

## Development

```sh
cargo fmt --all -- --check
cargo test --all-targets
cargo clippy --all-targets -- -D warnings
cargo run
```

Create a resource release by pushing a tag such as `resources-v0.2.0`, or run Publish game resources manually.

## Android

The Android workflow builds an arm64 debug APK and updates the rolling `debug-latest` release. Save data uses app-local storage. Android starts with a bundled fallback resource pack, then checks GitHub Releases. Verified updates are extracted into the app-private data directory, so new Lua rules, fonts, themes and textures can be installed without replacing the APK. If GitHub is unavailable, the game keeps using its bundled or previously installed pack.
