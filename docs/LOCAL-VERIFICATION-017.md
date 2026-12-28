# Maverick IDE 0.17.0 local acceptance record

28 December 2026, Windows. The owner authorized private inspection and testing of related projects and sample deliveries. All checks used disposable projects, local sample data and the installed Maverick 1.1.0 package. No sibling implementation entered the game or CI.

## Acceptance record and deferrals

The owner moved creative approval, character distribution rights and physical headset testing to the [next roadmap](ROADMAP.md#next-roadmap). These items remain unapproved or untested and do not gate the 0.17.0 IDE source release. No private review project or external sample delivery is included in the release.

| Work | Classification and evidence | Remaining decision, owner and fallback |
| --- | --- | --- |
| A3 asset pipeline | Technical checks passed with two private Avatarium casts and four tiers of a separate device pack. The review copy contains a proposed style guide and two unapproved provenance records. | The owner reviews the look, confirms the intended usage rights and approves or replaces the two cast entries. Retain private review status until then. |
| A5 tool and skill adoption | Resolved for local technical verification. Both client probes and independent agent replay passed. | External adoption, Claude Desktop and model-driven Claude editing remain unmeasured. The official SDK test continues covering the complete tool inventory without accounts. |
| R1 creator journey | Studio and web play passed on two real casts. A clean installation reproduced the first build. | The creator reviews the six-cue loop, navigation, grading of missed inputs, character movement and framing. Keep the test triage and actual creator acceptance distinct. |
| M11.6 device evidence | PC observations below. | Worn-headset evidence needs a tester using the target device. Leave headset controls unmeasured. The Pico 4 asset manifest alone provides no such evidence. |
| Cinematic integration | A silent Cinemo MP4 and WebM both played. No provider-issued delivery manifest accompanied the study. | Cinemo owns provider metadata and the rights holder approves delivery. Use the documented local QA envelope for private testing. End-to-end character identity across the unrelated study and game remains unverified. |

## Signal Run

The [pinned cast journey](../tools/qa/fixtures/room/README.md#run-the-same-pilot-with-a-reviewed-character-build) used both Actions archives listed in the Avatarium sample inventory. Use the manifest paths relative to the private sample root and the corresponding reviewed digest.

| Manifest | SHA-256 | Web ZIP bytes |
| --- | --- | ---: |
| `.artifacts/actions-13/glbs/manifest.json` | `10d4e8dd716ee54f081d06c8cd5ea76c5bf2db42d38a44f54e003cbd7587cf7d` | 17,979,298 |
| `--lod/glbs/manifest.json` | `7c13cfe37978022a0bae8eb910c5e393ca0adc09ac1d5a38b70806a26b1fa399` | 25,117,587 |

Both runs verified player and patrol identity, exact gameplay model bytes, a gameplay to crowd swap and return, camera cuts, seek, skip, 1080p resume and 4K readback. Each completed the wrong-input, recovery, finish and restart sequence in Room Studio and standalone production. The private Actions 13 review copy passed offline npm ci, npm test and npm run build. All 18 files in dist matched the first export by relative path and SHA-256. The project includes its lockfile, source license, private asset restrictions, asset hashes and issue history.

The table reports fresh builds after binding the Actions clips through the inspector. Each pilot ZIP grew by 36 bytes after the bindings were saved. Both journeys reopened two unapproved provenance records in Creation plan and checked that CAST-REVIEW.json stayed out of the ZIP. The Actions 13 run reproduced the review project's scene data and model identities. The patrol's JSON property order differed because the inspector applied the bindings before serialization.

Separately, the town tutorial's Celia device build passed the cast grant preview and digest checks for gameplay, crowd, RTS and cinematic tiers with the installed engine. Manifest SHA-256 was `c873aeebfb93275402eacc14995f38f5a9f6536d8e7d2ed87f4552c1168c9723`. This verified file and clip compatibility only.

## PC play observations

The Actions 13 web export ran in headless Edge 159.0.4402.78 on Windows 10.0.26300, Ryzen 7 5700G with Radeon Graphics, WebGL2 via ANGLE D3D11. The viewport was 1000 × 600 at device scale 1. After changing the two independent settings and waiting 1.2 seconds, the probe played D, W, Space, D, A, S, Space, Space with releases, including one deliberate miss and restart. All nine combinations completed without browser exceptions.

The initial cast lacked conventional idle and walk clip names. After the byte-for-byte reproduction check, the private review game bound idle to `crouch`, walk to `crouchWalk` and run to `sprint` on both actors through a revision-checked Room save. No jump clip was supplied. The simulation handles jump movement. The updated game passed its own tests and production build and repeated the full play sequence across all nine combinations.

Each cell below gives median and 95th percentile browser animation callback intervals in milliseconds, then the number of intervals for the updated review build. Each setting had one short run. These figures concern browser scheduling. They cannot establish GPU frame time, a sustained frame rate, Device Score or minimum requirements.

| Graphics | Low 648 × 361 | Medium 798 × 444 | High 998 × 556 |
| --- | --- | --- | --- |
| Performance | 9.5 / 10.2 (220) | 9.5 / 10.0 (216) | 9.5 / 10.1 (215) |
| Balanced | 9.6 / 10.1 (206) | 9.6 / 10.1 (216) | 9.5 / 10.1 (203) |
| Quality | 9.5 / 10.0 (246) | 9.6 / 10.1 (212) | 9.5 / 10.1 (205) |

## Verification totals

All 15 [CI commands](../.github/workflows/ci.yml) passed locally, including 112 unit tests, the three packed pilots and all ten Studio probes. The official MCP client exercised all 28 tools and three workflows. The extended client check ran with Codex and Claude Code enabled. All 13 starter configurations built and played in isolation. Each matched the preceding 0.17.0 verification run for largest chunk, total JS and gzip bytes with no Vite size warning. No dependency changed during this review. Native delivery playback and save restoration were verified on Windows only.

## Independent checks

An independent in-session agent followed [scenario-replay](../skills/scenario-replay/SKILL.md) via official SDK stdio on stage 37 with seed 112358. A damaged checkpoint diverged at tick 2 despite an identical final state and four passing scalar checks. Two clean replays and stored inspection agreed. The agent corrected an initial expectation of tick 3 after inspecting zero-based checkpoints. The completed receipt has three steps and a test flag. See the [client report](MCP-SDK-DECISION.md) for Codex and Claude Code coverage.

Independent inspection found MP4 output in the Cinemo samples. The original silent H.264 study failed the prior WebM-only grant. The IDE now recognizes [MP4 file type brands](https://mimesniff.spec.whatwg.org/#signature-for-mp4) and preserves the supplied bytes. This avoids creating a second encoded copy or requiring a converter. The original 1,547,131-byte study (SHA-256 `f523fd026d34d925b0205ef17dedaebf72e6eaa7678a09afe2812e053ad0d03f`) and a temporary WebM derivative passed 1280 × 720 playback, pause, opening trigger and withdrawal. The included media remain private. Keep any existing MP4 deliveries before reverting to a WebM-only IDE, since that version cannot inventory MP4 rights records.
