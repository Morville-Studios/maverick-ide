# Signal Run desktop measurements for 0.19.0

**M11.6, 30 December 2026.** The nine desktop settings have per-frame simulation timings and incremental browser memory diagnostics. Keep minimum and recommended requirements **unverified**. The test covers the approved private Actions 13 export with Maverick 1.1.0. A new build, a different desktop or a headset needs its own measurements.

## Reproduce locally

Use an owner-approved copy of the [0.18.0 fixture](PERFORMANCE-018.md) and a trusted local IDE checkout. The directory must contain the original `controller-files.json` and `controller-review/dist`. The script pins the manifest SHA-256 to `5cf70c4fef69cb0f10cc7d3dc5571312546caec5d0d29b860b4d6856b6fd00cf` and checks all 18 files before serving them on loopback. Keep the files private. The commands below use the original local archive path and write separate, ignored evidence directories. Close competing GPU jobs before measuring.

```sh
node --test tools/editor/test/performance-019.test.mjs
node tools/qa/performance-019.mjs .artifacts/SignalRun-VR-018 matrix
node tools/qa/performance-019-recheck.mjs "$MATRIX_DIRECTORY"
node tools/qa/performance-019.mjs .artifacts/SignalRun-VR-018 views
node tools/qa/performance-019.mjs .artifacts/SignalRun-VR-018 sustain
```

Set `MATRIX_DIRECTORY` to the evidence directory printed by `matrix`. The [profiler](../tools/qa/performance-019.mjs) uses the existing isolated browser and player sessions. Each launch records the browser PID, profile, host and port, closes its resources in a finally block and checks profile and process removal. `smoke` shortens the two Quality High captures for instrument checks only. The full matrix runs the original Quality High control, followed by the nine settings. Quality High runs for at least one minute, other settings for at least ten seconds each. Every relay checks the deliberate wrong input, checkpoint, recovery, finish and restart.

Use this PowerShell loop for four additional matrices on the same host after other verification finishes. Keep the original evidence directory alongside all four printed paths. Run the recheck on each path with the matching analyzer and compare per-preset results. A matrix took about five minutes here. Keep any failed or interrupted captures separate.

```powershell
foreach ($repeat in 2..5) {
  node tools/qa/performance-019.mjs .artifacts/SignalRun-VR-018 matrix
  if ($LASTEXITCODE) { throw "Matrix $repeat failed" }
}
```

The host was Windows 10.0.26300, Ryzen 7 5700G, 29,953,200,128 bytes of system memory, RTX 3060 via ANGLE D3D11 and Edge 159.0.4402.78. The viewport was 1000 × 600 with device scale 1. Low, Medium and High rendered at 648 × 361, 798 × 444 and 998 × 556 respectively. The target was 60 Hz. Other local QA could contend for resources. No exclusive hardware reservation was made.

## Measuring the missing counters

The IDE owns the test and the installed Maverick analyzer owns metrics and ratings. The probe times only the existing simulation call in the verified game entry module, in memory. It requires one exact call site. A different export fails the digest check and needs separate review. The instrumented module's SHA-256 was `61ffb012ed0ea290c54f83078d38ca002365f9ece28a3bdef4081f38c3d73089`. Serving the original module for the control leaves the simulation counter absent. The game files, models, settings defaults and engine remain untouched.

