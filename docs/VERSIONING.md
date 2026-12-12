# Versioning and build identity

Techy Clicker uses three independent identifiers. Keep them separate in code, metadata, About, release notes and APK filenames.

## 1. App version

- Source of truth: web/package.json → version.
- Format: Semantic Versioning, MAJOR.MINOR.PATCH (for example 0.3.0).
- PATCH: backward-compatible bug fixes and small corrections.
- MINOR: backward-compatible player-facing features.
- MAJOR: incompatible changes or a major product transition.
- Do not append a CI build number to this value. The version remains unchanged across routine CI builds.

## 2. Build number

- Source: GitHub Actions run_number for the workflow that produced the artifact.
- It identifies one CI execution, not a product release.
- Store it as a numeric buildNumber in build metadata.
- Do not reset, derive it from the app version, or append it to the SemVer string.
- Local builds use local when no CI build number exists.

## 3. Commit SHA

- Source: full github.sha from the checked-out source.
- Store the full 40-character SHA in build metadata.
- Display a shortened SHA in the UI if space is limited, but link it to the full GitHub commit.
- Never use the build number as a substitute for the commit SHA.

## Build ID

Use a readable composite identifier: channel-buildNumber-shortSha. Examples: web-123-a1b2c3d, android-124-a1b2c3d. This is a label only; the three source fields remain separately available.

## Resource bundle version

The downloadable game-resource version is a separate SemVer sequence (currently 1.0.BUILD_NUMBER). It advances with each published resource build and is compared only with the installed resource version, never with the app version. A web resource update can change the game without rebuilding the native shell. Native Android code, permissions or plugin changes still require a new APK.

## Required metadata

Every CI-produced build metadata file should contain:

- appVersion: SemVer from web/package.json.
- resourceVersion: separate resource-only SemVer, currently 1.0.BUILD_NUMBER.
- buildNumber: numeric GitHub Actions run number.
- buildId: channel + build number + short commit SHA.
- channel: web, debug or stable.
- commit: full 40-character commit SHA.
- builtAt: UTC ISO-8601 build timestamp.

About must label App version, Build number and Source commit separately. Never display a build number as though it were part of the app version.
