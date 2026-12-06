# Hosting game assets on GitHub

Use the repository for source and review, and GitHub Releases for downloadable game packs.

## Add or replace assets

Commit files into this folder structure:

- fonts/custom.ttf
- assets/background.png
- assets/panel.png
- assets/button.png
- ui/theme.json
- game.lua

Update ui/theme.json to point to the exact paths. Keep the small starter pack in the APK so the game can open offline.

## Publish a resource pack

1. Commit your changed resources to main.
2. Create and push a tag named resources-v0.2.0 (increase the version for each pack).
3. The Publish game resources workflow creates resources.zip and manifest.json and attaches them to a GitHub Release.
4. The game checks the latest release, verifies the archive SHA-256, then installs it.

The release archive is the download source. Do not make the mobile game download individual files from GitHub's source-code pages.

## Asset advice

- Use PNG for UI artwork that needs transparency.
- Use JPEG for photographic backgrounds.
- Use TrueType (.ttf) fonts supported by the current loader.
- Compress large images before committing them.
- Keep font and artwork license files with the assets. Only distribute files whose licenses allow redistribution.

Never put passwords, API tokens or private signing keys in resources or public releases.
