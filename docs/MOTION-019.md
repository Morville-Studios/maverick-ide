# 0.19.0 · CIN-MOTION-01 and CF-IDE-02

30 December 2026 · Windows x64, Node 22.12.0. Private local checks only. The actor import defect is reproducible separately from the [walking greeting](ROADMAP.md#cin-motion-01). Neither source rights nor a successful load establish motion quality.

## CF-IDE-02 · Manual cast selection

**High priority, IDE owner.** Cat Fighters 0.1.0 reported that a reviewed manual four-tier export loaded in Room Studio but failed through MCP. IDE 0.18.0 `tools/cast-grant.mjs` passed every build to `deviceCharacter3D`. A manual build has entries but no device policy. The same failure occurred before any write on the single-tier Round 295 delivery under installed Maverick 1.2.1 and isolated 1.3.0 (`build.characters.filter`).

Both [published 1.2.1](https://www.npmjs.com/package/@morvillestudios/maverick/v/1.2.1) and [1.3.0](https://www.npmjs.com/package/@morvillestudios/maverick/v/1.3.0) expose `castEntry` and `deviceCharacter3D` through `/production`. Checked both installed declarations and implementations, the [consumer brief](https://github.com/Morville-Studios/maverick/blob/master/docs/AI-GUIDE.md#morville-consumer-capability-brief) and the existing Signal Run selection workflow. Context7 had no matching product guide. The IDE now uses the game's own `castEntry` for an explicitly requested manual member and tier. Device packs retain `deviceCharacter3D`. A broken device declaration cannot fall through to the manual path. No invented distance policy, custom parser, asset conversion or new dependency.

Run `node --test tools/editor/test/motion-019.test.mjs` without private inputs. Tests cover single and multiple manual tiers, mismatched project and revision, missing and ambiguous entries, incomplete device metadata, changed bytes and stale grants. The existing MCP check separately covers complete device packs, apply and undo.

Run `node tools/qa/motion-019-cast.mjs "/review/deliveries/v2/build/manifest.json"` with the approved Cat Fighters v2 manifest SHA-256 `ec7669ef0013340d548b69249380d344e5de995695724ca7eca08ee77a6e4ffb`. The private check grants each explicit selection, verifies the original bytes, replaces each actor in memory and validates Room JSON after every round trip. All eight original models passed on 1.2.1 and 1.3.0, two actors across cinematic, gameplay, crowd and RTS. This tests the import handler in memory. No live game edits, automatic LOD selection or artistic review. To roll back the IDE change, use Room Studio's manual cast import and keep existing game assets, saves and pins.

## CIN-MOTION-01 · Private reference preflight

Use the two explicit inputs below from the approved review libraries. Do not commit or redistribute them. In a trusted checkout with the IDE dependencies installed, run the following locally.

```sh
npm run qa:motion -- "/review/Concert-v1-r1/round295/celia/build/manifest.json" "/review/renderTour/stageStride295/final/angles.json"
```

The script checks these immutable inputs before building a disposable independent game.

| Reference | SHA-256 |
| --- | --- |
| Celia Leung, Avatarium 0.14.0-rc.1, Round 295 manifest | `dbf0b31776760a664965c2cbc82fca306cb8c9a5710ecd2ec160b1a0e1b12db4` |
| Cinematic GLB, 34,071,772 bytes | `fc03ce1ea9bb7d7dbb5d5ac3564e19ce9583ac19afd95e60576ea10838e35e61` |
| Bone-bound physics sidecar | `20306fb5132ca16e93aa0c1c7627322be4f063b6589730de50b0e1ed0245acbd` |
| Cinemo stageStride295 final positions | `3d5f4ad38d31424cfd065f6f3b44667ce8f0041efe3a704a7bac4cb82389e5b4` |

The source manifest revision is `160ac0db09dbcd40b06c833a632aa659f12fe38a74ebdc3c1de93143b871dca3`, base `7f371d96771ca163eb5cfa2d67a76b5223735b14`. All first 55 joint names match studio-55 v1 in order. The GLB preserves 95 joints and 68 morph names. Its rig declares metres, right handed, +Y up, +Z forward, local xyzw rest offsets. The sidecar has 28 shapes and matches the binding and asset IDs. This delivery contains idle, face_concertProbe, face_concertStack, face_concertPartial, face_vowelStudy, face_vowelBaseline and face_vowelStress.

The 18–38 s reference contains 480 frames at 24 Hz. Pivot frame 260 has yaw 0.802803 rad. The root moved [4.227168, −0.006791, 0.015673] m from frame 294 to 449. These are archived positions. They do not supply the complete local rotations or prove shoe contact. Verified that the donor and fitted rehearsal GLBs have different digests from the approved source. Neither was substituted.

**Technical result.** On both 1.2.1 and 1.3.0 the independent game test and production build passed. The exported Room JSON reopened and validated, and the GLB digest matched. Local preview and standalone production each loaded the full GLB and created a Room canvas without observed runtime exceptions. The isolated browser exited and its profile was removed. Retain 1.3.0 for this consumer path. It preserved the validated behavior with no observed regression. Both versions need the same IDE routing correction. This comparison does not measure visual quality or performance. See [the engine review](XR-019.md) for the wider upgrade decision.

**Open, high priority.** Reviewed Avatarium MOTION-EXCHANGE and NEXT-VERSION, Cinemo 0.3.0 NEXT-RELEASE and PERFORMANCE-REUSE, and Maverick's engineering CONSUMER-CHECKPOINT. The first missing input is a portable walking greeting with producer-authored channel ownership, signed ranges, exact wardrobe and stance windows. Avatarium owns those assets. Cinemo owns the directed layers and saved, reopened timeline and final export. Keep motion sampling, constraints and writer conflict checks in Maverick. No new runtime defect was established. The IDE must repeat the [matched consumer matrix](ROADMAP.md#cin-motion-01) when the delivery exists. Include the deliberate slipping control, between-key heel and forefoot measurements, grip and speech timing, stepped and normal-speed visual review and separate artist acceptance. Keep the approved originals unchanged.
