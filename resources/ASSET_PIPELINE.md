# Techy Clicker asset pipeline

This repository has three asset inputs:

1. **Existing project assets** in `web/public/resources/` and `resources/`.
2. **Handpicked assets** in `resources/handpicked/` (audio, images, sprites and fonts).
3. **Workflow-produced assets** committed into either source directory after review.

## Packaging

Run **Build resource pack** from GitHub Actions (Actions → Build resource pack → Run workflow), or push a tag named `resource-pack-vX.Y.Z`.

The workflow inventories supported media, includes source attribution files, generates `manifest.json` with SHA-256 checksums and file sizes, creates a ZIP, and uploads it as an Actions artifact. A version tag also publishes the ZIP and manifest to a GitHub Release.

## Safe asset selection

Use handpicked assets as additions, not replacements. Preserve originals and licenses. Review generated or externally sourced media before committing it. Avoid hotlinking arbitrary URLs at runtime: resource packs are versioned downloads and can be verified before installation.

## Supported file types

- Audio: OGG, MP3, WAV, M4A
- Images: PNG, WebP, JPG, JPEG, SVG
- Sprites: PNG/WebP sheets plus JSON atlas metadata
- Fonts: TTF, OTF, WOFF2

The pack is a content distribution artifact. It does not by itself wire every new asset into gameplay; the game must reference a path from the pack manifest or its bundled starter resources.
