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

The six scene templates are blank, starter, visual-game, platformer, top-down and isometric. Choose a title screen with `--startup-scene title`. Use `src/main.ts` for mounting and game-specific graphics preferences, `src/game/InputPreset.ts` for bindings and authored scripts under `src/content` for rules. Keep generated registrations out of manual edits. The optional IDE runs separately.

### Start with 3D

Use the seventh template, **3D Room**, or pass `--template room --backend auto`. The wizard obtains the initial room from the installed engine's starterRoom. The generated game keeps public/room.json, src/game/RoomBehavior.ts and tools/room-entry.js in its own directory. Change the beacon's spin or add models in Room Studio. The generated game uses its own installed package and starts directly in the room. Title screens, logical scene dimensions and 2D input presets apply to the scene templates.

The Graphics menu exposes Auto, WebGPU and WebGL2. Auto negotiates through createGraphicsSession3D. Rooms with authored shading or emitters stay on WebGL2. Selecting a cinematic override also requests WebGL2. The backend readout explains a fallback. Press R to recover the graphics session while retaining the game simulation. A restored view rebuilds its display and the engine reloads retained models. Quality controls the sun shadow budget through PreviewQuality3D. Resolution changes the rendering scale independently. Older games keep their existing entry files. To adopt the new player, generate a separate Room and review the differences in tools/room-entry.js against your own hooks before changing the game.

## Choose a tool

Open **Engine guide** in the Scene Editor or **Browse project APIs** in Code Studio. The IDE reads the installed package's public declaration entry points on demand. Search names, descriptions and import paths. The catalogue covers the root, dist alias, physics, render3d, production, cinematic, xr, tween, color, cast, runtime-physics, screen, pose and crowd. Type-only entries are labelled by their imports. The installed declarations are authoritative for signatures. Expand the TypeScript examples to see engine calls for rigid bodies and joints, lighting, visibility, streaming, multiplayer authority, media masks, audio and saves. The IDE filters examples by installed exports. The [AI guide](https://github.com/Morville-Studios/maverick/blob/master/docs/AI-GUIDE.md) and [training lessons](https://github.com/Morville-Studios/maverick/blob/master/docs/TRAINING.md) explain feature choices.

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

### Inspect a route across floors

Open **Room Studio → Landscape** and try the stacked walkways on a test copy. Open **Test a route**, select a tile on deck 2 and switch to deck 1 to select a second tile. Compare walking with a door, jump or ladder. Reserve the link to see if an NPC can still cross. Route cells have a green outline. Closing the route panel restores painting.

The inspector samples tile centres, deck heights and static solid bounds. It uses NavigationTiles3D for pathfinding and reservations. The preview uses a 0.25 m radius, 1.8 m height and 0.4 m step height. It does not simulate moving actors or sample the full ramp surface. The generated TypeScript describes the current free link and a snapshot of the room. Copy it to an authored game file if that traversal belongs in gameplay. Room JSON and the player's movement rules stay unchanged. Implement the game-specific traversal action when the path reaches the link.

## Read diagnostics

Room reports CPU submission time, percentiles, GPU timing when available, actor batches and fallback counts when supplied, model sizes, estimated geometry and texture bytes and WebGL capabilities. **Inspect paused frame** lists the first 20 draws, obstacles and animation channel overlaps at the displayed tick. The comparison reports retained GLB bytes. Model bytes and GPU estimates measure different things. Missing timer support is not a zero-duration draw.

Play reports launch progress, recent behavior, inputs, scene state, hook self time and browser heap when available. Play temporarily attaches RuntimeDiagnostics to uninstrumented element managers. It preserves any game-owned timing sinks and restores the managers when Play ends. Enable the collision overlay to inspect layers, masks, callback registrations and circle bounds. Loading errors include the request target, stage and optional asset warnings. To expose additional game-owned resource attribution, provide a `runtimeDiagnostics` property on the game containing a Maverick RuntimeDiagnostics instance. Use its time and acquire methods where the game owns work or resources. Release tickets after actual disposal. Play displays up to 20 leases and costs. The guide reads JSON from FixedReplay.snapshot locally and shows the nearest recorded checkpoint and input at a selected tick. It does not simulate arbitrary game logic.

## Ownership audit

Room reopening now delegates hash and clip checks to prepareRoom. A staging adapter protects previously loaded models if validation fails. The duplicate Play onDraw timer was removed. The bounded hook profiler supplies the most recent draw, exclusive nested costs, source links and reset behavior. Room uses FrameProfiler3D for submission timing and engine frame inspection for draw data. ManagedTileMap, the engine camera, collision bounds, roomDisplay, createRoomSimulation, model loaders and particle editor remain the runtime paths. The IDE retains selection overlays, import mapping, safe writes, hashes, undo, breakpoints and resource lists. Its 16-mask terrain brush produces managed palette IDs. TerrainTiles2D uses a different neighborhood and cannot replace that brush without changing saved data. No parallel physics, rendering, navigation or animation engine is included.

