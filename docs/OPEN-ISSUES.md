# Maverick IDE open issues

## Consumer verification · 31 December 2026

Maverick IDE 0.19.0, installed and published Maverick 1.3.1. Cat Fighters 0.1.0 kept 1.2.1 throughout. The historical steps below describe the pre-fix results. All writes and browser probes used disposable copies. [MCP usage and limits](AI-MCP-SKILLS.md#room-and-controller-checks) · [ANIKRA TCG assessment](ANIKRA.md).

**CF-IDE-03 and CF-IDE-04.** Run `node tools/qa/cat-cast.mjs ../catfighters`. Reproduced LuNYX's schema rejection and Celia's seven-model proposal through the official stdio client. The registry now distinguishes new slugs from saved identities. Room Studio and castGrant preserve the inventory even when an actor no longer selects a tier. Room review includes added and removed IDs in both directions. No automatic pruning or model deletion.

- LuNYX Crowd preview SHA-256 `510a75e29ee30c301a1172162833f03a7fb54753bfc8992b2150be5a21614023`. Celia Crowd preview `74dee38559200dae0bf9a994d30c0ca213bbcc7a562a7520c511022210a0f72e`. Both applied exactly with eight retained assets, unchanged actor identities and unchanged managed project revision. Inverse, redo and nested undo restored original Room bytes. Unknown actors, duplicate creation, stale revisions and stale proposals failed. A temporary guest kept Celia's shared gameplay model during replacement.
- Restored the game's required gameplay defaults before MCP export. Verified all eight model digests in the built game and a 59,387,386-byte ZIP. Independent Edge 159 playback reached KO and rematch with 15 local requests, zero external requests, zero errors and no QA hooks. The game's default-tier policy remains in Cat Fighters. No approval for permanent game edits is implied.

**CF-IDE-05.** Run `node tools/qa/cat-pad.mjs ../catfighters`. Previously MCP rejected the pad field. The production trace now reported 23 steps, 74 display frames and 261 polls with no missing requests, blocks or exceptions. The separate production UI observation froze at tick 28, held right and tapped X, stayed at 29 across eight LS frames, reached 30 after release and re-press, and paused on disconnect. Button 17 was rejected. Tick origin and poll counts are observations, not invariants. The isolated browser simulates standard pad polling on index zero. It cannot qualify physical controllers, connection events or vendor mappings. Existing scenario inputFrame and captureInputFrame remain the fixed-tick path.

**CF-IDE-06.** Run `npm run qa:cat-clearance -- ../catfighters`. Before the change inspect_room had no sample input. The unchanged consumer replay used readPose and readGeometry on the composed gameplay pose. The minimum across sole and footwear meshes at ticks 15 and 213 was −8.510 and −7.508 mm relative to world Y zero. MCP reported both within 1 mm and returned zero at the sampled height. Wrong space, unknown actor, unknown tier and stale Room were rejected. Room Studio separately used readGeometry on a selected paused mesh in the 1.3.1 browser fixture. The portable fixture checks planted, penetrating, positive, mismatched and nonfinite values. No scan runs during ordinary Play. Measurements cannot assign cause. CF-P02 offsets remain with Cat Fighters, garment and rig correction with Avatarium. No motion, direction or film changes belong here.

**Remaining gates and rollback.** No open IDE defect for these four reproductions. Physical pad testing is separate. Restore the reviewed inverse before changing versions. Revert the related IDE adapters, UI, skill and inventory as a unit if needed. An older IDE may still prune tiers, so avoid replacement there. No producer changes or game migration are needed.

## Cat Fighters • 31 December 2026 • local consumer review

Original report on IDE 0.19.0 based on 42acf50, IDE dependency 1.3.1, Cat Fighters 0.1.0 schema 4 with its own installed Maverick 1.2.1. No game writes or bundle apply. These are local private fixtures. Links into Cat Fighters expect sibling checkouts. Use synthetic equivalents in portable tests.

**Existing capabilities.** The [inventory](mcp-inventory.json) lists 29 tools. The scoped stdio session returned 25 and exposed checked-edit, graybox-playtest and scenario-replay through start_skill. A host with no mounted tools can still use the opted-in stdio bridge. No evidence of an IDE discovery defect. Reuse analyze_game benchmark, compare and presets, the [performance protocol](PERFORMANCE-019.md) and the [consumer comparison](../../catfighters/qa/engines/README.md). Fight commands, history, timing and test fixtures belong to the game. No additional benchmark framework, fighting skill or generic replay system is requested.

**Import baseline.** Keep [CF-IDE-02](MOTION-019.md) resolved. From the IDE run `node tools/qa/motion-019-cast.mjs ../catfighters/deliveries/v2/build/manifest.json`. Eight selections passed. With the game engine, direct castGrant.preview for a new probe actor also verified all eight current Celia v2 and LuNYX Lagoon v3 GLB hashes. The following defects concern replacement of existing actors.

**Shared reproduction.** Use a trusted disposable Cat Fighters copy, with dependencies, public/room.json, .maverick-room and the approved deliveries. Run `node tools/mcp.mjs --project "<absolute copy>" --write --execute --cast "<absolute manifest.json>"` from this IDE using a stdio client. Use one manifest per session. Read capabilities for projectId, revision and cast. Read inspect_room for roomRevision and existing actors. For import_character pass the scope, roomRevision, manifest = cast.sha256, castProject = cast.projectId, castRevision = cast.revision, member = the specified actor ID without its final -1, exact actor ID, lod = crowd, replace = true and license = Private review only. Stop at preview. Both runs used Room SHA-256 `487d8ba8acfb05526dacc316b5661bf7677e470120e9a8c72225f8e0525d31cb`.

### CF-IDE-03 • High • Verified • Existing numeric-leading actor ID rejected

Owner — IDE MCP registry. [LuNYX receipt](../../catfighters/qa/managed/ide-019-probe-1.json).

1. Use deliveries/lagoon-v3/build/manifest.json and actor `701e26e0-772a-4b4d-9a4a-f9146b2ab92c-1` with the shared steps.
2. Observe `data/actor must match pattern "^[a-z][a-z0-9-]*$"`. [Registry](../tools/mcp-registry.mjs) uses the shared slug for actor. The saved Room already accepts this ID. The same operation through [castGrant.preview](../tools/cast-grant.mjs) in memory validates the actor, manifest and model. The failed MCP call never reached the handler.

**Recommendation and acceptance.** Resolve replacement IDs against the reviewed Room using its existing identity rules. Keep new-ID policy, unrelated slug fields, digest checks and stale grant rejection intact. Exercise the actual MCP boundary with a digit-leading existing ID and a letter-leading control. Both should preview. Unknown replacement IDs, duplicate new IDs and stale Room revisions must fail. Preserve the actor ID through apply and undo on a copy. Pair with CF-IDE-04 before live use.

### CF-IDE-04 • High • Verified • Replacement preview silently drops a retained model

Owner — IDE Room review and cast adapter. [Celia receipt](../../catfighters/qa/managed/ide-019-probe-0.json) · [Room proposal](../tools/room-review.mjs) · [game inventory check](../../catfighters/tools/verify-cast.js).

1. Use deliveries/v2/build/manifest.json and actor `edf946b6-df26-47c1-ae77-a236285f804a-1`. Crowd is already in the eight-model inventory. Observe a successful preview with actor from/to but no inventory removal list.
2. As in the existing motion-019-cast test, pass the same input to castGrant.preview with a fresh parsed copy of the saved Room. Compare room.assets before and after. Hash `JSON.stringify(room,null,2) + '\n'` with SHA-256. It matches the live proposal `8f4a6155948cb3294670c884baaf60db7afb76f4bc3374a4fe244c49be539d4a`.
3. Inventory falls from eight to seven. Celia's gameplay digest beginning b52900ef disappears because no other actor selects it. [Tier map](../../catfighters/src/game/tiers.json) still references it. [Game packaging](../../catfighters/tools/room-files.cjs) emits models from room.assets. This is a projected omission, not evidence of on-disk GLB deletion. Cat Fighters separately requires the saved actor to use gameplay, so a permanent Crowd switch also violates game policy.

**Recommendation and acceptance.** Show inventory additions and removals in the existing checked diff. Preserve retained entries by default or require separate explicit review of pruning. Actor references alone cannot prove a model is unused. Verify an eight-entry fixture with two active actors, a shared reference and an unused but retained tier. Preview and apply on a copy must agree. Undo must restore the original inventory and Room bytes. Reject stale proposals. Leave the game's default-tier policy and tier mapping in the consumer.

### CF-IDE-05 • Medium • Verified synthetic • Browser playtest cannot exercise held pad inputs

Owner — IDE browser QA. [Live schema](../../catfighters/qa/managed/ide-019-probe-0.json) · [browser runner](../tools/playtest.mjs) · [consumer pad test](../../catfighters/tools/controller.js).

1. Add --playtest and --output with a separate empty directory to the trusted session. Inspect tools/list for playtest. Its keys field allows up to 12 entries from arrows, Enter and Space. The runner sends sequential 200 ms presses.
2. Try to express the consumer sequence RS freeze, hold right and tap X, hold LS across eight display frames, release, then step again. No pad, hold duration or simultaneous edges can be supplied. This is a schema limitation. The [synthetic test](../../catfighters/qa/controller.json) passes via the game's own local harness. Physical hardware was not verified.

**Recommendation and acceptance.** First reuse [scenario inputFrame](SCENARIO-REPLAY-121.md) and Maverick captureInputFrame for deterministic state tests. For the browser-only gap, evaluate a bounded, opt-in standard-pad trace on the existing isolated playtest path. Check held-step advances once, release re-arms, disconnect pauses, and synthetic results are labelled separately. Keep old keyboard calls compatible and never inject test hooks into shipped games.

### CF-IDE-06 • Medium • Verified • Frame inspection lacks measured mesh clearance

Owner — IDE inspection UI and MCP. [Room inspector](../tools/editor/room-studio.js) · [pose sampler](../tools/editor/room-preview.mjs) · [consumer measurement](../../catfighters/tools/replay.js).

1. In Room Studio step and inspect a loaded actor. The existing frame report exposes actor position, pose writers and overlaps, obstacles, bounds and draws. Inspect the inspect_room schema and response. It returns saved identities and transforms. Neither report provides the lowest vertex of a selected mesh relative to a specified floor.
2. For the game-specific comparison run `npm run build:qa` then `node tools/qa.js gameplay pose` in Cat Fighters. Inspect .artifacts/gameplay.json for p0.min at t=15 and t=213. [CF-P02](../../catfighters/qa/ledger.md) measured −8.51 mm and −7.51 mm. This uses the game's composed pose. Room staging alone cannot reproduce its offsets.

**Recommendation and acceptance.** Extend existing inspection only where useful. Use the installed viewport's readPose and readGeometry on demand or accept a bounded consumer sample with actor, mesh, tier hash, tick, coordinate system and floor height. Verify a known planted and a penetrating fixture within 1 mm. Identify the sampled source and report unsupported data explicitly. Avoid per-frame scans, a second solver or inferring anatomical correctness. Avatarium owns garment and rig repairs. Cat Fighters owns move offsets.