Using [performance.now](https://developer.mozilla.org/en-US/docs/Web/API/Performance/now) in an isolated page keeps the timer finer than short game updates. Simulation time sums synchronous wall-clock intervals around fixed updates within each drawing callback, including scheduling delays within those updates. It excludes scene preparation and rendering. Frames with no update retain zero. The capture retains every frame and omits the GPU series if any [timer query](https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/) is missing or disjoint. Unit tests cover both cases. The raw rows contain interval, whole callback time, calls, triangles, GPU time, simulation time and step count.

The previous process-wide memory probes included unrelated browser overhead. The new [DevTools heap samples](https://chromedevtools.github.io/devtools-protocol/tot/Runtime/#method-getHeapUsage) use a blank, same-origin page after garbage collection as the baseline for each run. Read used JS heap and backing storage before the first relay and after each complete relay, then sample again after garbage collection. These are separate deltas. Their maxima can occur at different times. The figures include probe allocations, miss short-lived peaks, omit GPU allocations and cannot establish which pages were touched during simulation. Do not enter them as the Device Score live working set. This avoids introducing a memory estimator or a second grading algorithm.

## Desktop evidence

One matrix covered 176 timed rounds, 17,247 frames and 8,673 fixed updates, plus 65 uninstrumented control rounds. The control retained the WebGL and heap probes. The table reports published analyzer p95 values in milliseconds and the largest sampled increase in JS heap in MiB. Backing storage rose by 92.74 MiB at peak and by 83.09 MiB after collection in each row. Retained JS increases ranged from 9.04 to 10.20 MiB.

| Setting | Frame interval | Simulation | GPU | JS heap |
| --- | ---: | ---: | ---: | ---: |
| Quality High control | 8.545 | unavailable | 2.439 | 25.49 |
| Performance Low | 8.540 | 0.225 | 0.314 | 17.71 |
| Performance Medium | 8.535 | 0.200 | 0.844 | 16.87 |
| Performance High | 8.525 | 0.215 | 2.048 | 16.63 |
| Balanced Low | 8.555 | 0.210 | 0.362 | 16.69 |
| Balanced Medium | 8.540 | 0.160 | 0.827 | 17.80 |
| Balanced High | 8.565 | 0.230 | 0.539 | 16.78 |
| Quality Low | 8.535 | 0.150 | 2.104 | 17.99 |
| Quality Medium | 8.535 | 0.140 | 2.899 | 19.36 |
| Quality High | 8.515 | 0.110 | 3.170 | 25.26 |

Quality High GPU p95 differed by 0.731 ms between control and timed runs. Balanced High recorded a lower GPU p95 than Medium. One run per setting with other work on this machine cannot establish either effect as a performance change. Frame intervals measure callback scheduling. First WebGL submissions ranged from 997.5 to 1,991.8 ms. All loaded the original startup defaults before changing settings. The control downloaded 22,313,389 encoded bytes. Instrumentation added 107 bytes. Quality reached 114 calls and 189,092 triangles per frame. Other profiles reached 65 and 118,886, matching the earlier review.

**Analyzer upgrade verdict.** Rechecking the control and all nine stored 1.2.1 reports with published Maverick 1.3.0 produced identical reports, including the incomplete results and absent requirements drafts. Keep the updated analyzer for this workflow. This comparison measures report compatibility only. It cannot establish a runtime speed difference between engine versions. The evidence directory was `.artifacts/performance-019-ivkmyo`.

## Close-ups and restart

The diagnostic views reuse the two reviewed camera placements, a stationary second actor and separate floor and static-set scenes. The test changes only the in-memory Room response. Both actor views completed a relay after restarting graphics. Peak calls and triangles matched the [0.18.0 review](PERFORMANCE-018.md) before and after restart. The table uses post-collection increments over the blank page in MiB.

| View | First draw ms | Calls | Triangles | Loaded JS | Restart JS | Loaded backing | Restart backing |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| First actor | 1,774.0 | 86 | 154,168 | 9.344 | 9.535 | 83.094 | 83.094 |
| Second actor | 808.3 | 88 | 153,750 | 9.329 | 9.562 | 83.094 | 83.094 |
| Floor | 252.9 | 3 | 26 | 3.289 | 3.356 | 1.396 | 1.397 |
| Static set | 265.1 | 9 | 98 | 3.364 | 3.483 | 1.396 | 1.397 |

The extra scenery submitted six draws and 72 triangles. A single pair of measurements cannot resolve incremental asset memory. In the inspected before and after frames, the first actor's fringe still covered one eye, the second actor retained glasses, and clothing and hair remained visible. An initial diagnostic camera pointed at the first actor's back. Those screenshots were excluded and the original reviewed cameras restored for the measurements above. Static-set PNGs matched byte for byte. The floor view had 233 differing pixels out of 600,000 after restart, with no apparent loss of geometry. Pixel equivalence remains unproven. The archived player still displays a WebGL2 requirement message with WebGL2 active, as recorded in the prior review. These observations cover the historical desktop views only. Continuous motion and artistic review remain separate. The matching evidence directory was `.artifacts/performance-019-MYFKjv`.

## Sustained Quality High

Maverick 1.3.0 evaluated the preserved export with `sustainedDeviceRun`. All 15 one-minute windows passed for the 60 Hz target, covering 1,055 rounds and 105,785 intervals without visibility changes. The original game module ran without the simulation timing markers. Per-minute p95 ranged from 8.515 to 16.645 ms and p99 from 8.580 to 16.870 ms. Minute six had the highest p95 and p99. A separate browser test overlapped startup. This run cannot establish the cause of any timing variability. Evidence is in `.artifacts/performance-019-yETKNX`. All five test-owned browser sessions closed and a process and temporary profile scan found no leftovers.

## Remaining qualification

Retain private raw captures locally for owner review through release. The [analysis protocol](GAME-ANALYSIS.md) calls for five runs per profile, a calibrated live working-set counter, stalls, scenario coverage and matching Device Score calibration. The archived fixture has no complete game-specific working-set counter. The IDE leaves memory and stall fields absent. Keep all hardware grades provisional until the actual target build supplies those counters, is tested under representative loads and is reviewed on relevant PCs and headsets. A successful controller playthrough on PICO 4 is useful functional evidence but supplies no hardware rating.

## Five runs per setting · 30 December 2026

Completed all five matrices on the preserved build. Each has nine timed presets and a separate uninstrumented control. Rechecking every report passed. Across the 45 timed samples there were 64,091 frames, 43,087 fixed steps and 892 completed rounds. The first pass overlapped other checks. The last four ran serially after functional verification. These are the lowest and highest per-run values, not pooled percentiles.

| Profile and resolution | Frame interval p95 (ms) | Simulation p95 (ms) | GPU p95 (ms) | Peak JS delta (MiB) |
| --- | ---: | ---: | ---: | ---: |
| performance-low | 8.540–16.750 | 0.190–0.240 | 0.314–1.865 | 16.159–17.710 |
| performance-medium | 8.535–16.760 | 0.160–0.295 | 0.844–2.193 | 15.517–17.076 |
| performance-high | 8.525–16.760 | 0.170–0.250 | 1.463–2.935 | 14.733–16.957 |
| balanced-low | 8.555–16.765 | 0.190–0.210 | 0.362–1.781 | 15.302–17.020 |
| balanced-medium | 8.540–16.755 | 0.160–0.250 | 0.827–2.213 | 16.292–17.802 |
| balanced-high | 8.565–16.775 | 0.155–0.330 | 0.539–3.012 | 13.362–17.238 |
| quality-low | 8.535–16.790 | 0.150–0.260 | 2.104–3.137 | 15.679–17.995 |
| quality-medium | 8.535–16.790 | 0.140–0.280 | 1.471–2.899 | 15.978–19.358 |
| quality-high | 8.515–16.775 | 0.110–0.215 | 1.645–3.609 | 23.683–31.014 |

Local evidence folders under .artifacts for review through release are performance-019-ivkmyo, performance-019-0NtgNZ, performance-019-BXPtfi, performance-019-sF9wtL, performance-019-bTMTWB. These measurements do not supply the missing device calibration or working-set and stall data.
