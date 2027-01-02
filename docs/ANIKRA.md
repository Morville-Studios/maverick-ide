# ANIKRA TCG · shared rendering and authoring review

31 December 2026 · IDE 0.19.0 · [ANIKRA client](https://github.com/Morville-Studios/anikra-client) 0.2.0 · arena pin 1.2.1 · [published Maverick](https://www.npmjs.com/package/@morvillestudios/maverick/v/1.3.1) 1.3.1. Registry latest checked on the review date. Reviewed installed declarations, JS, consumer source and producer handoffs. The online GitHub viewer was unavailable here. The producer records below were inspected locally.

**Can the entire game run on one GPU canvas?** Both installed releases support a perspective world and flat GPU overlays in one renderer. The default `three` mode already does this for supported commands. Neither package provides a drop-in translation of arbitrary Canvas paths or ANIKRA's custom prismatic shader into those commands. A single visible canvas alone proves neither one context nor zero full-frame uploads.

Use the existing [unified renderer decision](https://github.com/Morville-Studios/maverick/blob/master/docs/adr/0041-unified-renderer.md) and [M14-01](https://github.com/Morville-Studios/maverick/blob/master/docs/SPEC-1.4.0.md) for the remaining engine work. Removing published compatibility APIs is future producer work with migration and versioning gates. Keep working projects pinned until a qualified replacement exists. No new UI framework, second IDE renderer, Three.js deep import or engine patch.

## Rendering paths

In the installed package inspect `dist/esm/index.js` at `GameViewport.attachCanvas`, `canvasTextureSurface` and `flush`. The public contracts are in `dist/index.d.ts` and `dist/render3d/{index,scene}.d.ts`.

| Path | What reaches the display | Consequence |
| --- | --- | --- |
| Default `three` | `createNative2D` records primitives, sprites, text and supported paths. `draw3D` queues the world. The regular game flush submits the overlay passes with it. | Start here. Font metrics and bounded raster caches still use Canvas. Unsupported path operations can throw. |
| Explicit `canvas2d` | A detached full-size image is marked dynamic for the Three viewport. | A compatibility path with repeated uploads. Avoid making it a new default. |
| `external` with `present2D` | The host presents the prepared image. Inspect the callback to establish the actual cost. | The original ANIKRA callback blitted to a 2D canvas. The staged GameSurface revision also has a WebGL compositor. |
| `external` with `native2D: createNative2D` | An explicit command adapter from `@morvillestudios/maverick/render3d`. | Same native restrictions. Do not pass both external callbacks. |

### Supported mixed example

Use this sequence inside the managed game's existing draw callback. `image` is a loaded, stable sprite. Submit with the default renderer. Retain the existing input/update loop and let the game flush once. In a host-owned integration call `createViewport(canvas)`, resize it, call `view.render(frame)` in the host loop, then dispose on teardown. The [local comparison](../tools/qa/anikra.mjs) exercises the same masked HUD and rotating box with real TableUI drawing.

```ts
import type { Game } from '@morvillestudios/maverick'

export function drawMixed(game: Game, image: HTMLCanvasElement, angle: number) {
  game.Viewport.draw3D({
    camera: { kind: 'perspective', position: [0, 0, 4], target: [0, 0, 0], fov: 0.8 },
    nodes: [{ id: 'object', shape: 'box', rotation: [0.2, angle, 0], color: 0x1c9daa }],
    ambient: 0.9, background: 0x0f172a,
    overlays: [{ width: 960, height: 540, items: [{
      x: 810, y: 20, width: 90, height: 90, image,
      masks: [{ shape: 'ellipse', x: 810, y: 20, width: 90, height: 90 }]
    }] }]
  })
}
```

**M14-GPU-01 consumer reproduction.** `arena/src/game/MenuArt.ts` calls `brand` with a circular arc and `clip()`. The native command adapter in `render3d/native2d.js` requires a convex quadrilateral there. The public `ScreenItem.masks` ellipse above achieves the desired circular coverage. Replace individual circular crops this way and test transforms and hit areas. This is a consumer migration, with engine documentation needed for unsupported operations. A successful crop does not establish complete parity for paths, strokes, composites, fonts, animations or the foil effect.

### Public, internal and missing capabilities

| Area | Published surface and limit | Action and owner |
| --- | --- | --- |
| Composition | `Frame3D.camera` accepts perspective or orthographic. Ordered `overlays` and node-bound `screens` support flat HUD and world panels. `render2D` accepts a standalone pass. `/cinematic.createCameraBank` supports camera feeds. | Use built-in world, screens and overlay order. The internal renderer, arbitrary depth state, command interleaving and render-target pools are not a public general GPU extension contract. Engine should qualify mixed pass order, independent UI depth, resize and recovery before exposing more. |
| Images and text | `ScreenItem` supports crop, transforms, opacity, blends, logical clipping, polygons, circles and nested masks. Reuse atlas sources, adjacent masks and `drawNineSlice`. `layoutScreenText`, `screenTextRuns` and font assets support text. | GPU compositing still uses cached raster text. No verified public SDF/MSDF shaping pipeline. Supply licensed fonts and test Chinese, Japanese and Korean glyph coverage, IME, wrap, scaling and focus. Validate batching with draw counts. |
| Space and input | Use viewport logical pixels, resize and DPR, `screenToWorld` and `worldToScreen` for 2D. Use `/production.screenProjection3D` for compatible camera project/ray and `pickScreen` for normalized world-panel hits. | Keep drag policy, hand geometry, safe inset layout and transition choreography in the game. Reproject the same object during a HUD/world handoff and test touch, focus and transforms. |
| Materials | `Node3D` exposes color, emissive, roughness, metalness and `materialProgram`. Programs accept layers, textures and a parameterized shader graph. `/production` provides `diagnoseShader3D`, `validateMaterial3D` and texture tools. Reflection probes and authored GLBs are available. | Graph inputs cover coordinates, base color, textures and parameters. No general view/light vectors or supported arbitrary GLSL insertion found there. Node primitives lack a complete clearcoat, normal, iridescent thin-film, bevel and per-face material authoring contract. Evaluate authored geometry, independent front/back/edge material slots, masks and mapped detail before any engine change. |
| Resource lifetime | Reuse one viewport, stable textures, actor assets and existing camera panels. Use viewport status, disposal and game unmount. WebGL2 and the separately selected graphics backend require feature checks. | Internal Three capabilities and offscreen targets do not establish a portable custom shader, sprite conversion or WebGPU parity guarantee. No verified IDE live shader graph and foil inspector. Use Room Studio for existing supported scene and actor previews. |

**[SC-MAV-PRISM-01](https://github.com/Morville-Studios/maverick/blob/master/docs/engineering/tasks/SC-MAV-PRISM-01.md)** remains with Maverick M14-03. Compare CardFinish, CardStage, BoosterFoil and PackOpening with an unrelated reflective prop at fixed front/back/edge/tilt and light poses. Keep artwork, foil pattern, thickness, variants and rarity in ANIKRA. Freeze reference images and tolerances before testing. Require legible masked art, correct alpha, changing spectral response, recovery, no extra context or loop after ten cycles and owner visual approval. Do not retire the custom path on the basis of the static probe.

## Local measurements

Run `node tools/qa/anikra.mjs <absolute-path-to-trusted-arena>` from this IDE with Node 22.12.0, a local browser and `npm_execpath` set to the installed npm CLI JS entry. Set `npm_config_offline=true` with a populated cache. Optionally set `MAVERICK_ANIKRA_CAPTURES` to a new private empty capture directory. The test uses disposable source copies and local production builds. It requires the staged GameSurface, CardFinish.draw and cacheControls interfaces. Keep this outside hosted CI.

**Source and scope.** ANIKRA changed during the review. The initial CardFinish.paint version used a standalone WebGL2 canvas. The final comparison froze the newer GameSurface revision before installing either candidate. Both ANIKRA source digests were `3bc0c142623d75a2189bd5e11fcb94dfeaa8361812a070ab390e0f71812d4978` (SHA-256 of sorted relative source names and bytes). Circus HUD digest `b9e3204cc12685a2b44b400d68c72722d5a498b89f14b6ae8880d30f4d3c8301`. The lock supplied 1.2.1. Fresh disposable installs of 1.3.1 matched IDE lock integrity. No game or producer file was edited. The 1.3.1 package contains the [consumer capability brief](https://github.com/Morville-Studios/maverick/blob/master/docs/AI-GUIDE.md#morville-consumer-capability-brief). That section was absent in the installed 1.2.1 guide. Add mixed command and clip migration guidance to the next producer handoff.

**Method.** Headless local Edge, WebGL2, one visible canvas, one context in every row. Render 20 warmup frames then 60 samples. Use actual MyGame, six TableUI boxes and labels, the real CardFinish shader on neutral generated ink or a rotating box with a masked overlay. Circus calls its own drawHud. Count full-size canvas sources to WebGL2 texImage2D and texSubImage2D and draw calls during the sample. Frame intervals use requestAnimationFrame timestamps. Submission measures JS elapsed through flush including instrumentation. Counters omit driver-internal copies. The probe is a controlled component comparison, without a live match, server, audio, logged-in state or private artwork.

| Workload | Full-size uploads / 60 | Draws / frame | 1.2.1 interval p95 / submit p95 ms | 1.3.1 interval p95 / submit p95 ms |
| --- | ---: | ---: | ---: | ---: |
| ANIKRA 960×540 external | 60 | 1 | 16.7 / 0.7 | 8.5 / 0.8 |
| Default three | 0 | 19 | 16.8 / 2.6 | 8.5 / 1.6 |
| Compatibility canvas2d | 60 | 1 | 16.8 / 2.1 | 8.5 / 1.2 |
| External foil, uncached layers | 120 | 3 | 16.9 / 0.7 | 8.5 / 0.7 |
| External foil, stable layer keys | 0 | 3 | 16.8 / 0.6 | 8.5 / 0.5 |
| Perspective world + masked HUD | 0 | 20 | 8.4 / 2.1 | 8.5 / 2.4 |
| Circus 1024×960 three | 0 | 23 | — | 8.5 / 2.0 |
| Circus 1024×960 canvas2d | 60 | 1 | — | 8.5 / 1.4 |

**Result.** Upload and draw counts matched across engine versions. Display cadence changed during the trial. No frame-rate gain can be attributed to the version. The keyed consumer layers avoided repeated transfers for unchanged content. Ensure keys change on every visual update before extending caching. The masked overlay and six labels were visible with the world. Both engines returned `Native clip requires a convex quad` on the separate brand call in native mode. The matched world captures were identical. The 1.3.1 cached vs uncached foil frame differed in five color channels by one level each out of 255. This small observed difference is recorded without claiming artistic acceptance or assigning a renderer defect. Live movement, changed-content invalidation, accessibility, GPU time, memory, physical hardware and WebGPU parity remain open. The probe excludes the full consumer application and does not establish migration readiness.

## IDE workflows

| Need | Reuse now | Remaining qualification |
| --- | --- | --- |
| Controls | [UI Studio](../tools/editor/ui-studio.html) edits managed panels, labels, buttons, progress, sliders, checkboxes, text input, scrolling and dialogs. Start with [templates](../tools/editor/ui-templates.mjs). Use bounds, anchors, reference sizes, focus order, modal state, labels, commands, fonts, color and nine-slice frames. `validateManagedUILayout`, `resolveManagedUIBounds` and `mountManagedUI` support checked layout, reflow and disposal. | Test hover, pressed, disabled, selected, controller focus and accessible labels at phone and desktop sizes. Compose radio/segment/tab groups and contextual notifications with game commands. `mountChoiceView` and `bindPointerDrag` are DOM helpers. They do not supply GPU dropdowns, virtual grids, swipeable paging or insertion previews. No verified GPU widget suite for these, reusable theme editor or managed panel animation timeline. Keep fan, stack, radial layout and game-specific control state with the game. |
| Sound | [Audio Studio](../tools/editor/audio-studio.js) stores managed roles, volume, bus, looping, music crossfade and spatial settings with preview. Use `SoundMixer` buses, `playMusic`, `crossfadeMusic`, `audioTime`, `schedule` and stopping APIs for cues and track changes. | Whole-source looping and track crossfade differ from sample-indexed intro/loop edges and seam crossfades. Preserve `BattleMusic.ts` and its prepared-buffer lifecycle. Engine owns reusable loop playback, timed fades, cancellation and mobile suspend/resume. IDE needs a verified metadata contract before waveform marker editing and region audition. Test cue timing, discontinuities, memory after repeated transitions and gesture recovery. |
| Startup | `Game.mount`, `launch`, `LoadingOptions` and `LoadRequest` provide controls for branding, timeout, concurrency, progress, cancellation and retry. Reuse delivery checks and the game shell where enabled. | `arena/src/main.ts` opts out of the shell. Keep its visibility guard and resize policy. A retry does not guarantee byte-range resumption or a hidden-tab deadline pause. Test hidden startup, timeout/retry, focus, orientation, safe areas, fullscreen, audio unlock, WebGL restoration and GPU device loss on intended devices. |
| Release | Reuse ANIKRA `tools/check-version.mjs` for SemVer, prerelease and package/lock equality. Retain project checks, revision review, independent builds, project Husky/lint/type/unit gates and explicit trial vs distribution builds. [Release checks](../tools/editor/release-check.mjs) reject common development paths and references. | No verified IDE transaction for repository-wide bumps, prior-version checks, changelog or hook installation. Keep game release independent of schema, IDE and engine. Review distribution inventory, credentials, environment, development flags and network traffic. File filters do not prove absence of secrets. All Git release actions need explicit approval. |
| Diagnostics | Use Play profiler and [game analysis](GAME-ANALYSIS.md) including MCP `analyze_game`, benchmark, compare, audit and preset evidence. Report frame distributions, available CPU/GPU samples, draws, triangles, texture and geometry counts. | Instrument full-size transfers, allocations, active contexts, timers, render targets, material changes, shader compile, UI layout, input latency and heap drift separately. Counts do not establish GPU duration or memory. Keep hardware work local. |

## Adoption gates

1. Preserve the current exact pin and private fixtures. On a disposable copy verify the lock, project check and distribution build. Test a candidate separately, inspect dependency and generated-code diffs, and avoid regenerating authored game code. Read the capability brief in the installed package before selecting APIs.
2. Move one compatible HUD element at a time. Retain input, logical dimensions, asset ownership and the existing game clock. Compare identical static and changed content and invalidation before broader adoption.
3. Require one visible canvas, one live GPU context, zero repeated full-frame uploads, no lost controls and visual parity during gameplay. Compare warmed frame, submission, GPU times and memory on matched hardware. Repeat with Circus and a 3D game. Freeze migration on any regression. Restore the prior presenter, manifests and lockfile together. No in-place upgrade is recommended from the partial evidence.
