# Independent Maverick IDE checks

Use a clean IDE install, Node 22.12+ and Chrome or Edge. Set `CHROME_BIN` to the executable when needed. Use a published engine matching the IDE pin. For a local candidate, install the same archive in the IDE and set `MAVERICK_ARCHIVE` to its absolute path before running the checks. Use `MAVERICK_JOURNEY_OFFLINE=1` when the dependency cache is ready. Fixture installs use npm's executable from the parent npm script.

## Studio smoke tests

Run `npm run test:studios` locally from the IDE root as part of [release verification](../../README.md#verify). To isolate failures select names, for example `npm run test:studios -- ac2 ac3 code`. Each script creates a disposable fixture or opens the standalone folder workflow. Browser checks use a private headless session on a dynamic port. There is no prerequisite browser tab, engine checkout, globally installed CLI or prebuilt tutorial copy.

| Name | Fixture and observation |
|---|---|
| cleanup | Verify browser, socket, profile and server release after success, assertion failure, abort, timeout and cancellation during launch |
| ac1 | Wizard, unavailable and denied folder access, browser creation and an 800 × 450 game served below /nested/game/ |
| ac2 | Open a folder project, duplicate and rename managed objects |
| ac3 | Sprite Studio and frame edits in the folder workflow |
| code | Code Studio source changes, system creation and diagnostics |
| generated | Generated project, hosted Sprite Studio runtime and project service identity |
| service | Checked API status, build, cross-origin rejection and verified ZIP export |
| gates | Operator-facing IDE verification buttons connected to the hosted game |
| assets | Visual starter, import and move image, sound and font resources |
| lighting | Management lighting, responsive UI, lifecycle and scene breakpoints |
| workspace | Checked edits, hierarchy, export, diagnostics and recovery on a fresh starter |

For a manual standalone page use `node tools/qa/serve-ide-smoke.mjs` and open the URL it prints. Stop the server with Ctrl+C. Use `npm start -- <trusted-game-directory>` for the editing service. The command above serves folder-based Studios without mounting the service. For regression evidence record the exact command, IDE revision, browser, package integrity and exit status. Keep browser runs serial.

## Historical scripts

The following files in tools/qa correspond to the combined repository at Maverick revision `2a3bd5b5bff1084a1f3d55098e965a73ed50f3dc`. They describe earlier experiments and edits. Their original fixtures, paths, source mutations and debugger ports are specific to those runs. Do not run them against a working game or use their existence as evidence of current coverage. Current checks below exercise related behavior. They do not imply identical historical coverage.

| Historical files or patterns | Original purpose | Current route |
|---|---|---|
| ide-activate-kungfu-arena, ide-activate-pilot-{audio,scenes,ui} | One-time adoption of the arena and managed pilot assets | Keep authored results in the pilot fixtures. Verify with `npm run test:pilots`. |
| ide-author-circus-{stage-sheets,stages-2-5,trigger}, ide-author-kungfu-{contact-regions,opponents}, ide-game-pilot-authoring | One-time stage, sprite, contact and opponent authoring | Test the saved games with the pilots. Retain asset provenance in the original history. |
| ide-existing-game-upgrade, ide-upgrade-example, ide-expose-packed-circus | Upgrade legacy examples or expose an intermediate disposable Circus fixture | Current project operations and pilot tests. Never rerun a migration on the canonical fixtures. |
| ide-v6-{behavior,mixed,visual}-consumer, browser-behavior-{graph,timeline}, browser-visual-studios | Specific schema-v6 fixture generation and captured Studio edits | IDE tests and visual starter checks. Preserve the historical scenarios for targeted reproduction. |
| browser-advanced-ui, browser-audio-authoring, browser-map-authoring, browser-scene-gizmos, browser-sprite-direction, browser-ui-authoring, browser-raised-editor | Modified wizard outputs and hard-coded temporary project paths | Use the wizard, frame, map and menu journeys plus the controls above. |
| browser-wizard-complete, browser-built-wizard-smoke, browser-hosted-menu-editor, browser-play-debug, browser-ui-accessibility, browser-matrix | Historical wizard exports, fixed browser ports, specific edited games or a prebuilt Management tree | Use the current journeys, workspace and pilot checks. Track physical and cross-browser inspection separately. |
| browser-visual-behavior-tutorial | Historic tutorial deployment and local browser bundle | Preserve the old tutorial evidence separately from IDE startup checks. |

The active authoring workflows rely on the installed runtime and versioned project operations. Historical scripts are outside the command list and default verification.
