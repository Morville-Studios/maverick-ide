# Maverick IDE 0.19.0 source release

31 December 2026 · Source snapshot based on `2d3ae82` plus reviewed working changes. The archive digest identifies the release. The IDE stays private in npm. The archive includes the generator, Studios, debugger, optional MCP tooling, public test fixtures, documentation, lockfiles and license. Install dependencies locally. No bundled desktop runtime, private consumer deliveries or signed applications are supplied.

## Changes

- [Maverick 1.3.1](WORKSPACE-019.md#bundle-verification) for new projects, shared XR management, pose inspection, and starter size checks against 1.3.0. Keep 1.3.1 based on independent builds, playback and smaller measured JS totals. Existing game pins stay intact.
- [Room and controller tools](AI-MCP-SKILLS.md#room-and-controller-checks) preserve retained models and identities, report clearance and exercise synthetic pad input. [Consumer evidence](OPEN-ISSUES.md) records the scope.
- [Desktop delivery](../tools/desktop-electron/README.md) adds opt-in targets with host requirements. See [0.20.0 qualification](ROADMAP.md#0200-qualification) for platform, security, device and partner gates. Native distribution remains unqualified.

## Install and verify

1. Compare the SHA-256 of `maverick-ide-0.19.0-source.zip` with the adjacent checksum and verification.json. Extract into an empty directory.
2. Use Node 22.12.0 and npm. Run `npm ci --ignore-scripts` for the standalone source archive, then `npm start`. Open only trusted projects. In a development Git clone use `npm ci` to install the Husky gate.
3. Run `npm run verify:release` locally with Go and a supported browser. This runs the portable suite and local graphics qualification. Private consumer probes require separately supplied fixtures. Hosted CI runs the portable gate after push.

## Restore

Stop the IDE and MCP sessions. Keep project backups, review history, settings, desktop packages and player saves. Extract and install the [0.18.0 release](RELEASE-0.18.0.md) separately. Reopen a compatible project backup with its original lockfile and generated tools. IDE rollback cannot reverse an explicit game migration.
