# Maverick IDE roadmap — AI-first game creation workspace

The source baseline is [Maverick IDE 0.18.0](RELEASE-0.18.0.md) with Maverick 1.2.1. IDE and engine versions advance independently. Reconcile the [IDE specification](SPEC-MAVERICK-IDE.md), [delivery gates](engineering/IDE-DELIVERY.md), [MCP/skills architecture](AI-MCP-SKILLS.md) and [competitive review](AI-GAME-WORKFLOW-COMPETITORS.md). Historical AC1–9 evidence retains its original scope.

## Maverick 1.2.1 integration

The [upgrade report](MAVERICK-1.2.md) covers the published 1.2.1 dependency and wizard, [replay and MCP](SCENARIO-REPLAY-121.md), [measured requirements and audits](GAME-ANALYSIS.md), [Room editing](ROOM-1.2.md), save conflicts and startup recovery. Existing projects retain their pins until an explicit migration to a separate folder. Continue collecting qualified gameplay measurements and worn headset evidence.

## Next roadmap

| Release | Scope |
| --- | --- |
| [0.18.0](#0180-stabilization) | Locked source release · stabilization, compatibility and audit corrections |
| [0.19.0](#0190-cross-platform-desktop-delivery) | [Four carryovers](#0190-carryover), X1–X3 · Cross-platform desktop delivery and installers with [consumer validation](#consumer-validation) |
| [0.20.0](#0200-steam-delivery-and-steamworks) | ST1–ST3 · Steam export, Steamworks and Steam Deck |
| [Parked](#parked-integrations) | Project Manager Agent, Ultron, GitHub project synchronization and production Cinemo integration. No release assigned. |

### 0.18.0 stabilization

The owner locked the revised [0.18.0 source](RELEASE-0.18.0.md) on 30 December 2026. Preserve the 29 December ZIP and its separate verification record as historical evidence. The revised lock includes [test resource cleanup](STABILIZATION-018.md), [save migration and recovery](SAVE-VERIFICATION-018.md), the approved local microphone check, provisional desktop measurements and [audit fixes](audits/SDLC.md). Verify all 15 local workflows on a fresh extraction and use the checksum and verification record accompanying that ZIP.

Four acceptance checks moved to [0.19.0](#0190-carryover). None is a pass for 0.18.0.

## 0.18.0 source freeze

The [workspace guide](WORKSPACE-018.md) records the following outcomes from the 0.17.0 carryover. The desktop acceptance applies to the reviewed Signal Run Actions 13 pilot.

| Origin | Current state | Evidence and next step |
| --- | --- | --- |
| A3 and R1 · Creative approval | Accepted for the reviewed desktop pilot | Owner reported the pilot works. Studio and standalone automation cover navigation, camera, recovery and restart. Revisit on a changed build. |
| A3 · Distribution rights | Both reviewed character models confirmed | The owner confirmed first-party ownership of Avatarium output. Both exported character digests match. Preserve separate checks for other assets and uses. |
| M11.6 · Physical headset testing | Public HTTPS deployment verified 29 December 2026, worn session open | [Signal Run](https://maverick.morvillestudios.com/signal-run/) passed desktop and simulated controller play on the public site. Follow the [headset checklist](WORKSPACE-018.md#room-vr-and-physical-testing) on a worn PICO 4. The owner’s Town headset test is separate evidence. |

## 0.17.0 source freeze

The [workspace guide](WORKSPACE-017.md) retains the 16-check ledger. Fourteen items are implemented and two have deferred acceptance. M11.6 is a separate follow-up. See [local verification](LOCAL-VERIFICATION-017.md) for the private sample runs, independent skill check and device limits. The 0.16.0 carryover table remains a historical baseline.

## Maverick 1.1 adoption and follow-up

The [1.1 integration record](MAVERICK-1.1.md) preserves the historical baseline. The [1.2.1 report](MAVERICK-1.2.md) tracks the current npm pin. See the [Room VR rollout](ROOM-XR.md) for the shared XR manager publication gate. Keep runtime implementation in Maverick and game state in the game.

| Milestone | Available now | Next acceptance gate |
| --- | --- | --- |
| M11.1 · Project compatibility | 1.2.1 pin, project inventory and independent builds. Upgrade review covers package, lockfile and generated tool differences. | Keep migration explicit. Verify each custom game against its retained project tools. |
| M11.2 · Player services | Scene progress migrations through schema 3, checkpoint and hardcore policies, interrupted repair tests, concurrent save checks and flat Room snapshots | Validate each game's custom state against actual releases. Keep painted terrain gated until the engine supports it. |
| M11.3 · Character authoring | Checked portrait sidecars, texture binding and undo, per-view budgets, preparation and verified tier streaming | Compare close-ups and cold starts across recovery on production hardware. |
| M11.4 · Static scenery | Cell selection, eligibility, geometry and draw comparisons, optional worker, batching, disposal and undo in the [Room fixture](../tools/qa/scenery-fixture.mjs) | Measure memory and draw costs against each production scene before changing assets. |
| M11.5 · Interaction and cinematics | Grip, contact and camera inspection with the [moving door fixture](../tools/qa/interaction-fixture.mjs), actor playback and camera cuts | Check production handoffs against the real provider. Keep shot editing in Cinemo and pose authoring in Avatarium. |
| M11.6 · Performance evidence | Independent quality and resolution, opt-in PC Device Score, validated requirements | Record representative play and explicit headset evidence per profile. Label unmeasured configurations. The published checker and provisional drafts are integrated. Qualify results separately for each real target. |
| M11.7 · Agent workflows | Shared wizard validation, file digests, scoped creation, project analysis and checked edits | [Wizard parity checks](WORKSPACE-018.md#agent-and-human-project-creation) cover deployment paths, graphics and Room settings. Recheck when a wizard option changes. |

## Goal and architecture

Maverick IDE is an AI-first game creation workbench with full human authoring, inspection, debugging and control. A human can write and edit real TypeScript and visual rules; an external agent can operate the same workspace through documented typed MCP tools and skills. Neither must regenerate runtime capabilities already provided by the installed Maverick engine. Never make a finished game, Maverick engine, Avatarium or Cinemo depend on the IDE. No embedded paid model, mandatory third-party generator, engine fork, proprietary asset copying, or automatic publication. Existing manual Studios, project schemas, source, visual behaviors, compatibility and rollback remain. Scope player/game creator tools versus end-user gameplay; QA debug only works in local development or an explicitly authorized isolated test target.

## Phase P — Independent projects first

- P1 Project hub and workspace isolation. Launch IDE without an open game. Create a real project in an explicitly selected empty folder anywhere on a supported drive (e.g. IDE on D:, games in Documents on C:), and open any trusted compatible project folder. Use stable project IDs, manifest schema/version, pinned engine, normal source and assets, paths relative to project root; preserve explicit user selection. Do not require project copies inside the IDE repo or change global cwd for concurrent requests. Validate supported schema and roots, including spaces, non-ASCII, Windows cross-drive paths and unavailable folders. No install/execution without trusted project selection. Existing wizard/CLI remain one scaffold path.
- P2 Lifecycle. New, Open, Save, Save As (independent copy with project-ID and external asset/reference policy), Close, Rename, Backup/Restore, explicit Delete Project. Dirty/project-switch prompts, cancel and recovery must preserve unsaved work. Show canonical path and scope before delete; require explicit human confirmation, backup/trash where supported, never allow deletion of IDE/install/root or ungranted parent folders. Removing from Recents does not delete files. Save As and export choose independent destination, never silently overwrite. Build/test operations target the active project's exact directory. 
- P3 Recents. Record ten most recently opened/created projects, ordered newest first, across IDE restarts, deduplicated by canonical path and project ID where applicable. Display clear missing/moved/version mismatch states; relink or remove entry without touching project files. Settings are IDE-local and not bundled into games. Save, close and change project must stop or detach old preview/MCP sessions safely and prevent stale writes to another project.
- P4 Clean portable starter. Use current public Maverick runtime and existing headless generator/managed project validator, not sibling paths, old generated pins or stamped CI assumptions. Run documented fresh unstamped checkout wizard and CLI in two independent roots; inspect generated dependency before install. Author, save, close, reopen, build and export a small 2D/isometric game and a 3D game with browser proof. Current unsupported 3D workflow gaps must be named, not silently rewritten. A clean copy must install/build/run its game without IDE or MCP. Verify no source outside approved folder changed. Preserve previous tests and game examples.

## Phase A — A visible AI-first creation pipeline

- A1 Game creation plan/stage ledger. Starting with a user brief, capture target audience, platform, genre, art style, gameplay loop, constraints, expected controls, project plan and finite feature/QA checklist. Distinguish read-only Ask, Plan (reviewable decisions, no edits), and Act/Execute (approved scope, explicit budgets). Persist stage definitions, prerequisites, evidence, owner decisions, status (not started, active, needs review, approved, blocked), timestamps, engine/project revision and independent progress. User can pause/cancel, inspect, revise, lock a stage, rerun a failed stage without destroying accepted work, or use purely manual authoring. No black-box full game replacement.
- A2 Gray-box before art. Author level layout, scenes, camera, navigation and collisions using actual engine and inexpensive primitives, basic player input/behavior and complete playable core loop; preview from representative locations, record errors and demonstrate fun/functional loop before spending on polished asset generation. Reuse existing map/Room Studio, scenes, object definitions, behavior graph and TypeScript rather than duplicate. AI and human see the same project. Provide checkpoints for both 2D/isometric and 3D.
- A3 Style and asset pipeline. Keep approved visual bible/reference boards, consistent units/scale, candidate asset list and provenance/licensing (source, rights, revision, content hash, format, rig/material/LOD, tool/provider and cost if relevant). Humans may generate concept images with chosen independent tools; use Avatarium for editable actors/rigs/groom/animation, licensed asset libraries or approved asset tools for props. Generic imports can include GLB/glTF, sprite sheets, audio and existing supported formats; no replacement of character modeling by IDE. User approves asset generation/provider costs and imports; replace placeholders by stable IDs without invalidating logic. No automatic external upload, paywalled provider or copying sponsored creator's assets.
- A4 Human/AI co-authoring. Each stage exposes real authored data in the appropriate Studio, editor, code/files and Git-compatible folders. Human can edit game logic, visual rule graphs, code, map, UI, scenes, asset metadata and settings; AI must read existing public runtime APIs, installed declarations/skills and project context, preview proposed changes, preserve locks, comments, identity and compatibility. Support inspect/diff/undo/recover at checked bundle boundary. Do not overwrite manual edits: preview one transform with expectedFiles hashes, independently change same scene file without modifying project index, verify stale preview rejects and human's valid changes remain byte-identical; do not regenerate expected hashes behind preview, require explicit new preview and review. Review a disjoint concurrent change and clear conflict/recovery path. Use no second transaction model.
- A5 MCP and skills. Implement existing [AI-MCP-SKILLS](AI-MCP-SKILLS.md) over real checked services and headless tools: discover project/scene/assets/controls, create/review/apply checked batches, navigate/edit/inspect, playtest/screenshot/diagnostics, save/build/export. Maintain authoritative per-tool/skill inventory, safety/access scopes, versions, local usage receipts, deprecation/migration and explicit owner-approved sunset. Use official MCP schema and a verified compatible client, local opt-in scoped to trusted project, validate input/paths, bound time/query/batch, avoid arbitrary shell access and no implicit remote telemetry/provider spending. Visible IDE creation stages should reflect the same project changes made by the agent. Skills encode game genre workflow, engine reuse, visual+code editing, asset conventions, testing and recovery. No second engine or mandatory AI provider.
- A6 Feedback and bounded iteration. Play a build, show screenshots/console/frame data, optionally record screen/voice with consent, convert timestamped owner notes to clear issue candidates and accepted small fixes. Inspect automated and human results. Reproducible failing scene/scenario, expected/actual behavior, affected asset/code revision and severity. Reuse existing play/debug/check tools. Limit parallel work to independent scopes, review diff and tests, stop after a bounded ineffective retry for diagnosis; no silent token burning or automatic dispatch to paid agents. Preserve demonstrably better quality/security paths when slower, record timing separately and schedule focused optimization.

## Phase D — Scenario Debugger (developer/QA only)

- D1 Project-defined debug contract. Inspect what runtime currently supports, then define typed, game-owned named debug entries and scenario schema for stages/checkpoints/levels, spawning, safe state snapshots, configurable values and actions with labels/types/ranges/options/validation and safe lifecycle transitions. Game chooses properties exposed: level, HP, XP, coin count, inventory, quest state, flags, seed or custom systems. IDE supplies generic inspector and UI controls, not RPG-specific formulas. Missing/unsupported states are explicit. Only use existing runtime APIs and project-owned development handlers; don't introspect private mutable internals or add a parallel game loop.
- D2 Jump and trigger. In local dev, start directly at level/stage/map/checkpoint, apply an authored state snapshot, insert/remove a creature/object, trigger an existing test battle/dialogue/event, change approved values, then pause/step/inspect/resume. Use typed validation, action receipts and safe transitions; establish necessary prerequisites without manually traversing all earlier stages. No arbitrary script execution via MCP. Verify jump straight to stage 98 of a 99-stage fixture (do not need 99 production levels); set level/coins/items and quest fixture, spawn one target and despawn it, inspect displayed current state and verify the actual gameplay through UI and MCP.
- D3 Replay and isolation. Save named reusable local test scenarios (not production player saves): seed, stage, state and asset/engine/project revision, deterministic supported input/action sequence, expected assertions. Reopen or replay in isolated test session, capture logs/screenshots, reproduce and confirm one bug fix; reset and switch projects without leaking state. If replay differs, report first divergence. Keep test user data disposable, no writes to live services/real saves and no cheat on public servers. Existing normal Play path unchanged. 
- D4 Release exclusion. Dev-only scenario debugger, debug handlers, remote control and fixture data must not ship in production game or expose public endpoints. Verify actual built archive/dependency/import graph plus negative production checks (debug endpoints/tools unavailable, cannot grant currency/skip levels, game still works). Build on a supported source snapshot with engine only. Debug metrics are distinct from production performance. If an engine deficiency is reproduced independently, send one minimal generic request to Maverick; no product-specific game state in engine.

## Phase R — Release readiness and competing workflows

- R1 Complete representative creator journey. Fresh starter from independent folder -> stage plan -> gray-box -> approved assets -> source/logic/edit -> scenario debug -> manual correction -> agent proposes change -> checked apply/rollback -> save/close/reopen -> web export -> standalone playable. Use one substantial original 3D browser pilot (actor plus navigation/interactions) and the small existing 2D/isometric pilot. Use compatible published Maverick, approved Avatarium assets; keep final game as ordinary source with license and reproducible install/build. Artist/creator approval, technical checks, cross-platform and performance separately.
- R2 Competitive parity inventory. Review the ten [competitor benchmarks](AI-GAME-WORKFLOW-COMPETITORS.md); map relevant capability to existing proof or named P/A/D/R requirement. Separate direct primary documentation, local proof, planned and genuinely out-of-scope. Do not promise equal performance or complete parity from feature list. Reassess public docs when planning later releases; no copy of proprietary UI/assets. Run existing ai-sdlc-audit for duplicated services, unsafe paths and oversized files, resolve owner-approved findings with regression; keep SDLC, feature, performance, visual/creator review distinct.

## Finite completion ledger

There are 16 named checks: P1–P4 (4), A1–A6 (6), D1–D4 (4), R1–R2 (2). Use the baseline below and credit new work after inspection and reproduction. Record each check implemented/partial/missing, verification evidence and open approval; report counts against 16 without adding moving goalposts, and existing AC1–9 as their separate historical cohort. Stage work P -> A -> D -> R with independent prerequisites verified continuously; no release number or next dependency is approved by this plan. Stop for owner decisions on material scope, paid model/provider, dependency, destructive change or actual creative approval, not endless optimization. Do not start a parallel paid Work session, publish, push or alter downstream consumers merely to fulfill docs.


### Carryover at the 0.16.0 source freeze

Initial assessment from the [1.1 verification](MAVERICK-1.1.md), [Studio checks](engineering/STUDIO-CHECKS.md), [delivery gates](engineering/IDE-DELIVERY.md) and review of the server and editor entry points. **0 complete, 11 partial, 5 missing out of 16** under the expanded criteria. Partial means working components or evidence exist. Missing means the requested workflow was not found. Neither status certifies acceptance. Keep the historical AC pilots separate.

| Check | Status | Evidence and next proof |
| --- | --- | --- |
| P1 | Partial | Wizard and trusted-folder launch work. Verify project hub switching, isolated requests, native picker, cross-drive and Unicode roots. Include M11.1 migration review. |
| P2 | Partial | Checked saves, reopening and recovery work. Exercise dirty cancellation, Save As, rename, backup/restore and human-confirmed deletion in disposable projects. |
| P3 | Missing | Implement ten persistent recents, stale entries and relinking. Verify removal preserves files. |
| P4 | Partial | All 13 starter paths played independently. Repeat authoring and export from clean external roots for 2D and 3D. Cover M11.2 player state and repair. |
| A1 | Missing | Add the visible stage ledger and local/offline planning. Apply the PM integration rules below. |
| A2 | Partial | Map and Room editing exist. Prove a playable gray-box loop. Document unsupported Tiled/LDtk geometry and elevation round trips. Include M11.4 scenery and M11.5 interactions. |
| A3 | Partial | Managed imports and provenance exist. Complete rights review, approved replacements, character materials and tier checks in M11.3. |
| A4 | Partial | Code, visual rules and checked edits exist. Demonstrate human review, conflict and rollback of a proposed agent change. |
| A5 | Missing | CLI generation and a written MCP contract exist. Implement and test a scoped MCP service with M11.7 operation parity. |
| A6 | Partial | Play inspection and diagnostic capture exist. Exercise consent, timestamped feedback, bounded retries, approval and offline sync. |
| D1 | Missing | Define a validated project scenario contract and game-owned handlers. |
| D2 | Partial | Pause, step and breakpoints exist. Exercise stage 98 jumps, controlled mutations and receipts through both interfaces. |
| D3 | Missing | Replay a named scenario deterministically and prove isolation from player saves. |
| D4 | Partial | Standalone games work. Inspect production archives and test denial of scenario controls once handlers exist. |
| R1 | Partial | Pilot journeys exist. Complete both creator journeys, full-game source debugging and profiling, responsive management UI, browser/input and physical accessibility checks. Record artist approval and M11.6 measurements separately. |
| R2 | Partial | Ten workflows are mapped. Revalidate the comparisons, run the engineering audit and retest accepted fixes. |

Start with P1 and M11.1 on disposable copies. Keep the multi-map management runtime proof with Maverick. The IDE owns the authoring and verification workflow. See [1.2.1 adoption and remaining requests](MAVERICK-1.2.md) for current coverage. X1–X3 and ST1–ST3 remain separate follow-ons.

## Parked integrations

Resume only when the owner schedules this work. Keep the existing local planning, issue review, contract fixtures and cinematic handoff working. Live services and production provider delivery are outside the three scheduled releases.

### Production Cinemo integration

Verify provider metadata, stable cross-product identities and playback against an approved production delivery using the [cinematic handoff](CINEMATIC-HANDOFF.md).

### Project management integration (owner decision, 25 December 2026)

Clarification of A1 and A6, not an additional check or a new orchestration product. Maverick IDE owns its visible creation stages, project-local task/issue view, authoring, scenario debugger, playtest evidence and creator approval UI. Reuse [Project Manager Agent](https://github.com/Morville-Studios/project-manager-agent) for milestone/issue orchestration, assignments, dependency tracking, independent QA/security review and approved task transitions. Ultron/Temporal owns executing and coordinating agents; GitHub owns repositories, branches, issues, Projects and PRs. Do not implement a parallel GitHub Projects clone, second task orchestrator or duplicate QA/security agents inside the IDE.

Offer an optional connection to an existing approved GitHub repo/project and Project Manager Agent contract. Map each local stage/requirement to the immutable external issue/project item ID; display source, state, last sync, reviewer and evidence link. Local solo/offline work remains fully supported without GitHub, Ultron or Project Manager Agent. Once connected, the authorized external board is the task-status source of truth; the IDE presents it and submits validated proposed tasks/evidence through the existing integration, never creates duplicate cards or auto-overwrites another user's edits. Distinguish local task state, implementation, QA/security evidence, artist approval and external review/merge. Reconcile stale/failed sync, record revision, deduplicate retries, check permission before each mutation, never grant/revoke privileges, bypass owner review, or trigger any external/paid agent action without the existing approved rules. Confirm the actual current Project Manager Agent/Ultron interfaces and limitations before implementation; do not assume an unverified integration or require deployment to prove local IDE functionality.

Acceptance in A1/A6: prove an independent local project can plan, author, test and export without orchestration. In a separately authorized disposable/integration fixture, associate one existing issue with a project stage, attach a test/QA receipt through the approved service, show the same item and review status in the IDE, handle an offline/stale refresh without duplicate task or lost local progress. If PM Agent/Ultron live hooks are not ready, use an explicit mock contract, label integration pending and continue independent IDE work. Keep finite 16-item denominator, no duplicate implementation or unsolicited repository changes.

## 0.19.0 carryover

Deferred by owner decision on 30 December 2026. Preserve the [working pin and rollback paths](MAVERICK-1.2.md#consumer-review). Each row needs its own evidence. Desktop work can continue independently once authorized.

| Item | Acceptance |
| --- | --- |
| Hosted CI | After the owner pushes or opens a PR, check the [workflow](../.github/workflows/ci.yml) for that exact revision. Record the run URL, commit and result. Retest delivery graphics startup on the hosted runner. A local pass cannot close this check. |
| Performance qualification | Build on the [desktop measurements](PERFORMANCE-018.md). Capture matched simulation CPU and incremental memory for the target build. Collect sustained, representative gameplay evidence by hardware, profile and resolution. Check character close-ups, cold starts, graphics recovery, scenery memory and draw costs. Use [Maverick analysis](GAME-ANALYSIS.md) to distinguish provisional from qualified minimum and recommended requirements. |
| Shared XR session upgrade | Confirm the four [XR exports](ROOM-XR.md) in a published package. Review the candidate, align IDE and managed template pins, retire redundant lifecycle code and verify standalone builds, sizes, desktop play, denial, stalls, overlays and repeated entry. Preserve existing project pins. Repeat headset checks on the upgraded build. |
| M11.6 · Physical PICO 4 | Test [Signal Run](https://maverick.morvillestudios.com/signal-run/) on a worn headset using the [checklist](ROOM-XR.md#release-gate-and-verification). Record browser, firmware, graphics settings, both controllers, cue readability, comfort, overlay behavior and checkpoint recovery across exit and re-entry. |

## 0.19.0 cross-platform desktop delivery

X1–X3 follow 0.18.0 and remain separate from the original 16 workspace checks. Record the IDE version, pinned engine version, game version and export/build ID separately. Check release and tag history before changing manifests. Scheduling this milestone grants no permission to publish or tag.

Apply [consumer validation](#consumer-validation) at the next approved milestone and revisit the evidence at release. X1 records dependency identity, X2 checks the independent game and X3 repeats playback on actual targets. This does not reopen the original freeze, change the 0.18.0 stabilization criteria or activate the parked Cinemo integration.

- X1 Export target selection: retain existing standalone web build. Offer desktop Windows executable and Linux executable/archive (Debian package as an optional installer target), and macOS application bundle as a planned target. Use actual supported build hosts and architectures; report unsupported targets clearly. Inspect installed Maverick's existing maverick-deliver CLI (see engine GAME-DELIVERY-017.md): it already supports Go-based Windows/Linux launchers and mobile web, requiring a compatible browser on desktop. Reuse the package CLI and existing checked build service. Evaluate Electron or equivalent optional wrapper only where the existing launcher cannot meet a named delivery requirement; dependency approval and security review precede adoption. macOS support and installers are not currently verified.
- X2 Secure, independent delivery: use the exact checked production web build and chosen output folder; do not package IDE/source/developer debug controls, credentials, unrelated assets or authoring tooling. Include license inventory, manifest/checksums, explicit desktop dependencies and update behavior. Apply the same game save policies and safe migration/repair as the Maverick 1.1 browser plan. Browser export retains on-demand asset delivery; packaged offline builds can intentionally embed its selected distribution assets. Avoid unrestricted desktop renderer privileges, shell execution or remote content access. Manual and MCP/headless export use the same typed service and approval boundaries. 
- X3 Real installation and launch: verify a clean exported game on actual Windows, Linux and macOS targets independently, including first launch, gameplay, save/load across relaunch, update preserving saves, uninstall/reinstall behavior, and no required IDE/AI service. For .deb/other installers and macOS signing/notarization, verify that artifact/host separately; unsigned local proof is not signed distribution. If a platform host is unavailable, mark it pending, never claim a successful cross-platform run solely because a package exists. Keep raw test receipts and platform compatibility matrix. Store artifacts outside the source project only in the selected output path; no automatic publication.

Desktop delivery is IDE/build-tool scope, not a requirement to embed Electron, operating-system-specific packaging dependencies, IDE or MCP in the Maverick engine. Preserve the existing opt-in headless CLI for AI workflows without IDE; do not reverse engine platform parity exclusions by implication. 


## 0.20.0 Steam delivery and Steamworks

Follow [STEAM-DELIVERY](STEAM-DELIVERY.md): ST1 Steam export and compliance readiness, ST2 optional Steamworks runtime plugin and IDE tools, ST3 actual Steam client/platform verification including optional Steam Deck. Separate from desktop export and current 16-check scope. Core Maverick and web games stay Steam-independent. No publication or live partner changes without explicit approval.


## Consumer validation

Owner decision of 30 December 2026. At each milestone and release, read the current [consumer records and dispositions](MAVERICK-1.2.md#consumer-review) and update them with matched evidence. Keep the last working pin and fallbacks until an approved published candidate passes the IDE checks. The engine team owns qualification across all three consumers. An IDE result covers only the IDE paths exercised.

### CIN-MOTION-01

**High priority for portable playback, scheduled for the next approved milestone.** Reuse Cinemo 0.3.0’s walking greeting in `NEXT-RELEASE.md` and `PERFORMANCE-REUSE.md` alongside Avatarium’s `docs/NEXT-VERSION.md` and `docs/MOTION-EXCHANGE.md`. IDE 0.18.0 records the game checks here under the same ID. Keep the existing M5 runtime retest and CIN-AVA-295 contour review with their producers.

The partner baseline is the Celia Leung Round 295 cinematic export from Avatarium 0.14.0-rc.1, SHA-256 `fc03ce1ea9bb7d7dbb5d5ac3564e19ce9583ac19afd95e60576ea10838e35e61`, `studio-55` v1. Match the 18–38 s reference at 24 fps and 960 × 540 per panel, including pivot frame 260 and return frames 294–449. Treat the archived take as direction evidence only. Require portable wardrobe and clip exports, verified signed ranges and semantic controls. The [QA cinematic import](CINEMATIC-HANDOFF.md) cannot establish final delivery or reopen. No matched IDE motion pass or artist approval is recorded yet.

1. Record permitted use, actor ID, GLB digest, rig contract, actual clip and morph IDs, baked channels, local neutral axes, signed ranges, masks, weights, event times, frame rate, camera, lighting, renderer, profile and resolution. Use the same approved bytes and equivalent settings in each view. Keep private assets and captures outside source control.
2. Lead with the left foot, hold a microphone in the right hand, wave with the left over two steps, speak and smile. Blend back into the walk. Repeat with a turn halfway through the wave and then mirror sides. In a disposable negative case overlap the grip with a broad layer. Check the writer report, narrow the mask and verify the grip survives. Preserve authored channels.
3. Compare Avatarium’s native inspection, published Maverick playback, IDE preview and independent game, and Cinemo’s saved, reopened timeline and final export. Seek before, during and after each transition and replay continuously. Independently build and launch the same game using only public imports, pinned game dependencies and its documented build, test, debug and export commands. Exercise it without an IDE server, MCP, AI service or sibling checkout. Do not package authoring tools.
4. For each view compare before and after at matching times. Record mirrored axis and signed range violations across interpolated samples, first offending tick and channel, conflicting writers, stance foot drift and prop displacement with units, speech and expression timing, and transition discontinuities. Use producer tolerances and flag missing limits. Review foot contacts, natural continuous movement and smooth starts and stops visually as separate checks. Check forearm rotation independently from wrist bend. Do not encode anatomical rules in the game or IDE.
5. Record technical results per view and artist review separately. Route rig, skinning, clip or facial source defects to Avatarium, generic sampling, blending, constraints, contact or rendering defects to Maverick, direction, masks, speech timing and film defects to Cinemo, and project, preview or packaging mismatches to IDE. Preserve the original actor, timeline, game and saves for rollback. Link the original request and producer retest before closing any discrepancy.

Apply the [physical acceptance rules](../AGENTS.md#mandatory-physical-plausibility-and-visual-acceptance-owner-decision-2026-12-30) before attempting a repair. Freeze the full source tracks, interpolation, rest axes, root and pelvis travel, stage transform, footwear, contacts, morphs and layer settings. Declare stance intervals and justified tolerances in advance. Measure heel and forefoot travel and clearance in stage coordinates between keys as well as at keys. Require a deliberately slipping copy to fail. Compare travelling playback with the reference at normal speed and in stepped front, side and rear views. Check balance, cadence, support, intentional rolls and pivots, prop contact, speech, collision and deformation. A visible defect fails that view. Unseen views stay pending. Record the first divergent channel, transform or clock under the existing ID before changing its owning layer.
