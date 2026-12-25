# Maverick 1.0 in the IDE

The IDE, its wizard and the Management, Circus and Kung Fu pilots depend on the exact npm release `@morvillestudios/maverick@1.0.0`. SPEC-019 is the 1.0 release. The private IDE retains its own application version. The [engine changelog](https://github.com/Morville-Studios/maverick/blob/master/CHANGELOG.md) covers the intervening releases.

## Upgrade a trusted game

1. Back up the complete game, including the manifest, lockfile, project tools, media and hidden Room assets. Work in a separate copy. Record the current output of `npm ls @morvillestudios/maverick` and the project's own checks.
2. In that copy, run `npm install --save-dev --save-exact @morvillestudios/maverick@1.0.0` for wizard games. If the game lists the engine under dependencies, use `--save-prod` in place of `--save-dev`. A 0.x range cannot select this release. Inspect both package files for the exact version, registry tarball and integrity.
3. Run `npm run check:project`, `npm test` and `npm run build` using the game's scripts. Review type errors against the installed declarations. Keep existing synchronous viewport calls for WebGL2. Opt into a graphics session only if the host can replace the canvas and rebind controls. See the [graphics and recovery guide](https://github.com/Morville-Studios/maverick/blob/master/docs/MAVERICK-019.md).
4. Run `npm run preview` in the game, exercise input, saves, loading and scene transitions, then check Play and an exported ZIP. Verify Room assets if used. Replace the original only after comparing results. Roll back by restoring the entire backup and running `npm ci` with its matching lockfile.

Opening a game does not install dependencies, change schemas or regenerate files. A schema migration is a separate decision. Use the game's own `npm run upgrade:project -- preview` where supported. The IDE rejects unsupported schemas. Leave older games on their installed package until tested. The guide reports the installed version and the IDE target. Restart the server after changing dependencies.

## Start a game

Run `npm start` without a folder, or run the following in the IDE folder. PowerShell users can use `npm.cmd` to preserve flags after the separator.

```sh
npm run create-maverick -- ../my-game --template platformer --profile balanced --input-preset all
cd ../my-game
npm install
npm test
npm run build
npm run preview
```

The six templates include blank, starter, visual-game, platformer, top-down and isometric. Choose a title screen with `--startup-scene title`. Use `src/main.ts` for mounting and game-specific graphics preferences, `src/game/InputPreset.ts` for bindings and authored scripts under `src/content` for rules. Keep generated registrations out of manual edits. The optional IDE runs separately.

## Choose a tool

Open **Engine guide** in the Scene Editor or **Browse project APIs** in Code Studio. The IDE reads the installed package's public declaration entry points on demand. Search names, descriptions and import paths. The catalogue covers the root, dist alias, physics, render3d, production, cinematic, xr, tween, color, cast, runtime-physics, screen, pose and crowd. Type-only entries are labelled by their imports. The installed declarations are authoritative for signatures. The [AI guide](https://github.com/Morville-Studios/maverick/blob/master/docs/AI-GUIDE.md) and [training lessons](https://github.com/Morville-Studios/maverick/blob/master/docs/TRAINING.md) explain feature choices.

| Goal | IDE workflow | Game-owned TypeScript |
| --- | --- | --- |
| Graphics | Wizard profiles select Performance, Balanced or Quality. The shell exposes separate resolution settings. Room offers Low, Medium and High preview resolution. | Use one Three.js surface for 2D, isometric and 3D. Apply PreviewQuality3D budgets to optional work in custom rendering code. |
| Backends | Room → Preview & diagnostics → Compare backends pauses at a base frame. Auto tries WebGPU with WebGL2 fallback. Forced WebGPU can fail. Choose WebGL2 to retry. Recover rebuilds the comparison view with retained models. | createGraphicsSession3D owns negotiation, switching and recovery. The Studio camera bank and particles remain on WebGL2. Comparison excludes Studio effects and leaves game startup unchanged. |
| Materials and lighting | Room edits realistic, cel and anime looks, sunlight, shadows, ambient light, terrain, environmental emitters and particles. The guide checks material and post graphs with diagnoseShader3D. | Use prepareSceneLighting3D, StaticLightmap3D, reflection probes, indirect lighting, Weather3D and WaterSurface3D when the scene calls for them. Manage baking and streaming in the game. |
| Visibility and delivery | Inspect draw counts, programs, memory and the selected backend before changing detail. | Use VisibilityCells3D, OcclusionQueries3D, StaticChunks3D, SceneStream3D, WorldStream3D, compressed model variants and texture pages according to measured needs. |
| Maps | Map Studio stages checked static imports. For finite offset maps select a TMJ and **Edit Tiled copy**. Scrub animation time, paint existing IDs or erase, undo and download. | Load the exported JSON through TileMap.fromTiled and drive setAnimationTime in milliseconds. Use getTile for gameplay and getDisplayTile for display. The ID preview uses top-level full-size unflipped layers, up to 65,536 cells, with embedded animation definitions. It does not attach offset grids to managed scenes. |
| Navigation | Test walkability in Map Studio with two clicks. Room paints decks, bridges and ramps. Inspect bounds, static obstacles and patrol routes. Preview actor collisions on painted terrain. | Grid preview excludes elevation and actors. For floor links configure NavigationTiles3D with levelCeilings and ladder, jump or door links. Reserve and release traversal slots. Use CrowdPaths3D, steerCrowd3D and InteractionSlots3D for moving agents. Enable actorCollisions in the game's createRoomSimulation separately. |
| Combat and movement | Inspect collision boxes in Play, author solids and interactive behaviors, assign player or patrol control and animation clips in Room. | Choose RigidWorld2D or PhysicsWorld3D, layers, sensors, joints and shape queries for the game's scale. Use CharacterController3D for free movement. Evaluate constraints with evaluatePose3D. CrowdDirector3D and CharacterStream3D manage distant actors. |
| Controls and networking | The all-device starter adds click/tap jump and tap confirm alongside keys and gamepad. Play lists action states. Inspect a FixedReplay snapshot in the guide. | Capture input inside onUpdate. Supply deterministic game state and the pure step for replay seeking. Configure GameAuthority, ReplicationServer and ReplicationClient in game code. The game owns sessions, transport, validation and persistence. |
| Presentation and saves | Use UI, Audio and Behavior Studios for layout, assets, actions and slots. | Use SaveManager for migrations, screen passes for nested masks, GameVideo for playback and createMixerGraph for routing. Dispose scene-owned media on exit. |
| Advanced integrations | Search the guide for public APIs and imports. | Use the focused tween, color, screen, cast, pose, crowd, XR, physics and cinematic exports directly. Avatarium authors characters and motion. Cinemo directs and produces films. |

## Read diagnostics

Room reports CPU submission time, percentiles, GPU timing when available, actor batches and fallback counts when supplied, model sizes, estimated geometry and texture bytes and WebGL capabilities. **Inspect paused frame** lists the first 20 draws, obstacles and animation channel overlaps at the displayed tick. The comparison reports retained GLB bytes. Model bytes and GPU estimates measure different things. Missing timer support is not a zero-duration draw.

Play reports launch progress, recent behavior, inputs, scene state, hook self time and browser heap when available. To expose game-owned resource attribution, provide a `runtimeDiagnostics` property on the game containing a Maverick RuntimeDiagnostics instance. Use its time and acquire methods where the game owns work or resources. Release tickets after actual disposal. Play displays up to 20 leases and costs. The guide reads JSON from FixedReplay.snapshot locally and shows the nearest recorded checkpoint and input at a selected tick. It does not simulate arbitrary game logic.

## Ownership audit

The duplicate Play onDraw timer was removed. The bounded hook profiler supplies the most recent draw, exclusive nested costs, source links and reset behavior. Room uses FrameProfiler3D for submission timing and engine frame inspection for draw data. ManagedTileMap, the engine camera, collision bounds, roomDisplay, createRoomSimulation, model loaders and particle editor remain the runtime paths. The IDE retains selection overlays, import mapping, safe writes, hashes, undo, breakpoints and resource lists. Its 16-mask terrain brush produces managed palette IDs. TerrainTiles2D uses a different neighborhood and cannot replace that brush without changing saved data. No parallel physics, rendering, navigation or animation engine is included.

## Examples

The [playable showcase](https://maverick.morvillestudios.com/examples.html) links to [Lantern Lake](https://maverick.morvillestudios.com/examples/basic/) for mixed rendering, [Office](https://maverick.morvillestudios.com/office/) for character interaction, [Town Square](https://maverick.morvillestudios.com/town/) for crowds and weather, [Circus](https://maverick.morvillestudios.com/examples/circus/) for camera follow and [Kung Fu](https://maverick.morvillestudios.com/examples/kungfu/) for hit timing. Check the gallery for deployment of Sky Runner (controls), Lantern Isles (animated hexes), Beacon Reach (recovery), Maverick Market (saves), Dawn Relay (navigation) and Camera Study (camera choices). The guide avoids unverified deep links.

## Verification record

All 75 tests in `npm test` passed. The following checks also passed on disposable Windows fixtures with Edge.

- `npm run test:pilots` ran Management, Circus and Kung Fu through editing, debugging, export and production preview.
- `npm run verify:ide-journey`, `npm run verify:ide-wizard`, `npm run verify:ide-frame`, `npm run verify:ide-map` and `npm run verify:ide-menu` checked authored resources and builds.
- `npm run verify:room` exercised Auto negotiation, WebGL2 switching and recovery, collision preview, frame inspection, two actors, shading, particles and export. A successful hardware WebGPU render or real device loss was not established.
- `npm run test:studios` covered ten Studio workflows. The expanded generated-project probe also exercised API search, replay inspection and hexagonal TMJ painting and undo.
- A separate new starter with the Quality and all-device options installed from npm without a dependency override. Its lockfile matched the IDE's engine integrity. Its own test, TypeScript check and production build passed. The browser journey checked the exported game for continuing draw calls on one canvas without editor instrumentation. Vite warned about a minified chunk larger than 500 kB. This is a size warning, with no frame-rate or download-time guarantee.

The legacy CLI digest checks still use the historical package version as a comparison baseline. Tests check the engine pin, generated graphics settings and documentation additions separately before comparing the remaining scaffold to that baseline. No new upstream CLI artifact was used.
