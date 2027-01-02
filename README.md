# Maverick IDE

Use the Studios to inspect, edit, play, debug and export trusted Maverick games. This private application depends on the [Maverick engine](https://github.com/Morville-Studios/maverick). The engine and your games can build without this checkout.

## Maverick IDE 0.19.0 source release · Maverick 1.3.1

See [Room replacement, mesh inspection and synthetic controller testing](docs/AI-MCP-SKILLS.md#room-and-controller-checks) and [ANIKRA rendering paths and migration](docs/ANIKRA.md).

See [installation and rollback](docs/RELEASE-0.19.0.md), [verification evidence](docs/WORKSPACE-019.md) and [native desktop setup](tools/desktop-electron/README.md). Native distribution qualification continues in [0.20.0](docs/ROADMAP.md#0200-qualification).

Use [Game benchmarks and performance audit](docs/GAME-ANALYSIS.md) in the Projects hub or the execute-scoped MCP tool `maverick_ide.analyze_game`. Use [Scenario replay](docs/SCENARIO-REPLAY-121.md) for debugging and [Room Studio](docs/ROOM-1.2.md) to inspect checkpoints, shared characters, facial tracks and preview budgets. Existing games use their installed package.

## Open an existing game

Use Node 22.12 or later. In the game directory install its dependencies and run `npm run check:project`. Select a managed project with a supported maverick.project.json and the project’s own tools/project.cjs. Back up existing work and use trusted local projects only. Project checks and builds execute project code.

The IDE pins the published Maverick 1.3.1 package. In the IDE directory run

```sh
npm install
npm start -- "D:/games/my-game"
```

See the [1.3.1 rendering and compatibility review](docs/WORKSPACE-019.md#patch-131), [1.3.0 review](docs/XR-019.md) and [1.2.1 migration and verification report](docs/MAVERICK-1.2.md) before upgrading a game. Opening a project never upgrades it.

The IDE binds to loopback and opens the scene editor. Use the same game folder in Open Project. Pass `--no-open` after the folder to print the local URL instead. The Studios keep their /tools/editor/ URLs on the IDE server. The game’s own dev server no longer hosts them. Run `npm start` without a folder to open the [project hub](docs/WORKSPACE-018.md). Inspect a trusted game or choose New project to create a game in an empty folder. Install its dependencies before opening it. For the same wizard in a terminal run `npm run create-maverick -- ../my-game --template platformer --profile balanced --input-preset all` in the IDE folder. Use `npm.cmd` in PowerShell to pass options through unchanged.

Choose **3D Room** to start with a lit scene and a spinning beacon. Open Room Studio to inspect the camera, paint decks, test a traversal link and add actors. In the standalone game, use Graphics to choose a backend and press R to recover the view. For a terminal starter run `npm run create-maverick -- ../my-room --template room --backend auto`.

Code Studio can save checked changes and set breakpoints. Play, pause, step, inspect and resume in the scene editor. Export a web ZIP and serve the generated game separately. Room Studio requires a Room-capable project. Keep legacy project files until you have verified the game and its export. Unsupported schemas are rejected before editing. Restore a project backup and its matching lockfile together to roll back.

[Managed Studios](docs/MANAGED-STUDIOS.md) · [Room Studio](docs/ROOM-STUDIO.md) · [Original source history](docs/source-map.json)

## Verify

In a trusted Git checkout, run `npm ci` with Node 22.12+ to install the IDE dependencies and enable Husky. The pre-commit hook runs JavaScript syntax checks, targeted TypeScript checks of editor modules and fast unit tests. Run `npm run precommit` to reproduce it manually.

Run **`npm run verify:release`** on a local machine with WebGL2, Chrome or Edge and Go before release. Record the revision, hardware, browser and results. It runs both suites in order.

- `npm run verify:ci` runs the portable checks used by [GitHub Actions](.github/workflows/ci.yml), including project validation, build budgets, MCP permissions and web packaging. The workflow also audits dependencies. Browser launches fail in portable mode.
- `npm run verify:graphics` runs full pilots, delivery, MCP, player services, starters, Room, workspace, replay and Studio checks locally. This includes native launches, playback, simulated XR and browser recovery. A hosted pass alone leaves this gate open. Physical device and creative acceptance remain separate.

Individual commands retain their full local behavior. Run `npm run verify:delivery` on both Windows x64 and Linux x64 for native coverage. Each host launches its own package and checks save and reload. Cross-building alone leaves the other host's launch pending.

Run `npm test` and `npm run test:pilots`. Run `npm run verify:starters` for independent installs, builds, [bundle size checks](docs/MAVERICK-1.md#production-bundle-sizes) and browser playback of every template and startup choice. The browser checks use Edge on Windows or CHROME_BIN. Run the five verify:ide-* scripts listed in package.json for starter, wizard, animation, map and menu authoring. Run `npm run verify:room` for Room Studio and `npm run verify:room-starter` for the independent 3D build, TypeScript examples and browser graphics checks. Run `npm run test:studios` for all [Studio checks](docs/engineering/STUDIO-CHECKS.md). The pilots work in disposable folders under .artifacts. Their copies of Management, Circus and Kung Fu contain game data and authored source. They install the package separately and use no embedded editor.

The UI and project service live in tools/editor to preserve relative imports. server.mjs serves them over the game workspace without writing them into it. The wizard consumes generated starter data. Refresh it only from an approved unpacked headless CLI artifact with `node tools/qa/sync-project-wizard-template.mjs <path-to-create-maverick.js>`. Review the generated fixtures against the matching CLI revision. The service calls the game's own project tools. The IDE does not maintain a second runtime or project validator.

The [source map](docs/source-map.json) identifies original paths, checksums and relevant source commits. Look up an original under the source repository at the recorded revision. Shared editor copies converge on one module set. Management and new games use the same Play module. The old project-local Vite configuration is replaced by the launcher. Keep the original MIT notice. Older QA scripts and tutorial captures document their original environment. Use the commands above for current verification.

## Optional Room VR

Select **3D Room** and **Enable VR entry on supported headsets**. The equivalent CLI option is `--template room --room-vr true`. Serve over HTTPS or localhost. The desktop and immersive views share a WebGL2 session. Leave the option off to retain the default backend choice. See [Room VR recovery, engine support and headset testing](docs/ROOM-XR.md) before hosting a demo.

## 0.18.0 source release

See the [locked 0.18.0 source](docs/RELEASE-0.18.0.md) for installation, verification and rollback. The [revised roadmap](docs/ROADMAP.md#next-roadmap) assigns hardware qualification, shared XR, PICO 4 testing and desktop delivery to 0.19.0 and Steam in 0.20.0. External project management and production Cinemo integrations are parked. Existing games retain their engine pins.

## 0.17.0 source release

See the [0.17.0 release record](docs/RELEASE-0.17.0.md) and its [workspace guide](docs/WORKSPACE-017.md) for the previous release.

## Active next-release plan

See [Maverick IDE roadmap](docs/ROADMAP.md), [AI game workflow competitor review](docs/AI-GAME-WORKFLOW-COMPETITORS.md), and [MCP/skills lifecycle](docs/AI-MCP-SKILLS.md). These are planned/acceptance requirements, not claims that every capability is currently shipped. Games remain independent of the IDE.
