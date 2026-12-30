# Maverick 1.2.1 in Maverick IDE 0.18.0

**Decision on 29 December 2026 — keep 1.2.1.** New projects get engine-owned input replay, checkpoints, analysis and recovery. Existing games retain their package, lockfile, tools and storage until their owner requests a migration. Independent playback and measured bundle sizes support the upgrade. We have no matched sustained frame-rate, power, GPU-time or memory improvement to claim.

## Package review

The installed baseline was [1.1.0](MAVERICK-1.1.md). The [npm release](https://www.npmjs.com/package/@morvillestudios/maverick/v/1.2.1) was tagged latest, with no deprecation. The [maintainer changelog](https://github.com/Morville-Studios/maverick/blob/master/CHANGELOG.md) identifies 1.2.0 as published under 1.2.1 and 1.3.0 as development. The [handoff](https://github.com/Morville-Studios/maverick/blob/master/docs/HANDOFF-120.md) uses the historical numbering. Resolve APIs from each installed game's declarations. The package includes AI-GUIDE.md and does not ship every upstream handoff file.

The MIT license, Three.js 0.180.0 and Node range `^20.19.0 || >=22.12.0` are unchanged. The new checker and analysis and compatibility subpaths ship in the same package. The lockfile matches the registry integrity. No new dependency was needed. npm audit reported zero known vulnerabilities. The [public advisory feed](https://github.com/Morville-Studios/maverick/security/advisories) returned no entries. The [issue tracker](https://github.com/Morville-Studios/maverick/issues) and [releases](https://github.com/Morville-Studios/maverick/releases) provided no separate successor or support commitment. A formal support lifetime remains unverified. Treat all local games, benchmarks and executable scene modules as trusted code only.

Keeping 1.1.0 preserves old bindings but leaves the new checker, scoped diagnostics and restore contracts unavailable. A separate profiler can supply evidence but cannot establish Maverick grades. Another replay, save store or renderer in the IDE would create incompatible state and additional maintenance. The published engine remains the authority. The IDE owns orchestration, review, editing and presentation. MCP server and client dependencies remain in the IDE.

## Upgrade and rollback

The IDE, wizard data, generated instructions and Circus, Kung Fu and Management fixtures use exact 1.2.1 pins. In Projects, close the trusted game and review its migration. A matching npm lock v3 and an unchanged dependency graph are required for the built-in 1.0.0 or 1.1.0 migration. The additional published executable is expected. Confirm the displayed project ID and target in a separate empty destination. The migration changes the package and lockfile in that copy. Review any custom tools against a fresh starter. They are preserved, so the copy does not acquire every new template feature automatically.

In the copy run `npm ci`, `npm test`, `npm run build` and check normal play, save compatibility and graphics recovery. A disposable installed 1.1.0 Blank game retained its original source digest through review and migration. Its separate upgraded copy passed a clean offline install, tests and build. The old Room fixture opened with unavailable features hidden. Earlier pins retain legacy replay. Both migration source versions have approval and copy tests.

For rollback, reopen the untouched prior project in its original browser profile and origin. Keep a backup of saves and use the matching game and asset revision. For an IDE rollback restore the prior IDE source, template and lockfile together and run `npm ci` in that checkout. A pin-only downgrade can leave references to unavailable exports. Never overwrite later user edits with an old generated project.

## Runtime ownership and redundancy review

| Area | Change and evidence |
| --- | --- |
| [Scenario debugger](SCENARIO-REPLAY-121.md) | Modern runs use InputManager, captureInputFrame, Game.beginReplay and FixedReplay.verify. The manually constructed action frame remains only for legacy games. RuntimeDiagnostics.beginTick and session.last supply tick and failure evidence. The IDE bounds traces and controls cancellation. Dense replay found an injected mismatch at tick 137, restored 136 and resumed ordinary play. |
| [Game analysis](GAME-ANALYSIS.md) | Projects and the execute-scoped MCP tool run the game's own benchmark, limits, compare and audit commands. Paired benchmarkGame runs feed draftGameRequirements. compareGameRequirements identifies changed profiles. inspectScenery3D checks eligibility. Audit findings identify allocation and runtime duplication candidates for review only. No local scorer or automated game rewrite. |
| [Room Studio](ROOM-1.2.md) | Native snapshots replace reconstruction for restoring flat Room state. Script state is captured separately. prepareRoom shares indexed models. Each actor retains its own pose and authored choices. Character preparation, previewBudgets and scoped facialTrack3D use the game package. A 600-tick restore matched uninterrupted play. Three actors used two models. A local mesh blink preview reported two writers. Existing stream manifests retain their verified engine-backed binding path. |
| [Graphics](https://github.com/Morville-Studios/maverick/blob/master/docs/adr/0071-shell-preferences.md) | Removed the generated localStorage parser, render-scale selector lookup and synthetic change event. initialResolution supplies the authored default to the shell. Room reads readGamePreferences before setup. Engine validation, reset and persistence own player choices. |
| [Concurrent saves](https://github.com/Morville-Studios/maverick/blob/master/docs/CONCURRENT-SAVES.md) | The Engine guide includes openSaveSession. Two sessions proved stale writes and deletes cannot replace newer progress. The existing synchronous save menu stays on its own slots. Keep the observed revision paired with the loaded state. A conflict requires reconciliation. Never silently fork a second store or move editor data into saves. |
| [Fixed work](https://github.com/Morville-Studios/maverick/blob/master/docs/FIXED-WORK.md) | The optional FixedCadence example schedules cosmetic work only. Across 600 ticks, protected work ran 600 times and quarter-rate detail 150 times, including after reset. This measures calls, not elapsed time. No game logic, playback or collision clock was throttled. |

## Recoverable startup

With production repair enabled, the generator emits `src/game/Startup.ts`, a build entry `startup.js` and a versioned startup manifest. Normal browser loads still use online repair. A separately available trusted launcher can import the generated adapter, call `startup(versionUrl, checkpoint)`, then call `open()` to read the last committed installation or install the first one. Supply a checkpoint that confirms progress is safe for the requested version. Publish version.json last and change the compatibility marker when save compatibility changes.

Use only the returned revision's file map for a launch. Stop on a missing file. Never mix that map with newer network scripts. Include any game-specific first-scene resources when extending the generated manifest. The stable launcher and its dependencies must remain available independently. The helper does not register a service worker or promise an offline website. Use `install(signal)` for an explicit update, `current()` after interruption, `rollback(signal)` for an approved reversal, and `dispose()` at shutdown. The [engine revision contract](https://github.com/Morville-Studios/maverick/blob/master/docs/GAME-REVISIONS.md) owns verification, IndexedDB activation and rollback. A corrupt startup and a declined checkpoint preserved the previous installation. Activation, offline rollback and reopen passed in Edge.

## Size comparison

The two runs used Vite 8.4.6 in every generated game. JavaScript totals include lazy chunks. Gzip sums separately compressed files. Sizes exclude images and other assets. The first unoptimized 1.2.1 builds exceeded the existing budgets. Blank's engine chunk reached 370,263 bytes and Room totaled 2,049,448 JS bytes. No limit was raised. The generated Vite build now marks the 81 audited no-argument TypeScript class factories as pure for the exact 1.2.1 ESM SHA-256 only. Each defines local constructors and methods. This lets the existing bundler discard unused classes without editing installed files. Referenced classes, other versions and game code retain normal bundler behavior. See [Rolldown tree shaking](https://rolldown.rs/reference/InputOptions.treeshake). The size improvement includes this packaging change.

Bytes for 1.2.1 with the change from 1.1.0 in parentheses

| Template and entry | Largest JS | Total JS | Gzip JS |
| --- | ---: | ---: | ---: |
| room starter | 385,648 (0) | 1,801,404 (-211,391) | 539,709 (-59,267) |
| blank starter | 308,813 (-42,852) | 947,611 (-123,798) | 260,868 (-36,335) |
| blank title | 308,813 (-42,852) | 948,464 (-123,798) | 261,095 (-36,334) |
| starter starter | 308,813 (-42,864) | 948,472 (-123,797) | 261,236 (-36,339) |
| starter title | 308,813 (-42,864) | 949,325 (-123,797) | 261,455 (-36,337) |
| platformer starter | 308,813 (-42,880) | 948,434 (-123,796) | 261,221 (-36,344) |
| platformer title | 308,813 (-42,880) | 949,287 (-123,796) | 261,408 (-36,343) |
| top-down starter | 308,813 (-42,880) | 948,490 (-123,796) | 261,240 (-36,342) |
| top-down title | 308,813 (-42,880) | 949,343 (-123,796) | 261,434 (-36,342) |
| isometric starter | 309,061 (-42,613) | 971,663 (-103,930) | 268,143 (-30,577) |
| isometric title | 309,061 (-42,613) | 972,516 (-103,930) | 268,346 (-30,577) |
| visual-game starter | 308,813 (-45,553) | 995,078 (-97,407) | 272,419 (-29,233) |
| visual-game title | 308,813 (-45,553) | 995,076 (-97,407) | 272,421 (-29,232) |

## Verification record

All 15 IDE CI workflows passed locally on Windows with Node 22.12.0 after corrections. This covers 131 unit tests with zero skips, the five IDE journeys, ten Studio checks, three game pilots, Room, player services, workspace, delivery, MCP, Room starter and all 13 independent starter paths. The MCP client exercised all 29 tools and three skill workflows. All eight analysis operations ran through the hub and the local SDK client. Game lockfiles contained no MCP packages. The browser runs served production outputs without IDE endpoints. Tests included graphics recovery, save conflict and corruption checks, controller simulation and a Windows portable relaunch.

The first run exposed the bundle regressions above, a Vite output field absent from some chunks, a copied Room storage key and stale UI and MCP test expectations. The final runs cover the new settings key, optional startup dependencies, the additional typed examples and successful analysis invocation. These are local checks. No hosted CI, public deployment or physical headset result is implied.

## Remaining engine requests

See the [consumer review](#consumer-review) for assigned engine IDs, candidate responses and release retests.

- Expose tree-shakeable public class exports or publisher annotations so the hash-specific packaging optimization can retire. Recheck the same starter budgets on the next publication.
- Extend snapshot coverage to painted landscapes and traffic reservations. The current Room contract rejects them. Keep game-specific state and callbacks with the game.
- Provide a supported asynchronous save-menu binding for revision-aware sessions before moving synchronous menus. Preserve existing slots and migration consent.
- Keep calibrated hardware runs separate from debugger telemetry. A real 60-frame presentation sample lacked complete CPU, GPU, memory and scene counters. The checker marked it incomplete. Controlled fixtures validate reporting paths only. Sustained device qualification, physical headset behavior and deployed launcher recovery require target-specific evidence.

## Consumer review

**30 December 2026 · Maverick IDE 0.18.0.** The [npm registry](https://registry.npmjs.org/@morvillestudios%2fmaverick/latest) returned `@morvillestudios/maverick@1.2.1`. Its SHA-512 integrity matched both the IDE lockfile and the [isolated verification extraction](STABILIZATION-018.md#local-verification-snapshot). Both resolved their own installations. Avatarium 0.14.0-rc.1 and Cinemo 0.3.0 also had 1.2.1 installed. Their own handoffs govern their adoption decisions. The read-only engine checkout identifies 1.3.0 as a candidate. Its [handoff](https://github.com/Morville-Studios/maverick/blob/master/docs/HANDOFF-130.md) and [MAV-164 feedback index](https://github.com/Morville-Studios/maverick/blob/master/docs/engineering/tasks/MAV-164.md) describe producer work. **No published upgrade was available.** Preserve 1.2.1 and existing game pins. No 1.3.0 IDE adoption or speed improvement is claimed.

The matched public API probe found `prepareRoom`, `createRoomSimulation` and `facialTrack3D` under `/production`. The Room player template delegates loading and simulation there. Room preview uses the engine track and reports mesh writers. The IDE edits settings and presents diagnostics. It does not author rig constraints or direct film performances. The root exports `createSaveMenu` and `openSaveSession` separately. Neither installation supplies `createSessionSaveMenu`, `/cinematic`’s `rendererVersion3D` or the two managed XR functions below.

Read Avatarium’s `docs/MAVERICK-REQUEST.md`, `docs/MAVERICK-121.md` and `docs/MOTION-EXCHANGE.md` alongside Cinemo’s `MAVERICK-HANDOFF.md`, `AVATARIUM-HANDOFF.md` and `PERFORMANCE-REUSE.md`. Keep preparation opt-in given Avatarium’s mixed warm p95 measurements. Preserve mesh-specific bindings and surface conflicting writers. Refer clip ownership to R13-21 and Cinemo’s coverage case to R13-08 / CF12-02. Neither establishes an IDE asset defect. Use [CIN-MOTION-01](ROADMAP.md#cin-motion-01) for the matched consumer check.

### IDE requests acknowledged in MAV-164

Maverick owns each runtime change below. IDE owns generated-project verification. Severity describes the consequence of a failed retest for the affected feature. Use disposable, locally generated starters and synthetic records from the linked checks. Do not migrate a player’s only copy.

| Engine ID | 1.2.1 observation and impact | Reproduction, expected candidate behavior and fallback |
| --- | --- | --- |
| R13-06 / R13-15 | Qualification gate. [The 60-frame capture](GAME-ANALYSIS.md) lacked required counters. No grade was issued. | Run `npm run verify:workspace` and `npm run verify:player`. Omit counters, restore invalid preferences and compare simulation with cosmetic work toggled. Require an incomplete report, safe defaults and identical game state. Keep shell preferences and withhold unsupported ratings. |
| R13-13 | Managed XR adoption gate. Two of four functions present. [Simulated recovery](ROOM-XR.md) passed using the adapter. | Generate VR Room with all four exports including `supportsVR3D` and `startXRSession3D`. Run `npm run verify:room` without the legacy loop. Require visible entry, stereo overlays, denial and stall recovery and checkpoint three after re-entry. Repeat on PICO 4. Retain the adapter on older pins. |
| R13-19 / R13-22 | Packaging gate. [13 production games played](STABILIZATION-018.md#local-verification-snapshot) with the scoped optimization. | Run `npm run verify:starters` without the patch on the candidate. Compare each largest chunk, total and gzip to the same generated baseline. Verify installed and running renderer identity, ordinary Play, replay and [launcher rollback](#recoverable-startup). Restore the original build, lock and scoped optimization on regression. |
| R13-23 / R13-24 | Restore gate. [Snapshot v1](ROOM-1.2.md) excludes painted terrain and contested reservations. | In separate Rooms paint terrain and contend for one reservation with two actors. Capture at a fixed tick, advance 600 ticks, restore against the same definition and collision mode and repeat identical inputs. Require identical terrain, owner and state traces. Reject mismatches without changing the original snapshot. Keep unsupported controls disabled on old readers. |
| R13-25 | Save integrity gate. Synchronous menus and concurrent sessions are separate. [Stale writes and deletes were rejected](SAVE-VERIFICATION-018.md). | Open one synthetic slot in two tabs. Save in A then attempt stale save and delete in B through the candidate session menu. Require conflict reporting, unchanged A bytes and successful reopen after reload. Run `npm run verify:player`. Retain the synchronous menu and backed-up slots until explicit migration. |

At each milestone refresh published package identity, official release and migration guidance, support and security evidence before a dependency decision. For an authorized comparison use two isolated copies with identical assets, settings, toolchain and starting saves. Change only the engine and required lock entries, then test any workaround removal separately. Include a preserved older game and an explicitly migrated copy. Record host, exact versions, public imports, fixture rights and digest, steps, expected and observed outputs, visual evidence and numbers under the stable ID. Link producer acknowledgement, disposition and installed-release retest. Record the IDE verdict and rollback before retiring a fallback. Keep absent observations pending. Do not import partner source or treat producer-only tests as consumer acceptance.
