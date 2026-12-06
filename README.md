# Techy Clicker Rust

A mobile-minded incremental clicker game with a small Rust client and Lua-driven gameplay.

## Startup flow

1. **Tap to begin**
2. Check the latest GitHub Release for resource updates
3. Download and verify the resource archive when needed
4. Open the main incremental-game screen

## Architecture

- **Rust + Macroquad:** application shell, rendering, resource updates and Lua host.
- **Lua:** clicker rules, currency, upgrades and future progression systems.
- **GitHub Releases:** versioned downloadable game resources.
- **GitHub Actions:** build/test the client and package resource releases.

The first resource pack contains `game.lua`. The client verifies the archive SHA-256 before replacing installed resources. Existing resources are retained when an update cannot be downloaded.

## Development

Install stable Rust, then run:

```sh
cargo fmt --all -- --check
cargo test --all-targets
cargo clippy --all-targets -- -D warnings
cargo run
```

A resource release is published by pushing a tag such as `resources-v0.1.0`, or by manually running **Publish game resources** in GitHub Actions.

The first launch requires a published resource release. For local development, run the resource packaging workflow or create a local `resources/.version` file after preparing `resources/game.lua`.

## Current prototype

- Tech Points currency
- Tap-to-generate interaction
- First upgrade doubles points per tap
- Upgrade price scales by 2.5x
- Lua owns the gameplay rules
