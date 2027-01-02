# Maverick IDE 0.19.0 source lock

31 December 2026 · Owner approved a [source-only release](RELEASE-0.19.0.md) of the working tree based on `2d3ae82`, including the [consumer fixes](OPEN-ISSUES.md). The earlier measurements below retain their original revisions. All remaining acceptance in the table belongs to [0.20.0](ROADMAP.md#0200-qualification). [0.18.0](RELEASE-0.18.0.md) is the rollback source.

## Lock checklist

The adjacent verification.json records completion for the exact ZIP. Require matching source inventory and SHA-256, private 0.19.0 manifests, a clean locked install, all portable and local graphics commands, independent starter playback, the [SDLC audit](audits/SDLC.md) and test resource cleanup. No automatic game migration. Owner retains commit, push, hosted CI review and publication. An earlier hosted result cannot attest this working tree.

## Milestone status

| Scope | Evidence | Remaining acceptance |
| --- | --- | --- |
| X1 | The Projects hub and MCP share [desktop targets](../tools/desktop-electron/README.md) and the checked delivery service. Existing web ZIP, mobile web and browser-backed launcher options remain. Explicit bundled builds require the matching host. | Verify Linux x64, Debian and native macOS .app builds on their respective hosts. |
| X2 | Stage a reviewed build outside the game. Verify the web digest, versioned Electron cache, embedded files and final project revision before moving the result. The isolated renderer checks resource hashes. The receipt identifies storage, runtime, licenses, dependencies and rollback. | Review distribution rights, executable signing, macOS notarization, fuse settings, sandbox compatibility and disconnected hosts. |
| X3 / CF-Desktop-01 | Cat Fighters 0.1.0 is now managed. A private schema 4 copy kept Maverick 1.2.1. MCP checked revision `47a3c16d8e2f992e23a7ab07bd45eb1d3c25f02d27757d0a2a2b2566d0765665`, moved the training spawn and restored exact bytes. All 22 embedded files matched build `fd503d4ac7770df2e898b6194f4d73744295170357d5651fa1e001e03fc8464a`. Windows folder installation passed, refused overwrite and preserved installed bytes after a deliberately corrupted update. | Two isolated profile runs passed on the later v3 snapshot. Retest the exact candidate on a clean signed-in desktop. Keep the 0.18 prototype match and relaunch evidence separate. No Linux or macOS launch has been qualified here. |
| Performance | [Archived Signal Run measurements](PERFORMANCE-019.md) cover the preserved player and compare analyzer versions. | Qualify minimum and recommended ratings on actual supported hardware. Do not generalize one host's measurements. |
| Shared XR / M11.6 | [Published package review](XR-019.md) and [physical test record](ROOM-XR.md). Owner confirmed gameplay on the hosted demo. | Repeat the device checklist on the new 1.3.1 build after deployment, including controller recovery and checkpoint three. |
| CIN-MOTION-01 / CF-IDE-02 | [Manual and device cast evidence](MOTION-019.md). Avatarium owns rig and clip exports, Maverick owns motion sampling and Cinemo owns direction. IDE owns import, project checks, saved Room and independent game verification. | The reviewed actor lacks the complete matched walk, grip, wave and signed joint ranges. Require approved exports and matching saved/reopened timeline evidence before physical or artistic acceptance. |

## Engine adoption

The approved npm pin is `@morvillestudios/maverick@1.3.1` for the IDE, new games, Management, Circus and Kung Fu. One Three.js 0.180.0 installation remains. The IDE uses the project's APIs for existing games. A reviewed migration targets a separate folder with the same dependency graph. It leaves custom tools and the original folder intact. Older VR projects retain their generated adapter until explicitly migrated. New projects use shared XR and ordinary named imports without changing class annotations. Keep offline mark packaging.

R13-23 and R13-24 now use real painted terrain snapshots. The Room Studio checks the current game's ability to capture terrain. A legacy failure disables that checkpoint and explains why. The regression compares a contested reservation replay for 600 ticks, including a queued actor and a moving actor, and rejects a mismatched collision mode without changing live state. [Shared slot checks](SAVES-019.md) cover R13-25 without changing existing synchronous menus.

For rollback, retain the previous IDE tree and lockfile together, run its clean install and reopen a backup of the original game with its own package lock, generated tools and matching player data. Keep old desktop packages separate. Steam remains scheduled for 0.20.0. External project management and production Cinemo integration remain parked.

## Patch 1.3.1

31 December 2026 · [Published package](https://www.npmjs.com/package/@morvillestudios/maverick/v/1.3.1) · [Producer handoff](https://github.com/Morville-Studios/maverick/blob/master/docs/HANDOFF-130.md) · [Measurements and limitations](https://github.com/Morville-Studios/maverick/blob/master/docs/benchmarks/patch131.md)

**Keep 1.3.1.** The first-save preview fix is in the IDE. The engine patch removes intermediate submissions while preserving evaluated poses and visible seek output. The [packaging follow-up](#bundle-verification) resolved the initial increase. No broad hair-quality or performance gain is established.

Final npm run verify:release passed serially on Node 22.12.0 and Edge 159, with offline npm cache, RAYON_NUM_THREADS and GOMAXPROCS set to 2. All 13 portable and nine local graphics commands passed, 158 units with zero skips, 11 Studio probes, 13 independent installations/builds and production playbacks, desktop and simulated XR, the 99-stage debugger and 600-step replay. Both client probes were enabled. Claude Code 2.1.197 discovered eight tools, Codex 0.167.2 discovered eight read-only and twelve write-enabled tools and the SDK exercised 29 tools and three workflows. No Vite size warning. This is local verification. Hosted CI and physical headset evidence remain separate.

Earlier runs exposed a wizard parity failure from the added producer-feedback paragraph. The regression now checks that addition independently and retains the original CLI digests. An MCP export type-check failure with no compiler diagnostic did not recur in the standalone MCP or final full run. Its cause is unconfirmed. Windows briefly locked a test Edge database and a temporary client plugin directory. Increased bounded Windows cleanup retries and confirmed no owned processes or temporary profiles remained. Success, failed assertion, cancellation and timeout cleanup passed. Private evidence under .artifacts/patch131 includes serial.log, mcp-final.log and hair-final.log. Retain it for release review.

**Package decision.** npm reported latest 1.3.1 under the existing name. Compared the IDE's locked 1.3.0, an isolated npm installation and the final lock. The MIT license, 16 export entries, Node range and sole runtime dependency Three.js 0.180.0 match. The installed /render3d declarations add evaluateOnly, /cinematic declares float32Blend and rendererVersion3D reports 1.3.1. The npm install audit found zero known vulnerabilities. The GitHub pages were inaccessible from the web tool. Used the read-only producer copies of [HANDOFF-130](https://github.com/Morville-Studios/maverick/blob/master/docs/HANDOFF-130.md), [AI-GUIDE](https://github.com/Morville-Studios/maverick/blob/master/docs/AI-GUIDE.md), [USAGE](https://github.com/Morville-Studios/maverick/blob/master/docs/USAGE.md), [MAVERICK-016](https://github.com/Morville-Studios/maverick/blob/master/docs/MAVERICK-016.md) and patch131, plus the npm package's actual declarations and AI guide. No separate long-term support guarantee verified. No source checkout is used by generated games.

Keeping 1.3.0 retains ordinary sampler draws. A custom animation sampler or renderer would add maintenance, risk different attachment and motion evaluation and break ownership. The published opt-in API retains the engine's single evaluation path. Restore the pre-patch IDE dependency, matching lockfile, wizard, fixtures and inspector together to roll back. Keep existing projects with their own locks. The explicit migration review for 1.3.0 checks the installed graph and writes only to a separate empty destination after confirmation.

**R13-02 / R13-04 · IDE consumer evidence.** Room Studio's paused-frame inspector delegates intermediate poses to the open game's renderer. For known stable 1.3 patches starting at 1.3.1, it replaces only the sampled actor in the complete frame, checks ready status and immediately reads the pose. Older or unrecognized versions retain normal sampling. The actual draw report, final redraw even after errors, picking, visible timeline seeks and camera output still require real rendering. Inspection reports base simulation draws. Material, face and streamed-tier preview overrides are restored on display. The diagnostics-only evaluator currently samples once per actor. There is no new constraint solver, timing change or claim of faster simulation.

The two-actor browser test compares complete pose samples at six animation times in reverse order, including transitions. It requires zero draws and triangles, then a normal visible capture within one display level. This is the automated pose path for local AI and developer checks. Scenario replay and MCP orchestration already use engine ticks, state and diagnostics without a skeletal viewport. CPU-only headless runs gain no pose renderer from this option. Keep those paths GPU-free. Authoring a visible timeline and film production remain with Cinemo. The game retains its existing loader, cast resolution, model hashes and animation ownership.

**R13-08 / R13-09 · capture decision.** Keep float32Blend out of gameplay and the IDE's general graphics preferences. The IDE has no production camera-bank capture settings editor. The opt-in setting applies to individual WebGL2 panels and adds about 79 MiB per four-sample 1080p buffer per the producer. It requires suitable float color, blending, filtering and multisampling. The local check prepares, draws and captures using the same settings, then returns to the default. Only the named unavailability error permits re-preparing default panels. Other errors propagate. Capture speed and device-wide compatibility remain unqualified.

**IDE-019-Preview · first-save failure.** On the synthetic Signal Run fixture, open Room Studio before public/room.json exists, import the two actors, save and visit the player on the same development server. Both installed versions showed a loading failure. On 1.3.1 the parser received the HTML fallback. Vite updates its public-file index from add/unlink events. The IDE ignored the new Room file. Removed that exclusion while retaining the private model directory exclusion and disabled HMR. The regression compares served JSON with the actual saved Room and launches the player before checking production. No game schema or engine change. Earlier passing production playback alone missed this failure.

**Reproducible portrait review.** A trusted Avatarium gameplay GLB (SHA-256 b52900efce6bedf0ef3ae71b5d1ed0f26cc134dd09ec9349ef59dffbd2e20424) from the v2 combat delivery stayed byte-identical in both exports. Use the reviewed manifest and member below with the npm CLI path provided in npm_execpath. Keep private frames under .artifacts through release review. No asset or sibling source is in the repository or required by CI.

~~~sh
npm run qa:portrait -- /review/v2/build/manifest.json ec7669ef0013340d548b69249380d344e5de995695724ca7eca08ee77a6e4ffb edf946b6-df26-47c1-ae77-a236285f804a
~~~

Tested the rear three-quarter view of combat at the same camera and light. The hair mass, separated tips and highlights were visible over the red garment in the paused and stepped Studio, running development preview and production export. Also reviewed default WebGPU playback on this machine. The character uses the gameplay material path. The shoulder and hair position varied with live playback. Those screenshots are visual checks only. On Edge 159 WebGL2, eight 432 × 432 captures at 24 Hz, spaced three frames apart, were compared against reverse and shuffled repeats within each mode. All 16 repeats matched exactly for 1.3.0 default, 1.3.1 default and 1.3.1 float32Blend. This verifies repeatability on this fixture. It cannot show an improvement over a perfect baseline, quantify motion quality or validate the producer's separate transparent Studio fringe case. No artist signoff or unsupported-device result is inferred. See private portrait-review-4nnmca, portrait-review-ZyZtHM and patch131/hair-final.log.

**Initial delivery cost before optimization.** Compared to the preceding 1.3.0 matrix below, the 1.3.1 Room starter has a 385648-byte largest file (unchanged), 1742580 total (+1489) and 526692 gzip (+531). The other twelve configurations each add 475 bytes to the largest file and total. Gzip increases by 157 to 167 bytes. Blank starter totals 888086 and 247942 gzip. No chunk threshold change. Only the root and engine entries changed in the IDE lockfile. The smaller number of intermediate draw submissions is an observed rendering change, with no inferred frame-rate benefit.


## Bundle verification

31 December 2026 · IDE-019-04 · Keep Maverick 1.3.1. The increase above was in the delivered renderer and related lazy code. The IDE can recover it at build time without an engine fork or removing features. Generated projects retain the public package, both rendering backends, the offline mark and the existing preload and media checks. Existing project files and pins stay untouched.

The generated Vite plugin enables [Rolldown constant inlining](https://rolldown.rs/reference/InputOptions.optimization), groups WebGLUtils with its core dependencies outside Room, and keeps the shared Backend base with its two lazy implementations. [Grouping](https://rolldown.rs/reference/OutputOptions.codeSplitting) alone changes file boundaries without reliably reducing transfer. Inlining can grow individual games. The first combined configuration still exceeded both Visual Game raw budgets by 1011 bytes. Trimming additional whitespace between complete static GLSL statements closed that gap. Preserve directive boundaries and engine material replacement text. Avoid a second minifier, an engine source rewrite or changing [Vite's warning limit](https://vite.dev/config/build-options). The obsolete 1.2.1-only class annotation workaround is gone.

Run `npm run verify:starters` locally with Node 22.12.0. The disposable games resolved Maverick 1.3.1, Three 0.180.0, Vite 8.4.6 and Rolldown 1.6.0. Each row gives bytes and the change against the matching published 1.3.0 build. Totals include lazy files. Gzip is summed per JS file. These are delivery measurements only. Visual Game has only 57 bytes of raw headroom. Recheck resolved tools before attributing any future increase to the engine.

| Start | Largest JS | Total JS | Gzip JS |
| --- | ---: | ---: | ---: |
| Room | 383594 (-2054) | 1739818 (-1273) | 525425 (-736) |
| Blank | 305767 (-3072) | 885343 (-2268) | 247085 (-692) |
| Blank title | 305767 (-3072) | 886196 (-2268) | 247312 (-692) |
| Starter | 305767 (-3072) | 886198 (-2268) | 247453 (-693) |
| Starter title | 305767 (-3072) | 887051 (-2268) | 247671 (-693) |
| Platformer | 305767 (-3072) | 886631 (-2268) | 247583 (-691) |
| Platformer title | 305767 (-3072) | 887484 (-2268) | 247770 (-690) |
| Top-down | 305767 (-3072) | 886687 (-2268) | 247601 (-690) |
| Top-down title | 305767 (-3072) | 887540 (-2268) | 247795 (-690) |
| Isometric | 306015 (-3072) | 907803 (-2268) | 253984 (-705) |
| Isometric title | 306015 (-3072) | 908656 (-2268) | 254188 (-704) |
| Visual Game | 305767 (-3072) | 961712 (-57) | 265962 (-671) |
| Visual Game title | 305767 (-3072) | 961710 (-57) | 265964 (-671) |

The 127 installed Three shader files retained matching tokens in a local comparison. The private portrait probe repeated all 16 comparisons exactly in each 1.3.1 precision mode. Studio, preview and exported captures showed hair intact at the observed poses. Live captures are at different animation phases and do not establish pixel equality across targets. See the [audit](audits/SDLC.md) for controls and limits.

The serial `npm run verify:release` rerun passed 13 portable and 9 graphics commands on the working tree based on 42acf50. SHA-256 of sorted, present, non-Markdown Git and non-ignored input paths and bytes, each NUL terminated, was `b73f0191fc2a8482be3c3964cd41247621381b0b73ee700623cbe214779225f8`. All 27 measurements (13 portable, 13 playback and one additional Room) matched the rows above without a Vite size warning. Room submitted WebGPU frames, selected WebGL2 when requested and recovered with WebGPU unavailable. Existing project reopen and explicit migration tests passed. Physical headset retesting remains separate.

Roll back the generated build plugin and matching template tests together if a rendering issue appears. Rebuild a disposable game and compare the same fixture before changing any existing project. No engine-side fix requested for this delivery regression.

## Original 1.3.0 verification result

**Keep 1.3.0.** Shared XR, painted terrain restoration and the [two-tab menu](SAVES-019.md) passed. Total and compressed JS shrank across the matrix. All 13 starters built and played without the editor, MCP or a partner checkout. Existing 1.2.1 Cat Fighters retained its own lock. No measured runtime speedup is claimed. The [performance report](PERFORMANCE-019.md) covers an older preserved player, including 45 timed samples, five controls and a separate 15-minute run.

Windows x64, Edge 159.0.4402.78, Node 22.12.0, npm 10.9.0. The final npm run verify:release passed 13 portable and nine local commands, including lint, targeted type checks, 156 unit tests with no skips, three pilot games, 29 MCP tools, three workflows, Claude and Codex discovery, the 99-stage replay and 11 Studio probes. The hook passed 11 fast tests. Root and desktop tool audits reported zero known vulnerabilities. Local evidence in .artifacts/qa019 includes release-final.log, consumer-final.log, native-final.log and delivery-final.log. Keep these private logs and the performance captures for owner review through release.

The Cat Fighters playtest and package had the same web ZIP digest 0c2937eeb2c35e00b2914b9b50ceb4bc2fc91797e23f011f6ce98f4bc8bb6afa. The receipt's separate build ID identifies the ordered web inventory. Use npm run qa:desktop with the authorized game path and npm run qa:relaunch for the [separate native probes](../tools/desktop-electron/README.md#local-qa). A synthetic Windows WebGL2 game started without launcher arguments from the installed folder. It rendered the expected pixel and retained a counter through five normal launches covering update, rollback, folder removal and reinstall. The real Cat Fighters profile already existed and was left untouched. Native match acceptance on this exact build requires a clean account or machine.

## CF-Desktop-01 Windows follow-up, 2026-12-30

Cat Fighters 0.1.0 stayed on 1.2.1. The managed training revision above stayed constant while the consumer changed its game and actor data. Compare the web digest and ordered inventory as well as the managed revision. Preserve earlier results separately.

On Windows x64, the private probe bundled the same 22 web files under a random disposable app ID to protect the existing profile. It checked the consumer's tools/qa-desktop.ps1 SHA-256 08bdf9c9a6b67bb9772053ec0c34ab5f3e2668875cb92f0c4995b0df4956079b before substituting that ID in a copy. Start normally, select Celia, fight, block, rematch, enable overlays, exit, relaunch and check the overlay, dash and special. Keep the original ID for the separate installer tests.

For ZIP 6c100410249cf5ad1268ceb0762974ddaece9bc3a9b5dac5415e3afce723b955, inventory a06bd0f6ea4ee44cdaa45a2a0fc5456fc3cbed366fdd0631fb4bbe301a121560, selection timed out after Fight at 18:46. In diagnostics the CPU won 100 to 0 while automation awaited a block after repeated focus losses. A normal retry showed a block at 100 each, KO, rematch and restored overlays, with two zero exits and no sampled TCP sockets. The private driver then incorrectly counted its own isolation folder as installer residue. Include that folder in the expected set and keep checking for unexpected residue. Focus sensitivity remains open for IDE QA and the game owner to isolate on an uninterrupted desktop. No engine cause established.

The next snapshot required deliveries/lagoon-v3/build/manifest.json. The old QA copy omitted it and failed test 25 of 37. The IDE consumer probe now includes the named v3 deliveries when present and keeps the game's integrity checks. Repeat npm run qa:desktop against a trusted snapshot. For release repeat normal launches with the original identity on a clean, disconnected host. Sampled sockets and still frames cannot certify offline operation or continuous motion.

**Initial v3 snapshot runs, native automation failed before the matched retest below.** ZIP aca58a58ac0c8e8e5722129364bd0560a9f44ac988cde10a77d6d29fd3bb9971 and inventory dcc39eea08666447bd6c84bfa109747d2a6e35300979ed3d44dd4f0e71e2863f matched across four independent copies. The repository command passed consumer tests, managed inverse, web playtest, all 22 files, install, overwrite refusal and damaged update preservation (consumer-v3.log). Lint passed again after the fixture change.

The extra native probe reached block and rematch twice. At 19:00 and again at 19:04 with no concurrent QA, the second launch missed Hundred Lightning Kicks after R, held A and K. Windows accessibility reported the arena with both at 100 but the first timeout capture still showed fighter selection. At 19:07 the consumer's diagnostic mode timed out waiting for Neutral after blocking on launch one. See private windows-retry3.log, windows-serial.log and windows-v3diag.log under .artifacts/qa019. No test processes, profiles or temporary game copies remained. Keep the last working build available. Repeat on a foreground, unoccluded desktop with the same hashes and compare physical inputs against the automated sequence before assigning a runtime defect. Require both launches, visible moves, retained overlays and clean exits. The older successful match does not close this gate.

### CF-Desktop-01 matched retest at 19:10 and 19:13

**Two fresh profiles passed on the same v3 snapshot.** Both ordinary launches per profile used the identical ZIP and inventory above. No diagnostic switches, game code changes or shell changes. The disposable native probe added readiness assertions to the private QA script. The producer script and original player profile remain untouched.

Reproduce with the pinned script hash above on a disposable copy. The player label is created by go before the simulation updates. In src/main.js, updateHud populates the initially empty block direction during the running fight loop. In the test driver, immediately after the first / P1 check inside the launch loop, require the initial direction. On launch two also require the restored Neutral legend before reset. After **each** R reset, including resume paths, require the direction again before sending the existing inputs. Keep the original 65-second timeout and all assertions.

~~~powershell
Wait-GameUI '/ P1'
Wait-GameUI '← / ↙'
if ($i -eq 2) { Wait-GameUI 'Neutral' }
# In each reset sequence
Send-GameKey 82 65
Wait-GameUI '← / ↙'
~~~

The original two relaunch timeouts became two passes. Both runs verified a block, knockout and rematch, overlay retention, Hundred Lightning Kicks, dash, overwrite rejection and failed-update preservation. All four exits returned zero with no TCP sockets sampled. The first retest's lightning frame showed the move, raised leg and retained overlays. One and seven focus recoveries respectively still occurred. These results support a test timing issue. They do not establish its sole cause or qualify continuous animation. The game QA owner can adopt the readiness assertions after retest. Keep the original-identity, disconnected host and signing checks open.

Private evidence under .artifacts/qa019 includes windows-ready.log and windows-ready2.log and their profile-specific frames and windows.json. Post-run process, temporary copy and profile checks were empty. Retain only the QA evidence for release review.

## Published package comparison

Bytes from the 13 matched independent installs and production builds. Parentheses show 1.3.0 minus 1.2.1. Both runs use Node 22.12.0, the same starter budgets and the same gzip measurement for each JS file. The largest Room chunk stayed flat. The largest 2D chunks grew 26 bytes each. Every total and gzip size decreased. These are delivery measurements, not evidence of higher frame rates.

| Game and entry | Largest JS | Total JS | Gzip |
| --- | ---: | ---: | ---: |
| room starter | 385648 (0) | 1741091 (-60330) | 526161 (-13552) |
| blank starter | 308839 (+26) | 887611 (-60000) | 247777 (-13091) |
| blank title | 308839 (+26) | 888464 (-60000) | 248004 (-13091) |
| starter starter | 308839 (+26) | 888466 (-60006) | 248146 (-13090) |
| starter title | 308839 (+26) | 889319 (-60006) | 248364 (-13091) |
| platformer starter | 308839 (+26) | 888899 (-59535) | 248274 (-12947) |
| platformer title | 308839 (+26) | 889752 (-59535) | 248460 (-12948) |
| top-down starter | 308839 (+26) | 888955 (-59535) | 248291 (-12949) |
| top-down title | 308839 (+26) | 889808 (-59535) | 248485 (-12949) |
| isometric starter | 309087 (+26) | 910071 (-61592) | 254689 (-13454) |
| isometric title | 309087 (+26) | 910924 (-61592) | 254892 (-13454) |
| visual-game starter | 308839 (+26) | 961769 (-33309) | 266633 (-5786) |
| visual-game title | 308839 (+26) | 961767 (-33309) | 266635 (-5786) |
