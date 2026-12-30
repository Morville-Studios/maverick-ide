# Save migration and recovery in 0.18.0

## Local check on 29 December 2026

This check used one disposable Starter game identity, `game`, with the same origin-equivalent in-memory storage across launches. The release numbers identify the IDE generators. The game save schema and engine versions are independent.

| Generator | Installed Maverick | Save schema | Result |
| --- | --- | --- | --- |
| 0.16.0 | 1.1.0 | 1 | Captured the starter scene with the generated checkpoint callback. |
| 0.17.0 | 1.1.0 | 3 | Loaded the scene with score zero and no items. Recorded 10 points and one token. |
| 0.18.0 workspace | 1.2.1 | 3 | Recovered that score and token. Recorded 20 points and both tokens. |
| 0.17.0 rollback | 1.1.0 | 3 | Read back 20 points and both tokens. |
| 0.16.0 rollback | 1.1.0 | 1 | Declined the newer checkpoint at startup and on another save attempt. Preserved its exact bytes. |

Each launch rendered the starter with its own generator, transpiled its generated `PlayerOptions.ts` in memory and used the corresponding installed engine. The scenario supplied a minimal scene registry and current scene. The generated callback and published `SaveManager.slots` performed persistence and migration. The check verified that opening an existing checkpoint left its original bytes intact before a subsequent game action saved. No browser profile, live player save or editor project history was used.

The historical ZIP checksums matched their release files. The wizard, wizard manifest, player options template and lockfile in each extracted copy also matched the archive. The archive SHA-256 values were `0564d055f5a8847ac9af299716b3d9a843656322cc610df5b75f575b3f903f45` for 0.16.0 and `c4f5fb9c21803d668943a9c8c86aff0cff7c301d876fcf608488f2f3d3228734` for 0.17.0. The test suite carries only synthetic save records and does not depend on those archives.

## Repeatable checks

- `node tools/editor/test/save-releases.test.mjs` passed all five cases. A simulated storage write failure preserved the exact prior checkpoint, neighboring game and manual slot. Retrying saved the new values, which survived another startup. Corrupt, future-schema and removed-scene checkpoints survived repeated automatic save attempts without being overwritten.
- `npm test` also runs the schema 2 migration fixture. The two historical generators used schemas 1 and 3, so schema 2 coverage comes from a synthetic score-only record.
- `npm run verify:player` checks the generated manual menu in development and production. The archived games supplied the progress data. Their own 1.1.0 slot services serialized it to slot 2. The browser check loads those records, saves the result into slot 3 and compares the migrated data while preserving slots 1 and 2. Expect the cross-release pass line twice. The same workflow covers concurrent save conflicts, failed updates and startup rollback separately.

## Recovery boundary

The revised 0.18.0 extraction passed both cross-release browser checks on 29 December 2026. The manual, checkpoint and hardcore tests also passed. The Windows runner owns its temporary folder in a parent process so native modules loaded from the game's Vite installation are unloaded before deletion.

For a rollback to a schema 1 game, restore the matching backed-up save and game together. Keep a copy of the newer save. Never force an older game to write over unreadable progress. Use the same origin, browser profile and project identity when testing browser storage. Custom games must separately exercise their own scene IDs, migrations and item constraints. These checks cover the generated starter's progress model, with no claim of migration support for arbitrary game state or painted landscapes.
