# Signal Run performance review for 0.18.0

## Scope and decision

Keep minimum and recommended hardware requirements **unverified**. The approved Actions 13 controller export runs Maverick 1.1.0. This review uses the 1.2.1 analysis API on captures from that preserved build. It measures desktop gameplay. It cannot establish a speed difference between engines, qualify a headset or transfer ratings to a different game build.

On 29 December 2026 all 18 files matched the private export manifest, SHA-256 `5cf70c4fef69cb0f10cc7d3dc5571312546caec5d0d29b860b4d6856b6fd00cf`. The Room digest was `680787e00768bd1b5512a2dc75752a77a69d7c527373cecf7122a45e48dea247`. No approved character asset, project pin or published site was changed. Use the [project ledger](WORKSPACE-018.md#review-a-game) for owner decisions.

## Measurement method

The host was Windows 10.0.26300, Ryzen 7 5700G, 29,953,200,128 bytes of system memory and an NVIDIA GeForce RTX 3060. Headless Edge 159.0.4402.78 used WebGL2 via ANGLE D3D11. The viewport was 1000 × 600 at device scale 1 with a 60 Hz target. Other local verification workloads can contend for resources. No exclusive hardware reservation was made.

The loopback server served verified bytes from memory with caching disabled. A fresh page loaded the normal game for each run. The test changed the existing quality and render-scale controls, waited 1.2 seconds, then played D, W, Space, D, A, S, Space, Space with key releases. It checked the checkpoint, deliberate miss, recovery, completion and restart. It repeated the sequence for at least ten seconds per run and one minute for Quality High. Startup was recorded before changing the selected settings, so only an aggregate startup figure is appropriate. These are cold page loads in a reused browser with an in-memory server. First draw is the first WebGL submission, which may precede complete model presentation.

The probe wrapped existing WebGL calls and used [asynchronous GPU timer queries](https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/). Disjoint or unmatched timings cannot supply a complete GPU series. [Animation callback intervals](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame) include scheduling effects. They cannot establish physical display cadence. Timer queries add overhead. No comparison with the earlier short, uninstrumented [0.17.0 observations](LOCAL-VERIFICATION-017.md#pc-play-observations) is valid.

The [published analyzer](GAME-ANALYSIS.md#supply-game-evidence) provides percentiles and evidence checks. A separate browser profiler observes submissions and intervals. A local scoring algorithm would duplicate Maverick's grading rules. Callback wall time includes rendering, driver and scheduling time. Submitted vertex and index buffer sizes exclude textures, JS objects, driver allocations and process overhead. Consequently neither is supplied as simulation CPU time or incremental working-set memory. All measurements are private review evidence. No runtime or package dependency was added.

## Desktop results

Five completed captures per setting yielded 805 relay rounds, 75,178 frames and 719.73 seconds of samples. The table gives the median of each run's 95th percentile callback interval, the median reported GPU measurement and maximum per-frame submissions. A draw means a WebGL draw call, including repeated passes. The longer Quality High captures explain its higher round count.

| Profile | Scale | Rounds | Interval p95 (ms) | GPU (ms) | Draws | Triangles |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Performance | Low | 54 | 8.5 | 1.73 | 65 | 118,886 |
| Performance | Medium | 56 | 8.4 | 2.08 | 65 | 118,886 |
| Performance | High | 57 | 8.4 | 2.58 | 65 | 118,886 |
| Balanced | Low | 60 | 8.4 | 1.56 | 65 | 118,886 |
| Balanced | Medium | 60 | 8.5 | 2.00 | 65 | 118,886 |
| Balanced | High | 58 | 8.5 | 2.61 | 65 | 118,886 |
| Quality | Low | 53 | 8.5 | 2.25 | 114 | 189,092 |
| Quality | Medium | 60 | 8.4 | 2.66 | 114 | 189,092 |
| Quality | High | 347 | 8.5 | 3.22 | 114 | 189,092 |

First draw ranged from 715 to 15,112 ms with a median of 1,093 ms. Each load reported 22,313,389 encoded bytes. Peak tracked geometry buffers were 3,116,124 bytes. Lower resolution reduced GPU time at all three profiles without reducing the submitted geometry. Compare Balanced and Quality on the intended device before choosing a shipping default.

The first batch disconnected during measurement. The resumed probe skipped completed files and wrote the remaining captures. Its final browser shutdown exceeded the test deadline. The process and descendants were checked separately before removing the profile. All 45 saved reports passed the sample-count and scenario assertions. All 45 remain incomplete for requirements generation because simulation CPU and incremental memory are missing. No hardware minimum or recommendation was generated.

## Close-ups and scenery

Separate Quality High probes changed camera position and held the second actor in place in the in-memory Room response. The scenery probes omitted actors, particles and spinning objects. The floor probe also omitted the other static objects. These diagnostic views are excluded from the gameplay matrix. Each row records one first submission and the draw counts observed both before and after the game's R graphics restart.

| View | First draw (ms) | Draws | Triangles | Peak tracked geometry bytes |
| --- | ---: | ---: | ---: | ---: |
| First actor, low camera | 2,227.7 | 86 | 154,168 | 3,116,124 |
| Second actor, front camera | 1,903.3 | 88 | 153,750 | 3,116,124 |
| Floor only | 225.7 | 3 | 26 | 980 |
| Static set including floor | 182.6 | 9 | 98 | 980 |

The canvas returned at the same dimensions in each view. Faces, hair, clothing and the second actor's glasses remained visible after restart. The first actor's fringe obscured one eye in both captures. Both actor views completed a relay after recovery. Each static view produced byte-identical before and after screenshots. The extra scenery added six draws and 72 triangles. Equal tracked buffer peaks cannot establish equal total memory consumption. The preserved export still displays a WebGL2 requirement message while WebGL2 is active. Check the current template separately.

## Browser memory follow-up

Three fresh Edge profiles per view supplied a separate Windows diagnostic. For each profile, sum [private bytes](https://learn.microsoft.com/en-us/dotnet/api/system.diagnostics.process.privatememorysize64) across Edge processes carrying the unique profile argument, including the launched browser. Subtract the corresponding blank browser sample. Wait two seconds after loading and after restart, completing a relay before each full-game observation. The table reports median deltas in MiB. These are point samples. They include browser overhead and exclude shared pages and processes without the profile argument.

| Quality High view | Loaded | After restart |
| --- | ---: | ---: |
| Floor | 167.6 | 155.0 |
| Static set | 163.9 | 164.1 |
| Full game | 674.2 | 935.4 |

The floor and static ranges overlapped. No incremental scenery cost can be resolved from these samples. The original draw probe held a reference to each observed canvas, which could delay reclamation after a restart. Treat the single-restart column as potentially inflated.

A separate full-game run tracked canvases weakly, waited four seconds and played a relay after each restart. The loaded delta was 686.9 MiB. Six restarts yielded 735.2, 760.8, 760.5, 737.6, 820.8 and 816.0 MiB. After 30 seconds and another successful relay the delta was 685.8 MiB. This run did not show continuous growth. Process counts changed during sampling and the observation windows differed. These measurements cannot rule out a leak, establish peak game memory or supply a qualified memory limit.

## Sustained desktop timing

Maverick's `sustainedDeviceRun` evaluated 15 one-minute windows at Quality High. The first run overlapped local verification. It completed 1,092 rounds and 105,047 intervals with no page visibility interruptions. Minutes 1–12 passed. Minutes 13–15 failed with p99 intervals of 33.2, 41.9 and 33.4 ms. The completed run therefore **failed** the timing check. Concurrent work is a possible confounder. The data alone cannot identify the cause.

With all other QA jobs stopped, the repeat **passed all 15 minutes** with 1,172 rounds, 107,929 intervals and no visibility interruptions. Minute p95 values ranged from 8.5 to 8.6 ms and p99 from 8.6 to 8.7 ms. The earlier slowdown did not recur. Both runs used the same export and measurement protocol. The final scan found no owned processes or temporary profiles. Use a dedicated run for future timing comparisons and retain the concurrent result for investigating contention.

This covers one desktop configuration. Before setting requirements, the game developer needs aligned simulation CPU timings and incremental memory measurements for the target build, repeated on representative machines and headsets. The preserved export does not expose those counters. Keep its pins and assets intact and collect the missing measurements on an instrumented game build.
