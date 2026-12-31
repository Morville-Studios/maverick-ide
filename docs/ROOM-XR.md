# Room VR recovery and rollout

On HTTPS or localhost, choose **Enter VR** after closing the game menu. Use either thumbstick to move, either trigger to jump and the headset menu to exit. Center the sticks and release the triggers after an overlay. A partial overlay keeps both eyes drawing while simulation pauses. Fully hidden sessions may stop drawing. Desktop play and re-entry use the same game state and checkpoint. Denial or a tracking timeout restores the entry button. For a lost graphics device, press R on desktop to recover before retrying.

## Engine decision, 31 December 2026

The [0.19 review](XR-019.md) verified all four functions in published Maverick 1.3.0. New VR games now import the managed API. Existing projects keep their original pin and generated sources until explicitly migrated. The 0.18 source lock remains on 1.2.1.

The wizard now emits only the shared XR adapter. Maverick 1.3.1 handles permission, reference space, scheduling, visibility and loss recovery. Room supplies the camera rig, controls, cue texture, shading, scale, desktop pause and resume. The shared manager owns the returned headset. Game resources follow the session abort signal. Previously generated files and project pins are never rewritten.

## Release gate and verification

On 29 December the 1.2.1 standalone Signal Run ZIP and preview passed desktop play. The exported build passed simulated WebXR checks covering Enter VR button hit testing at 360 × 480 and 1280 × 720, denied permission, setup failure, first and later tracking stalls, two-eye rendering during overlays, held-stick suppression and controller-only completion across exit and re-entry at checkpoint three. The test also checked page teardown and a desktop launch without XR. Unit tests covered a replaced canvas during permission and context loss without another frame. All 13 independent starter variants built and played. These results establish functional behavior on this browser. They do not measure headset performance or the impact of a future dependency upgrade.

**M11.6 · Physical PICO 4 gameplay confirmed.** The owner played the [public Signal Run demo](https://maverick.morvillestudios.com/signal-run/) on a PICO 4 and reported that it worked well. The exact portal build, device settings, measured performance and individual recovery checks were not reported. This is evidence for the hosted demo only.

For the next published engine candidate, follow these steps.

1. Check `npm view @morvillestudios/maverick dist-tags versions --prefer-online` and inspect the published declarations and all four runtime exports. Update IDE, lock, wizard and managed fixture pins together. Check version-specific bundle rules and compare largest chunk, total JS and gzip with the previous pin and the 1.3.0 ceilings. Revert these pins and corresponding rules together if verification regresses.
2. Run `npm test` and `npm run verify:room`. Verify the exported game uses the named manager imports and has no private XR frame loop. The 0.19 checks ran the published 1.3 manager with simulated headset input, including stereo overlays, re-entry and checkpoint recovery. The production fixture reports the installed renderer version. Repeat the standalone starter, player and wizard checks with the release candidate.
3. **Repeat physical PICO 4 qualification on the candidate.** Serve the exported game over HTTPS. Record device firmware, browser, build and measured frame cadence. Verify the button fits, deny then retry, inspect both eyes and cue legibility, use both sticks and triggers, open and dismiss system UI while holding a stick, exit at checkpoint three, re-enter and finish. Check comfort and desktop fallback. Record results separately from simulated WebXR.
