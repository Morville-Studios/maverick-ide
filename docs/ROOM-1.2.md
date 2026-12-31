# Room Studio and Maverick 1.2.1

## Resume an exact simulation tick

In a new Room project, pause Play and open **Simulation checkpoint**. Choose **Capture**, step or play, then pause and choose **Restore**. Stop returns to the beginning. Restore can still bring back the captured tick until the Room changes or the tab closes. The checkpoint uses the installed game's `snapshot`, `validateSnapshot` and `restore` methods. Maverick 1.2.1 cannot capture painted terrain. The 0.19 editor checks capability on reset and supports the terrain extension and active reservations on Maverick 1.3.0. Keep the same room and collision settings for restoration. No editor revision or player save slot changes.

The engine captures controller, motion and patrol state. If a script owns a timer, puzzle state or score, export both synchronous functions below from `src/game/RoomBehavior.ts`. Return plain cloneable data and refresh the HUD after restoring it. Avoid nested game or asset references. The Studio supplies only the state it captured in this tab.

```ts
let points = 0
export function captureRoomState() { return { points } }
export function restoreRoomState(saved: { points: number }) {
  points = saved.points
}
```

For persistent checkpoints in a standalone game, keep the Room snapshot alongside the script state in your validated game save. See [Room snapshots](https://github.com/Morville-Studios/maverick/blob/master/docs/ROOM-SNAPSHOTS.md) and [save sessions](https://github.com/Morville-Studios/maverick/blob/master/docs/CONCURRENT-SAVES.md). The Studio checkpoint does not create a player save policy.

## Share a character and check its look

Select a model and choose **Duplicate actor**. The copy references the original indexed asset. Move it away from the original and set its behavior, shortcuts for movement clips and priority independently. For flat Rooms, set radius and height in metres. Painted terrain requires the default bounds. Undo or remove the copy to return to the original cast. The engine's `prepareRoom` loads each listed model once and checks clips per actor. [Character contracts](https://github.com/Morville-Studios/maverick/blob/master/docs/ROOM-CHARACTERS.md)

In **Preview & diagnostics**, pause and choose **Prepare characters**. This asks the engine to prepare the current WebGL2 base frame without advancing gameplay. Different cameras, particle effects and shading can require additional compilation. Generated Room games pass the authored resolution into the game shell and honor saved preferences before drawing. Portrait scenes opt into prepared character passes outside VR. Measure memory on the intended device before enabling this for a large cast.

For a model with morph targets, choose **Facial playback**. Select a mesh index and its target, edit the tick and weight keys, then choose **Bind preview**. Step or play to see the selected mesh's clip contributions, writers, conflicts and final weight. This preview uses `facialTrack3D` with the loaded model metadata. It leaves the asset and authored clips unchanged. Switch actors or choose **Clear** to remove it. Rebind after replacing or streaming a different model. For game playback, use [mesh-specific tracks](https://github.com/Morville-Studios/maverick/blob/master/docs/FACIAL-PLAYBACK-12.md) against the same loaded revision.

## Review measured preview limits

In **Preview budgets**, open a local JSON file up to 1 MiB. It has four fields.

- `score` is a Maverick Device Score with samples for the measured display and backend.
- `requirements` contains the reviewed device requirements for that profile.
- `plan` is the game's verified PreviewPlan with worker limits, acceleration availability and three quality levels.
- Optional `observations` contains FrameObservation records from that same cadence, in presentation order.

See the [engine plan format](https://github.com/Morville-Studios/maverick/blob/master/docs/HANDOFF-120.md#preview-limits). The Studio displays the engine's comparison, initial budget and advice after the last observation. Missing timings are unknown. This diagnostic never changes capture quality, character motion or the game clock. Older projects without the analysis entry do not load the planner.
