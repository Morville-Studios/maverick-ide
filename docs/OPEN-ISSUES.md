# Maverick IDE open issues

## Cat Fighters • 31 December 2026 • local consumer review

IDE 0.19.0 working tree based on 42acf50, IDE dependency 1.3.1, Cat Fighters 0.1.0 schema 4 with its own installed Maverick 1.2.1. No game writes or bundle apply. These are local private fixtures. Links into Cat Fighters expect sibling checkouts. Use synthetic equivalents in portable tests.

**Existing capabilities.** The [inventory](mcp-inventory.json) lists 29 tools. The scoped stdio session returned 25 and exposed checked-edit, graybox-playtest and scenario-replay through start_skill. A host with no mounted tools can still use the opted-in stdio bridge. No evidence of an IDE discovery defect. Reuse analyze_game benchmark, compare and presets, the [performance protocol](PERFORMANCE-019.md) and the [consumer comparison](../../catfighters/qa/engines/README.md). Fight commands, history, timing and test fixtures belong to the game. No additional benchmark framework, fighting skill or generic replay system is requested.

**Import baseline.** Keep [CF-IDE-02](MOTION-019.md) resolved. From the IDE run `node tools/qa/motion-019-cast.mjs ../catfighters/deliveries/v2/build/manifest.json`. Eight selections passed. With the game engine, direct castGrant.preview for a new probe actor also verified all eight current Celia v2 and LuNYX Lagoon v3 GLB hashes. The following defects concern replacement of existing actors.

**Shared reproduction.** Use a trusted disposable Cat Fighters copy, with dependencies, public/room.json, .maverick-room and the approved deliveries. Run `node tools/mcp.mjs --project "<absolute copy>" --write --execute --cast "<absolute manifest.json>"` from this IDE using a stdio client. Use one manifest per session. Read capabilities for projectId, revision and cast. Read inspect_room for roomRevision and existing actors. For import_character pass the scope, roomRevision, manifest = cast.sha256, castProject = cast.projectId, castRevision = cast.revision, member = the specified actor ID without its final -1, exact actor ID, lod = crowd, replace = true and license = Private review only. Stop at preview. Both runs used Room SHA-256 `487d8ba8acfb05526dacc316b5661bf7677e470120e9a8c72225f8e0525d31cb`.

### CF-IDE-03 • High • Open • Existing numeric-leading actor ID rejected

Owner — IDE MCP registry. [LuNYX receipt](../../catfighters/qa/managed/ide-019-probe-1.json).

1. Use deliveries/lagoon-v3/build/manifest.json and actor `701e26e0-772a-4b4d-9a4a-f9146b2ab92c-1` with the shared steps.
2. Observe `data/actor must match pattern "^[a-z][a-z0-9-]*$"`. [Registry](../tools/mcp-registry.mjs) uses the shared slug for actor. The saved Room already accepts this ID. The same operation through [castGrant.preview](../tools/cast-grant.mjs) in memory validates the actor, manifest and model. The failed MCP call never reached the handler.

**Recommendation and acceptance.** Resolve replacement IDs against the reviewed Room using its existing identity rules. Keep new-ID policy, unrelated slug fields, digest checks and stale grant rejection intact. Exercise the actual MCP boundary with a digit-leading existing ID and a letter-leading control. Both should preview. Unknown replacement IDs, duplicate new IDs and stale Room revisions must fail. Preserve the actor ID through apply and undo on a copy. Pair with CF-IDE-04 before live use.

### CF-IDE-04 • High • Open • Replacement preview silently drops a retained model

Owner — IDE Room review and cast adapter. [Celia receipt](../../catfighters/qa/managed/ide-019-probe-0.json) · [Room proposal](../tools/room-review.mjs) · [game inventory check](../../catfighters/tools/verify-cast.js).

