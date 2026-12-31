# Maverick IDE 0.18.0 source release

The [0.17.0 guide](WORKSPACE-017.md) covers the original 16 checks and M11.1–7. The [revised source lock](RELEASE-0.18.0.md) includes the original A3 and R1 decisions and stabilization work. The [0.19.0 carryover](ROADMAP.md#0190-carryover) records pending acceptance. Dated results apply to the respective snapshots. The IDE remains private. Earlier Signal Run exports retain their reviewed pin.

## Reopened stabilization checks

The 30 December source lock includes the following work. Use the accompanying verification record for the final archive.

See [resource ownership and remaining checks](STABILIZATION-018.md), [save migration evidence](SAVE-VERIFICATION-018.md) and the [desktop measurement report](PERFORMANCE-018.md). This additional work has its own verification record. The original release archive and its checksum remain unchanged.

## Choose a project folder

In the hub, open New project and click **Browse…** beside Empty game folder. Select an empty folder matching the project folder name. Check the displayed name and click **Create in selected folder**. Cancel preserves the previous destination. Browsers hide the absolute path. To have the hub remember the location, type the full path instead. Editing this field clears the browser selection.

## Agent and human project creation

On 29 December 2026 the browser wizard accepted a build base path but the MCP creation schema omitted it. Both already use `renderWizardProject`. The IDE now passes the optional `basePath` through that same validator and retains the [approved SDK](MCP-SDK-DECISION.md). The build path affects generated scripts. A separate MCP path parser would add a second security-sensitive rule set.

For portable builds use `./`. For a fixed site prefix use a path such as `/games/relay/`. In a scoped creation session call `preview_project`, inspect the options, file sizes and SHA-256 values, then use the approved token with `create_project`. A changed directory list or file digest invalidates creation before the first write. Preview again to review the change. Creation still requires an empty folder and does not install dependencies.

The [client check](../tools/qa/mcp.mjs) compares every Room VR file against the wizard for a custom site prefix, selected quality and resolution, controller preset, character limits, streaming and static detail. It rejects unsafe paths and changed output, then checks the actual 2D game against its preview. The [inventory](mcp-inventory.json) describes the available tools.

## Review a game

1. Save the game, reopen Creation plan and compare the content identifier. The project revision identifies the index. Content also covers the installed engine version, package and lock, standard build configuration and Vite development and production environment files, entry HTML, source, public assets, project tools and Room models. A project with custom build inputs or process environment overrides outside these paths still needs a manual check. Changes after preview invalidate the pending write.
2. For implementation, verification and delivery, attach evidence for the current content. A changed build reopens each approved stage. Use Evidence in a reopened stage, then approve prerequisites in order. Earlier decisions and evidence remain visible with their content identifiers. A legacy decision without a recorded build needs a new review. Reading an existing project writes nothing.
3. For A3 and R1, play Signal Run in Studio and the independent export. Identify the build in the standalone field. Check both actors, motion and camera framing, controls, a missed cue, checkpoint recovery, completion and restart. Record both playthroughs and the creator’s decision under Creative review. A change request reopens verification and delivery. A changed brief, style or build makes the earlier creative decision historical. Stage progress alone cannot establish creative acceptance.
4. Check each indexed file in Art direction and asset rights. Save the provenance before reviewing use. Earlier approvals and the local review button cover local use only. Distribution requires the owner's decision, grant reference, permitted channels and attribution or exemption. A new project identity, replacement, different path or expanded use requires fresh review. Keep grants private. Inspect every export, including unindexed, embedded or transformed resources.
5. For M11.6, record the device and browser, build, scene, actions, profile, resolution, observations and report reference. A headset entry also requires a worn session. Select a group to inspect the nine independent settings. The latest observation supplies each report reference. Earlier incomplete records remain in history. An empty cell is unmeasured. PC Device Score cannot establish game requirements.

The local MCP tool `plan_game` returns `project.content` and `review` with creative status, pending distribution keys and current PC and worn-session counts. Only use trusted clients with access to the creation history. Reviews are owner-entered records. The IDE does not authenticate signatories or validate a legal grant. No agent tool issues these decisions.

## Delivery and platform evidence

The IDE uses the installed Maverick 1.1.0 delivery CLI. The local delivery receipt identifies the content and lists indexed asset scopes and byte-for-byte matches in the checked web build. Confirm any missing matches manually. Private evidence and attribution fields stay in the project. Apply any required credits yourself before release. The recorded build remains local verification only.

The hub and MCP package result show the creative decision, pending distribution count, unmatched GLBs and missing models. In delivery.json inspect `untrackedModels` and `missingModels`. An extra copy of an approved model under another filename still needs review. Packaging rejects a different digest at an expected Room model path. A missing model can indicate a tier intentionally excluded from a build. Check it against the intended release.

A read-only check of the private Actions 13 pilot found both character files at their expected paths and no additional GLBs among 18 exported files. The owner confirmed both Avatarium models as first-party output. Their distribution records apply to the reviewed use in Signal Run. A third indexed asset, the starter marker image, matched the IDE template. No identical binary or base64 copy was found in this export. Index counts include unrecorded source assets even when unused in the build.

The engine's desktop preview mapped just the executable. Following Valve’s [SteamPipe mapping guide](https://partner.steamgames.com/doc/sdk/uploading), the IDE adds an exact second mapping for the bundled license notices. Explicit paths exclude the private checklist and receipt. An unexpected mapping layout fails the preview. The fixture uses disposable IDs and never submits a build.

| Area | Evidence and remaining owner |
| --- | --- |
| A3 and R1 | The owner accepted the desktop pilot and confirmed ownership of both Avatarium models. The private creation history records the overall acceptance and the two model decisions. Studio coverage was automated. No separate manual Studio assessment or itemized artistic critique was reported. |
| M11.6 | The owner reports successful VR browser gameplay in Maverick Town. Signal Run has zero worn sessions. PC timing and the Town test are separate evidence. |
| P1–4, A1–6, D1–4, R1–2 | Retain the [original evidence](WORKSPACE-017.md#verification-and-remaining-acceptance). The board contract remains a fixture pending verified PM Agent and Ultron access. Hosted CI, real microphone and production visual and memory review remain separate checks. |
| M11.1–5 and M11.7 | Keep existing migration, player, Room, interaction and agent paths. Room save semantics and automatic benchmarking remain engine responsibilities. Cinemo provider metadata and cross-product identity still require a matching provider delivery. |
| X1–3 | Windows x64 portable Harbor preserved a save through 0.1.0 → 0.1.1 → 0.1.0 with the same browser profile and origin. Linux x64 under WSL2 passed the native probe and served nine matching files twice with no IDE endpoint. Normal Linux launch exited with a missing browser message. Interactive Linux play, macOS, installer lifecycle and signing need the respective hosts and tools. |
| ST1–3 | Local Windows and Linux depot previews only. The owner must supply a partner test configuration and approve live operations. Native [Steamworks](https://partner.steamgames.com/doc/sdk/api), Steam client and Deck verification remain outside the local fixture. No store claims are verified. |

## Room VR and physical testing

**Public deployment verified 29 December 2026.** The [Examples gallery](https://maverick.morvillestudios.com/examples.html#signal-run) links to [Signal Run](https://maverick.morvillestudios.com/signal-run/). The live entry was `assets/index-CF4C-A7X.js`. The room returned `maverick.room` and both GLBs returned HTTP 200 (10,352,364 and 10,109,884 decoded bytes). Headless Edge 159 showed **0/6 · Move right**, reached checkpoint three, recovered from a wrong input, completed and restarted. A second run using simulated WebXR reached both eyes, used both controllers, exited at checkpoint three, re-entered, completed and restarted. These observations supersede the 28 December deployment check below. They do not establish performance, comfort or input mapping on physical hardware.

For the current wizard and the pending shared session API, see [Room VR recovery and rollout](ROOM-XR.md). Verify the live script name again before attributing a headset report to this build. The website and newly generated games can run different engine versions.

The accepted desktop pilot is unchanged. For a new game choose **3D Room → Enable VR entry on supported headsets**, use `--template room --room-vr true` in the CLI or pass `roomVR: true` in the MCP wizard. On supported browsers select **Enter VR**. In immersive mode, push either thumbstick and let it return to center between cues. Pull and release either trigger to jump. Use the headset’s session exit control to return. Signal Run cues are move right, move forward, jump, move left, move back and jump. Keyboard players can use D, W, Space, A, S and Space. The two-controller WebXR simulation exercises both sticks and triggers. The owner confirmed PICO 4 gameplay on the public demo. See [device qualification](ROOM-XR.md#release-gate-and-verification). Games can mark a short text element with `data-room-vr-cue` for display in the scene.

**Implementation evidence, 28 December 2026.** The installed Maverick 1.1.0 declarations and runtime expose createHeadset and attachXRInput in @morvillestudios/maverick/xr. Town in the local engine checkout declares 1.2.0. The IDE reuses the published APIs and follows the Town lifecycle without importing the demo. The default path retains Auto and WebGPU. Opt-in games use WebGL2 for both modes to avoid swapping the canvas during entry. The opt-in helper uses Three.js 0.180.0 supplied by the installed engine for the [camera rig](https://threejs.org/docs/pages/Group.html) and cue sprite. The browser [session request](https://developer.mozilla.org/en-US/docs/Web/API/XRSystem/requestSession) happens from a click. There is no new runtime, SDK upgrade, or second simulation.

The headset starts from a stationary spectator position facing the scene. Customize the rig in tools/room-vr.js for other layouts. Entry suspends desktop animation and releases the camera bank. The headset uses tracked frames and the same game state. The browser test injects a session and framebuffer on a disposable origin. It checks denial, setup failure, both eyes, overlay interruption, controller input, cues, checkpoint preservation, session-end and controller-menu exit, re-entry, restart and the tracking timeout. This cannot establish comfort, performance, controller compatibility or legibility on physical hardware.

The owner authorized website integration and will handle deployment. The Maverick engine website includes the approved cast in `docs/tutorial/signal-run/` and a gallery card beside Town. The website adds instructions and a guide to the exported HTML. The website uses a rebuilt entry script for action prompts. The other 16 exported files, including the room and character models, match the original VR export. Local Edge checks covered both eyes, desktop return at the checkpoint, completion and restart. The separate controller simulation also passed against the website files. The demo has no IDE service dependency.

**Deployment check, 28 December 2026.** The public gallery listed Town but lacked Signal Run. The public `/signal-run/` route returned HTTP 200 with the homepage and `/signal-run/room.json` returned HTML. After owner deployment, confirm the gallery opens the game, the room response is JSON with `format` set to `maverick.room`, and both character models load. The initial cue should read **0/6 · Move right**. Local staged play passed in Chromium, Firefox and WebKit, including a deliberate miss, checkpoint recovery and restart.

Open **Examples → Signal Run → Try It** in the headset browser over HTTPS. Check desktop play, entry, each cue, a missed input, recovery, restart, exit and re-entry. Record the actual build, device, browser, profile, resolution, actions, readability and comfort in Creation plan. Keep untested combinations unmeasured. Do not ship local reports, project history or the simulated device. To roll back use the previous verified desktop output.

## Verification on 29 December 2026

The [16-item ledger](WORKSPACE-017.md#verification-and-remaining-acceptance) retains the original 14 implemented items. A3 and R1 now have owner acceptance for the reviewed desktop pilot and two identified character models. That decision covers the reviewed use only. M11.6 remains separate. The owner confirmed that the physical Signal Run session has yet to take place.

All 15 package workflows passed on Windows with the published 1.2.1 pin. After the MCP creation change, the unit, MCP, workspace and wizard checks passed again.

| Commands run with npm run | Observed coverage |
| --- | --- |
| `test`, `test:pilots`, `test:studios` | 134 tests, independent pilot projects, Studio editing, assets and lighting |
| `verify:ide-journey`, `verify:ide-wizard`, `verify:ide-frame`, `verify:ide-map`, `verify:ide-menu` | Wizard creation, editing, reopen and playable builds |
| `verify:mcp`, `verify:workspace` | 29 tools, three workflows, file parity, scoped edits, independent Save As and 99-stage replay with divergence at tick 137 |
| `verify:delivery`, `verify:player` | Local packaging, concurrent save rejection, failed updates, rollback, repair and save modes |
| `verify:starters`, `verify:room-starter`, `verify:room` | 13 independent variants, WebGPU fallback, graphics recovery, desktop and simulated VR |

The [public website check](#room-vr-and-physical-testing) ran separately. No collaboration service, store, headset or production performance qualification is implied by the local test runs.

## Local verification on 28 December 2026

All 15 [CI commands](../.github/workflows/ci.yml) passed locally on Windows after corrections. The unit suite passed 117 tests with zero skips. The five IDE journeys, pilots, Studios, workspace, Room, player services, delivery, MCP, Room starter and full starter suite ran on disposable games. Independent review reproduced stale approvals and output drift. Tests now reject stale evidence, changes to standard Vite environment files and a modified build between ZIP validation and packaging.

All 13 standalone starter paths built and played. Every largest chunk, total JavaScript and gzip measurement matched the 0.17.0 release logs. The largest chunk was 385,648 bytes. Before the VR option was added, both private Signal Run casts completed Studio and independent web play. Actions 13 produced 17,979,298 ZIP bytes and the LOD cast 25,117,587. These are functional and size checks. No new sustained performance comparison was made.

The separate VR-enabled Actions 13 build produced a 17,985,322-byte web ZIP. The first headset simulation with the large models timed out checking resumed desktop drawing. After correcting the handling of system overlays, adding a fresh deadline for the first tracked pose and allowing up to 30 seconds for the test to observe resumed drawing, the expanded run passed. The exact cause of the earlier timeout was not isolated. The 18 checked game files reproduced the downloaded ZIP. Both model hashes and actor assignments matched the approved desktop pilot. No acceptance or measurement records were transferred to the test build.

The VR project backup passed a clean offline install from its own lockfile, its game test and an independent production build. Repackaging reproduced the tested ZIP byte for byte. All 18 extracted files matched the verification manifest. A static loopback server served only those files under `/examples/signal-run/`. Headless Edge loaded both character models and completed the simulated session, including re-entry and tracking-loss recovery, without IDE or external game requests. This verifies relative paths on loopback. Public HTTPS and headset evidence are recorded separately in the [roadmap](ROADMAP.md#0180-source-freeze).

One private run mixed an earlier running server with updated UI files. Restarting the server resolved it. A repeated MCP check also exposed a header-only video fixture under concurrent load. The recorder now waits for timed output with a bounded timeout. The full rerun passed production playback and captions, 28 tools and three workflows. Codex exercised a checked edit and undo. Claude Code discovery covered two protocol revisions.

## Rollback

Close the IDE and preserve a private backup of the project and history. Use the frozen [0.17.0 source](RELEASE-0.17.0.md) and an earlier project copy in separate directories. Older tools lack the new review checks. Recheck permissions independently before using older exports. Preserve the game’s storage origin and browser profile across portable replacements.
