# Maverick IDE 0.18.0 source release

Locked 30 December 2026. This revised archive supersedes the 29 December source snapshot for publication. Verify the adjacent checksum and verification record before distribution. The root package and lockfile declare 0.18.0. The IDE remains private in npm. This source distribution includes the generator, Studios, IDE-only MCP tools, skills, fixtures, tests, documentation, MIT license and lockfile. Local review games, installed dependencies, private assets and QA output stay outside the archive.

## Install and verify

1. Verify the SHA-256 of `maverick-ide-0.18.0-source.zip` against its accompanying `.sha256` file. Extract into a new empty folder.
2. Using Node 22.12.0 and npm, run `npm ci --ignore-scripts`, then `npm test`. Start the project hub with `npm start`. Open only trusted projects. Create new games in separate empty folders.
3. Run the 15 [CI workflows](../.github/workflows/ci.yml) for full local verification. Browser checks need Edge or a configured Chromium executable. Delivery checks require Go. The [workspace ledger](WORKSPACE-018.md) and [engineering audit](audits/SDLC.md) describe coverage and known limits. See the accompanying verification record for archive-specific results.

## Included changes

The [workspace guide](WORKSPACE-018.md) records desktop acceptance and the two character decisions for the reviewed Signal Run pilot, project folder selection, delivery evidence and wizard parity. MCP creation checks the exact generated files against the approved preview. The optional server and verification client remain IDE-only at 2.6.0.

Keep [Maverick 1.2.1](MAVERICK-1.2.md) for new projects. It supplies [replay and diagnostics](SCENARIO-REPLAY-121.md), [game analysis](GAME-ANALYSIS.md), [Room snapshots and character preparation](ROOM-1.2.md), concurrent saves and startup recovery. The upgrade report compares standalone starter sizes with 1.1.0. Functional verification does not establish a sustained performance gain. Existing projects retain their pins unless explicitly migrated.

## Release boundary

The owner moved [four pending checks](ROADMAP.md#0190-carryover) to 0.19.0. Hosted CI needs an owner push or PR. Hardware ratings remain provisional. The shared XR upgrade requires a published package and physical PICO 4 acceptance requires a worn headset. VR uses the [1.2.1 compatibility adapter](ROOM-XR.md). Simulated recovery does not establish physical comfort, compatibility or performance. Private media and store submissions remain outside this source release.

The [stabilization work](STABILIZATION-018.md) includes cross-release save tests, isolated test resources and the approved microphone check. The audit consolidated Studio file access and save encoding, and corrected optional client and browser cleanup. Existing game pins are unchanged. The original ZIP remains separately identifiable by SHA-256 6644571fe3c11262255dda40e7d75724f010334bf793d43e2ee91f3197ce7e1d.

## Restore

Stop the IDE and MCP processes. Preserve projects, backups, review history, recents and player saves. Verify and extract the [0.17.0 source](RELEASE-0.17.0.md) separately and install its lockfile. Use a compatible project backup in a fresh location when necessary. Reverting the IDE does not reverse a game migration.