1. Use deliveries/v2/build/manifest.json and actor `edf946b6-df26-47c1-ae77-a236285f804a-1`. Crowd is already in the eight-model inventory. Observe a successful preview with actor from/to but no inventory removal list.
2. As in the existing motion-019-cast test, pass the same input to castGrant.preview with a fresh parsed copy of the saved Room. Compare room.assets before and after. Hash `JSON.stringify(room,null,2) + '\n'` with SHA-256. It matches the live proposal `8f4a6155948cb3294670c884baaf60db7afb76f4bc3374a4fe244c49be539d4a`.
3. Inventory falls from eight to seven. Celia's gameplay digest beginning b52900ef disappears because no other actor selects it. [Tier map](../../catfighters/src/game/tiers.json) still references it. [Game packaging](../../catfighters/tools/room-files.cjs) emits models from room.assets. This is a projected omission, not evidence of on-disk GLB deletion. Cat Fighters separately requires the saved actor to use gameplay, so a permanent Crowd switch also violates game policy.

**Recommendation and acceptance.** Show inventory additions and removals in the existing checked diff. Preserve retained entries by default or require separate explicit review of pruning. Actor references alone cannot prove a model is unused. Verify an eight-entry fixture with two active actors, a shared reference and an unused but retained tier. Preview and apply on a copy must agree. Undo must restore the original inventory and Room bytes. Reject stale proposals. Leave the game's default-tier policy and tier mapping in the consumer.

### CF-IDE-05 • Medium • Recommendation • Browser playtest cannot exercise held pad inputs

Owner — IDE browser QA. [Live schema](../../catfighters/qa/managed/ide-019-probe-0.json) · [browser runner](../tools/playtest.mjs) · [consumer pad test](../../catfighters/tools/controller.js).

1. Add --playtest and --output with a separate empty directory to the trusted session. Inspect tools/list for playtest. Its keys field allows up to 12 entries from arrows, Enter and Space. The runner sends sequential 200 ms presses.
2. Try to express the consumer sequence RS freeze, hold right and tap X, hold LS across eight display frames, release, then step again. No pad, hold duration or simultaneous edges can be supplied. This is a schema limitation. The [synthetic test](../../catfighters/qa/controller.json) passes via the game's own local harness. Physical hardware was not verified.

**Recommendation and acceptance.** First reuse [scenario inputFrame](SCENARIO-REPLAY-121.md) and Maverick captureInputFrame for deterministic state tests. For the browser-only gap, evaluate a bounded, opt-in standard-pad trace on the existing isolated playtest path. Check held-step advances once, release re-arms, disconnect pauses, and synthetic results are labelled separately. Keep old keyboard calls compatible and never inject test hooks into shipped games.

### CF-IDE-06 • Medium • Recommendation • Frame inspection lacks measured mesh clearance

Owner — IDE inspection UI and MCP. [Room inspector](../tools/editor/room-studio.js) · [pose sampler](../tools/editor/room-preview.mjs) · [consumer measurement](../../catfighters/tools/replay.js).

1. In Room Studio step and inspect a loaded actor. The existing frame report exposes actor position, pose writers and overlaps, obstacles, bounds and draws. Inspect the inspect_room schema and response. It returns saved identities and transforms. Neither report provides the lowest vertex of a selected mesh relative to a specified floor.
2. For the game-specific comparison run `npm run build:qa` then `node tools/qa.js gameplay pose` in Cat Fighters. Inspect .artifacts/gameplay.json for p0.min at t=15 and t=213. [CF-P02](../../catfighters/qa/ledger.md) measured −8.51 mm and −7.51 mm. This uses the game's composed pose. Room staging alone cannot reproduce its offsets.

**Recommendation and acceptance.** Extend existing inspection only where useful. Use the installed viewport's readPose and readGeometry on demand or accept a bounded consumer sample with actor, mesh, tier hash, tick, coordinate system and floor height. Verify a known planted and a penetrating fixture within 1 mm. Identify the sampled source and report unsupported data explicitly. Avoid per-frame scans, a second solver or inferring anatomical correctness. Avatarium owns garment and rig repairs. Cat Fighters owns move offsets.
