# Maverick 1.1.0 in the IDE

The IDE application retains its own version. Its dependency, the project wizard and the Management, Circus and Kung Fu pilots now target the exact npm package `@morvillestudios/maverick@1.1.0`. The earlier [1.0 report](MAVERICK-1.md) is a historical baseline. See [HANDOFF-110](https://github.com/Morville-Studios/maverick/blob/master/docs/HANDOFF-110.md) and [ADOPTION-110](https://github.com/Morville-Studios/maverick/blob/master/docs/ADOPTION-110.md).

## New projects

Select **Player services** in New Project. Choices generate ordinary game files. With the headless scaffold, use explicit values such as

```sh
node tools/qa/scaffold.mjs ./island --profile balanced --resolution medium --save-policy manual --device-score true --delivery true --static-detail true
node tools/qa/scaffold.mjs ./town --template room --backend auto --max-high 2 --max-shadows 4
```

Install, test, build and preview in the generated folder. No IDE server or sibling checkout is required. Use a permanent, origin-unique project ID. Adjust game files after generation. Existing projects receive no automatic changes.

- **Graphics.** Performance, Balanced and Quality select a budget. The shell's independent resolution selector offers Low, Medium and High. Initial resolution respects stored preferences. The shell currently has no direct initial resolution argument, so the adapter uses its existing selector on first use.
- **Device Score.** Enable the PC test in Graphics. Supply optional version 1 requirements JSON from measured profiles using the wizard or `--requirements`. Check it in Engine guide. Hardware scores are advisory. Record demanding gameplay separately and measure VR on a headset. Automatic game benchmarking and generated requirements are future engine work. See [Device Score](https://github.com/Morville-Studios/maverick/blob/master/docs/DEVICE-SCORE.md).
- **Progress.** Manual mode gives three slots with confirmation. Checkpoint mode records scene entry. Hardcore offers no save or load actions. The sample stores only the scene ID. Extend capture, validation, restore and migrations together for inventory, score or world state. Keep project revisions, undo and checked writes separate. Room has no generic progress snapshot. See [Saves and menus](https://github.com/Morville-Studios/maverick/blob/master/docs/SAVES-AND-MENUS.md).
- **Delivery.** The production build writes an entry hash and startup resource hashes in `version.json`. Publish immutable assets first, HTML next and the version pointer last. Serve HTML and the pointer with revalidation. Keep older hashed files available. Repair uses GameAssetDelivery with explicit consent and a checkpoint in checkpoint mode. Other modes require the player to accept losing unsaved progress. The development server has no deployed manifest and intentionally omits repair. This is startup validation, not an offline pack or a guarantee that every later scene is cached. See [browser delivery](https://github.com/Morville-Studios/maverick/blob/master/docs/BROWSER-ASSET-DELIVERY.md).
- **Characters.** In Room Studio, select a model and preview a skin, eye, lip or other material by its GLB name. The temporary WebGL2 preview can produce a JSON table for the wizard or the generated Room entry. It does not modify the Room schema. Use `resolvePortrait3D` in game code for preloaded texture bindings. Hair without coverage and flow maps retains the source. Enhanced portraits require WebGL2. Prefer authored LODs. Device budget import checks the expected project, revision and member, then selects a fixed GLB. Runtime switching remains game-owned. See [rendering](https://github.com/Morville-Studios/maverick/blob/master/docs/CHARACTER-RENDERING.md), [quality](https://github.com/Morville-Studios/maverick/blob/master/docs/CHARACTER-QUALITY.md) and [preparation](https://github.com/Morville-Studios/maverick/blob/master/docs/CHARACTER-PREPARATION.md).
- **Scenery.** The optional `Scenery.ts` and `Detail.worker.ts` helpers are opt-in at the call site. Batch only immutable eligible cells, keep original geometry on failure and dispose derived geometry and batches on exit. Use authored detail before worker simplification. See [Static detail](https://github.com/Morville-Studios/maverick/blob/master/docs/STATIC-DETAIL.md).

## Audit and boundaries

The generated Room entry replaces the synchronous WebGL-only first-frame helper with CharacterPreparation3D on ordinary views. Camera-bank shading and particle paths retain Room display handling. CharacterQuality3D supplies material and shadow decisions with a one-metre projected radius estimate. The game retains fixed simulation time. Existing direct GLB checks, actor identities and project authoring remain intact. Production grouping separates the new WebGPU presentation module and keeps the backend lazy. The 1.1 bundle is larger than 1.0. The QA script retains the old measurement and records explicit release allowances. Vite's own warning remains enabled.

The IDE keeps its tool-specific persistence and diagnostics. Project validation, file revisions and editor recovery solve different problems from player saves and browser content repair. No alternative renderer, geometry simplifier, save engine, cache manager, contact solver or benchmark was introduced.

## Verification on disposable projects

**Verdict — keep 1.1.0.** The new player services worked in development and production, and the tested 1.0 project retained its pin. All 13 standalone configurations passed. The main measured cost was larger bundles. Runtime speed relative to 1.0 remains unmeasured.

The upgrade checks covered 83 unit tests, all three pilots, Studio smoke tests, the IDE journey, wizard, frame, map, menu and Room workflows. A 1.0.0 fixture opened twice with unchanged project files and dependency pin. The standalone suite installed and built 13 startup combinations and exercised production playback. Room submitted WebGPU frames and continued drawing through WebGL2 selection and recovery.

Run `npm run verify:player` for development and production checks of manual saves, checkpoint entry on a scene without preload assets, hardcore restrictions, independent resolution and production repair. Checkpoint mode leaves an existing save available on startup. Production repair asks for consent and can replace that save with the current scene. The Room PC test completed in headless WebGL2 with CPU unverified. This checks the workflow only. Headset results, hardware requirements, textured hair, real multi-tier character packs and large scenery performance still need representative assets and devices.

| Production starter | Largest JS (bytes) | Total JS (bytes) | Sum of gzip sizes (bytes) |
| --- | ---: | ---: | ---: |
| Blank | 351,665 | 1,071,409 | 297,203 |
| Visual Game | 354,366 | 1,092,485 | 301,652 |
| Room | 385,648 | 2,010,634 | 597,916 |

Compared with the last optimized 1.0 builds, Room grew by 117,991 JS bytes and 33,966 gzip bytes. Blank grew by 26,373 JS bytes and 8,605 gzip bytes. The suite charges the external loading image against both totals. Relative to its earlier 1.0 budgets, it allows 30,000 additional raw bytes and 10,000 gzip bytes for 2D, or 120,000 raw and 35,000 gzip for Room. The internal largest-file limits changed from 345,000 to 360,000 bytes for 2D and 390,000 for Room. The Vite build emitted no chunk-size warnings.

## Requests for Maverick 1.2

1. Publish the planned automatic game workload sampling and requirements-generation contract. Include profile identity, evidence duration, confidence and explicit unverified resources.
2. Expose an initial shell resolution and preference query through public options. Test a new profile at Medium followed by a player-selected Low across reload.
3. Provide versioned Room simulation capture and restore with validation. A minimal case uses one player, one patrol and a moving platform. Restoring after ten ticks should preserve the next step without serializing GPU resources.
4. Provide a supported Room configuration extension for portrait bindings, stable actor bounds and tier transitions. Use two actors sharing a mesh and different looks. Verify cut, lease release and recovery without changing gameplay identity.

## Migration and rollback

Back up the complete game and IDE working tree separately before migrating. Include project tools, hidden Room assets, manifests, dependency locks and a separate export of player saves. In a trusted copy, install 1.1.0 with `npm install --save-dev --save-exact @morvillestudios/maverick@1.1.0` for wizard projects or `--save-prod` for production dependencies. Compare with a fresh scaffold. Adopt code and build changes explicitly. Run the project's checks, test, build and preview before deployment.

To roll back, restore the matched 1.0 application files, generated entries, package manifest and lockfile from backup, then run `npm ci` in that copy. Restore the previous deployed HTML, pointer and corresponding hashed assets together. A dependency downgrade alone leaves 1.1 imports in place. Restore compatible progress through game-owned migrations or backups. Never clear unrelated origin storage. For the IDE restore its matched source, package files, templates and pilots together and repeat the verification suite.