## Examples

The [playable showcase](https://maverick.morvillestudios.com/examples.html) links to [Lantern Lake](https://maverick.morvillestudios.com/examples/basic/) for mixed rendering, [Office](https://maverick.morvillestudios.com/office/) for character interaction, [Town Square](https://maverick.morvillestudios.com/town/) for crowds and weather, [Circus](https://maverick.morvillestudios.com/examples/circus/) for camera follow and [Kung Fu](https://maverick.morvillestudios.com/examples/kungfu/) for hit timing. Check the gallery for deployment of Sky Runner (controls), Lantern Isles (animated hexes), Beacon Reach (recovery), Maverick Market (saves), Dawn Relay (navigation) and Camera Study (camera choices). The guide avoids unverified deep links.

## Production bundle sizes

The wizard writes a self-contained Vite 8 config. Maverick 1.0.0 depends on Three.js 0.180.0. The original build combined gameplay, rendering and Three.js in the entry chunk. Even the lazy WebGPU import contained a prebuilt Three.js module over the default 500 kB threshold.

Production resolves Three.js modular entries from Maverick's installed dependency. Gameplay, rendering, the Three.js core and shader strings are separate chunks. The two actor loaders Maverick requests together share a lazy chunk. When `public/room.json` exists, the build separates WebGL from the larger Room renderer and keeps the GPU backends and node graph lazy.

The engine's 64 by 64 fallback loading image is emitted unchanged as a local 8,836-byte PNG. The runtime resolves it relative to the game chunk. Keep the complete assets folder when exporting or caching the game offline. The image may require a separate local request when the main logo is unavailable.

The production transform compacts static Three.js shader literals. It preserves internal spacing in shader templates and the skinning, morph and physical lighting chunks where Maverick replaces exact strings. This includes the diffuse color expression used for actor tint. Project shaders are unaffected.

Measured with Vite 8.4.6 against the preceding split build. Totals include lazy files. Gzip uses Node's default compression separately on each JavaScript file. All sizes are bytes.

| Starter | Largest before | Largest after | Total JS before | Total JS after | Gzip before | Gzip after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Visual Game | 467,076 | 340,268 | 1,077,301 | 1,066,126 | 302,570 | 293,054 |
| Room | 396,605 | 337,593 | 1,903,947 | 1,892,643 | 574,272 | 563,950 |
| Blank | 464,371 | 337,553 | 1,056,221 | 1,045,036 | 298,113 | 288,598 |

The table covers JavaScript only. Even after adding the PNG to both new totals, all three projects remain smaller. Vite's default warning stays enabled. Server compression settings and cache state affect actual transfer sizes.

Existing projects are untouched. For an existing Vite 8 game, compare its vite.config.cjs with a newly generated project's config. Merge the gameChunks plugin and its supporting declarations, keeping your own plugins, hosting base and Room handling. Retest the production build when upgrading Three.js or Vite because the grouping uses their module paths.

## Verification record

All 81 tests in `npm test` passed. The following checks also passed on disposable Windows fixtures with Edge.

- `npm run test:pilots` ran Management, Circus and Kung Fu through editing, debugging, export and production preview.
- `npm run verify:ide-journey`, `npm run verify:ide-wizard`, `npm run verify:ide-frame`, `npm run verify:ide-map` and `npm run verify:ide-menu` checked authored resources and builds.
- `npm run verify:room` exercised Auto negotiation, WebGL2 switching and recovery, collision preview, frame inspection, two actors, shading, particles and export. The separate `npm run verify:room-starter` check installs a fresh game, typechecks the route and six guide examples and tests the production player in Edge. Auto submitted WebGPU frames in Edge, continued drawing after a switch to WebGL2 and recovery, and fell back to WebGL2 when the test hid the WebGPU API. Browser backend selection does not identify a physical GPU. Recovery is requested explicitly, without inducing a real device failure.
- `npm run test:studios` covered ten Studio workflows. The expanded generated-project probe also exercised API search, replay inspection and hexagonal TMJ painting and undo.
- A separate new starter with the Quality and all-device options installed from npm without a dependency override. Its lockfile matched the IDE's engine integrity. Its own test, TypeScript check and production build passed. The browser journey checked the exported game for continuing draw calls on one canvas without editor instrumentation.

Run `npm run verify:starters` to build and play all 13 startup combinations. Each gets a new folder, a registry install, its own tests and build, and a production preview from its own Vite installation. Each case checks its own previous raw and gzip totals. The check counts the full PNG against both budgets, verifies it matches the installed engine image byte for byte and caps each JavaScript chunk at 345,000 bytes. The check also rejects eager GPU or actor loader preloads, failed title transitions and missing draw calls.

The legacy CLI digest checks still use the historical package version as a comparison baseline. Tests check the engine pin, generated graphics settings, Vite splitting configuration, Room entry and documentation additions separately before comparing the remaining scaffold to that baseline. No new upstream CLI artifact was used.
