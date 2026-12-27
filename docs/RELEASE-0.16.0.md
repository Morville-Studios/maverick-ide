# Maverick IDE 0.16.0 source release

This snapshot pairs IDE 0.16.0 with the published Maverick 1.1.0 engine. The IDE stays private in npm. Keep the source ZIP and its SHA-256 checksum together. The ZIP includes the IDE, local generator, pilots, documentation, license, tests and root lockfile. It excludes installed packages, Git history, local QA artifacts and generated builds.

## Run from the snapshot

Extract to an empty directory. With Node 22.12.0 and npm, run `npm ci`, `npm test` and `npm start` from that directory. Create a project in a separate empty folder. Open only trusted projects. Keep the IDE lockfile intact. Each generated game installs its own dependencies.

## Scope

This release includes the managed Studios, Room authoring, checked editing, browser preview and debugging, web export and the [1.1 player and rendering integration](MAVERICK-1.1.md). Keep the engine upgrade given the standalone and compatibility results. Bundles grew and comparative runtime speed remains unmeasured. The integration record lists the test results, opt-in settings, limitations and migration guidance.

The [roadmap](ROADMAP.md#finite-completion-ledger) separates the current pilots from expanded workspace acceptance, desktop and Steam delivery. Full creator acceptance remains open. Keep new milestone changes outside this snapshot.

## Restore

Verify the archive checksum and extract a fresh copy. Run `npm ci` there. Keep game backups and player progress separate. Restoring IDE source does not migrate a game or restore its saves.
