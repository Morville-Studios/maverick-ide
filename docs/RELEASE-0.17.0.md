# Maverick IDE 0.17.0 source release

Frozen 28 December 2026. The root package and lockfile declare 0.17.0. The IDE remains private in npm. The standalone source ZIP contains the IDE, generator, pilots, synthetic fixtures, skills, tests, documentation, MIT license and lockfile. It excludes installed dependencies, Git metadata, local QA output, private review games and sibling project assets.

## Install and verify

1. Compare the SHA-256 of `maverick-ide-0.17.0-source.zip` with the accompanying `.sha256` file. Extract into a new empty directory.
2. With Node 22.12.0 and npm, run `npm ci --ignore-scripts`, then `npm test`. Run `npm start` to open the project hub. Use a separate empty directory for new games. Only open trusted projects.
3. For the full release check, run all 15 test commands in [CI](../.github/workflows/ci.yml). Browser probes require Edge or a configured Chromium executable. Delivery checks require Go. The optional [Codex and Claude Code checks](MCP-SDK-DECISION.md) require installed clients. See the [verification record](LOCAL-VERIFICATION-017.md) for scope and limitations.

## Included changes

The [workspace guide](WORKSPACE-017.md) covers project selection, recovery and Save As, creation plans, asset provenance, checked changes, scenario debugging, feedback and local delivery. Room Studio adds character and scenery inspection. Local MCP and the three skills remain opt-in and experimental. Generated games install their own runtime and require no IDE service.

Keep the IDE-only MCP server and development client at 2.6.0. The [SDK assessment](MCP-SDK-DECISION.md) documents client coverage and the smaller dependency tree compared with the v1 prototype. Keep Maverick 1.1.0, unchanged from the 0.16.0 source release. Existing games retain their own pins. All 13 starter configurations have independent build and playback coverage. The [bundle comparison](WORKSPACE-017.md) records the Room portrait support size increase. No measured runtime improvement is claimed.

## Release boundary

The owner deferred creative approval, character distribution rights and physical headset testing to the [next roadmap](ROADMAP.md#next-roadmap). This source release grants no permission to distribute private sample media and makes no claim of headset validation or store acceptance. Keep project approvals and player saves separate from the IDE release.

## Restore

Stop the IDE and MCP processes and preserve project backups, recents and player saves. Verify the previous [0.16.0 source](RELEASE-0.16.0.md) checksum, extract it separately and install its own lockfile. Restore a compatible project backup into a fresh location if needed. Keep 0.17.0 history and media records intact. Switching IDE versions does not migrate game data.
