# Developer game analysis

## Run from the IDE

In **Projects**, inspect a trusted project, choose **Trust and open**, then expand **Game benchmarks and performance audit**. Enter project-relative paths with forward slashes. The browser can download reports and review artifacts. Keep them in a private evidence folder outside the public game assets. The IDE leaves game source and settings unchanged. Plans and scenery modules are executable game code and can have side effects. Inspect them first.

Agents can invoke `maverick_ide.analyze_game` with an `--execute` grant, the current `projectId` and `revision`, and these fields. A write grant is unnecessary. Files are limited to 8 MiB each, checker output to 4 MiB, and each local run to ten minutes. MCP has a smaller response limit. Use individual scenario reports for large runs. Cancellation stops the direct checker process. Plans should clean up any separate jobs they launch.

| Command | File | Additional fields and result |
| --- | --- | --- |
| `benchmark` | Trusted `bench.mjs` exporting a default BenchmarkPlan | `preset`, optional `scenario`. Runs `maverick-check benchmark`. Expand each report for metrics, limits, confidence and downloads. |
| `presets` | The same plan | `preset` for minimum, `other` for recommended, `calibration` for the measurement protocol revision. Calls `benchmarkGame` for both and `draftGameRequirements` when checks pass. Download the evidence separately from the draft. |
| `draft` | A paired evidence JSON file | Calls `draftGameRequirements` on existing evidence. Minimum and recommended must be distinct presets on the same game, assets, engine and display. |
| `compatibility` | Before evidence JSON | `other` points to after evidence JSON. Add optional `profiles` entries containing `label` and `score` to that second file. `compareGameRequirements` highlights raised grades, limiting scenes and affected sampled profiles. Empty profile lists cannot establish hardware coverage. |
| `limits` | One GameReport JSON file | Runs `maverick-check limits`. Resolve missing evidence and failed budgets before signoff. |
| `compare` | Before GameReport JSON | `other` points to the after report. Runs `maverick-check compare`. Match the display, scenario, preset, fixture, seed and tick rate. Change the game or engine separately. |
| `scenery` | Trusted `scenery.mjs` exporting a default Three.js group | Uses `inspectScenery3D` with the game's installed Three.js. See eligible groups and excluded children. Copy the `scenery` member into the corresponding audit scene. |
| `audit` | JSON with `report`, `scenes` and optional `sources` | Runs `maverick-check audit`. Findings give locations, evidence and suggested actions. Review and measure before changing the game. |

### Supply game evidence

Use the installed `@morvillestudios/maverick/analysis` declarations. A plan owns its clean scenario start, sample capture, raw references and omissions. The following offline example reads your collected data. Replace the identifiers and display dimensions with those of the actual capture. Scope every preset and scenario to a directory you control. The files must come from the same run and machine as the matching calibration.

```js
// bench.mjs in a trusted game
import {readFileSync} from 'node:fs'
function read(preset, name) {
  if (![preset, name].every(value => /^[a-z0-9-]+$/.test(value))) throw Error('Invalid capture name')
  return JSON.parse(readFileSync(new URL('./evidence/' + preset + '/' + name + '.json', import.meta.url)))
}
export default {
  engine: '1.2.1', build: 'game-12', assets: 'cast-4', fixture: 'harbor-3',
  profile: {mode: 'pc', backend: 'webgl2', width: 1280, height: 720, hz: 60},
  seed: 7, tickHz: 60, limits: {draws: 150, frame95: 17},
  omit: {combat: 'This game has no combat'},
  calibration: preset => read(preset, 'device-score'),
  run: (scenario, preset) => read(preset, scenario)
}
```

Record ordinary gameplay for menu, cold-start, typical, densest, combat, effects, traversal, transitions and extended. Explain omissions in `omit`. For each GameCapture supply `raw` references, `outcome`, presentation intervals in `framesMs`, matched `cpuMs` and `gpuMs` arrays and `peaks` with `memory` (incremental bytes), `draws`, `triangles`, `actors`, `stalls`, `startup` (ms) and `download` (bytes). Keep unknown measurements absent. The engine calculates percentiles and flags incomplete evidence. Use a separate replay plan for debugging. Its timing cannot qualify game requirements.

Checking **I verified this timing runner** passes `qualified: true` for timing limits only. It does not certify hardware or promote a draft. A single scenario, a debugger run or a synthetic test cannot certify gameplay. Collect separate PC and VR profiles, repeat five times per profile, review sustained sessions on real hardware and explicitly approve requirements before shipping. A failed limit or unusable comparison returns `ok: false` and preserves the findings.

For audits, give each scene a `location`. Supply `textures` as pairs of `contentKey` (content and sampler identity) and `allocation` (distinct live resource identity). Include optional model locations, triangles, tier counts, threshold and late shader counts. Each source entry contains a relative `path`, explicit `role` and `source` text. Only `runtime` files trigger the duplicate-helper scan. Treat games' rules, adapters and specialized code according to their actual ownership. Keep sensitive source files and raw capture data out of portable reports.

## Verification

Run `node --test tools/editor/test/game-analysis.test.mjs` and `npm run verify:workspace`. The test plan in `tools/qa/fixtures/benchmark-plan.mjs` uses synthetic measurements. It covers report shape, unavailable grades, calibration and command behavior only. All eight operations also passed through the local Project hub and the MCP stdio client in a disposable game with the published package and matching lock integrity. A separate production launch in headless Edge supplied 60 presentation intervals plus startup and transfer observations. The checker correctly reported incomplete evidence and returned no draft when CPU, GPU, memory and scene counters were absent. No sustained hardware qualification or speed comparison was performed.

## Decision record · 29 December 2026

The owner selected `@morvillestudios/maverick@1.2.1`. The [registry](https://www.npmjs.com/package/@morvillestudios/maverick/v/1.2.1) reported this as the latest stable release. The [changelog](https://github.com/Morville-Studios/maverick/blob/master/CHANGELOG.md) identifies 1.2.0 as published under 1.2.1 and 1.3 as development. Follow the [headless checks guide](https://github.com/Morville-Studios/maverick/blob/master/docs/HANDOFF-120.md#headless-checks) against the 1.2.1 declarations. The local 1.1.0 package had Device Score and lacked the analysis entry and checker. A hardware probe cannot infer the cost of playing a game.

The MIT package supplies the checker, benchmark, comparison, requirements and scene inspection APIs in one distribution. It keeps Three.js 0.180.0 and the IDE's Node range. The registry returned no deprecation and npm audit reported zero known vulnerabilities. No formal support window or separate GitHub release was verified. The repository issue query surfaced no open report to address here. Do not assume local code is safe because the dependency audit passed.

Reuse the game's installed tool and public analysis export. Browser profilers can supply raw evidence but do not validate Maverick profiles or coverage. A second scorer would risk inconsistent grades and extra maintenance. Preserve existing games and refuse unavailable tools. Run each check in a bounded child process outside the IDE, without shell commands or auto-installation. Process startup adds developer-tool latency. Timing samples come from inside the game plan. This introduces no runtime dependency in shipped games. Roll back by removing the IDE orchestration and keeping the game's original pin and local evidence.
