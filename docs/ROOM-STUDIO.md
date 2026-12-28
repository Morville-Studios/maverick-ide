# Make a playable 3D room

[Using Maverick](https://github.com/Morville-Studios/maverick/blob/master/docs/USAGE.md) · [AI integration guide](https://github.com/Morville-Studios/maverick/blob/master/docs/AI-GUIDE.md) · [All package imports](https://github.com/Morville-Studios/maverick/blob/master/docs/USAGE.md#choose-an-import)

Use the [engine generator](https://github.com/Morville-Studios/maverick/blob/master/packages/create-maverick/README.md) to create a project or work on a copy of an existing game. Follow [IDE setup](../README.md) and launch the IDE with `npm start -- "/absolute/path/to/game"`. Existing games keep their startup and package pins. Back up assets before changing entry points.

1. Open Room Studio. Select **Camera & light** to set the view, sun, shadows and navigation bounds. Choose [anime shading](https://github.com/Morville-Studios/maverick/blob/master/docs/GAME-DISPLAY.md) for adjustable paint bands, ink and brushwork.
2. Add boxes and groups. Set the parent before adjusting local position, rotation in radians and scale. Solid bounds use the world axis-aligned box. Keep rotating decorations outside solid hierarchies.
3. Export skinned GLBs in Avatarium. Choose **Import GLB or cast** and select either individual files or the saved `manifest.json` and all GLBs for one detail tier together. Select the tier first. Each file must be embedded and at most 47 MiB. Use unique filenames. The editor checks SHA-256 and size for manifest entries. Model creation, skeletons, fitted clothing and facial assets stay in Avatarium.
4. The first import becomes the player. Choose **patrol** on a second actor and set route points such as `[[2,0,-2],[2,0,2]]`. Assign clips by name. Flat navigation is the default. Paint a landscape to enable grid travel.
5. **Play** uses WASD, left Shift and Space. Pause and **Step** one tick at a time. **Stop** resets the simulation. Customize player input in `src/game/RoomBehavior.ts`. Game rules run at 60 Hz independent of draw frequency.
6. **Save as startup** writes `public/room.json`. Keep the project’s `.maverick-room/models` directory with it. Only referenced GLBs are emitted under `models/` in the web build. Concurrent disk edits require a reopen. Reload the game page to see changes. Move the room document out of public to restore the original TypeScript startup.
7. **Export web** runs project checks and builds a ZIP. Serve the extracted site via HTTPS or localhost so browser hashing is available. Use a WebGL2 browser.

## Stream a character pack

Select **Enable Room character streaming** in a new game, or pass `--character-streaming true` to the scaffold. The option adds a game-owned `tools/room-streams.json` and includes stream support in the Room entry. Existing projects retain their pins and startup code.

1. Save a Room with an imported actor. Keep a fixed fallback model with the required clips. Select the actor and expand **Device model budget**.
2. Enter the trusted project, revision and member from an approved device pack. Set the target device and budgets. An unknown device uses the engine's conservative choice. The device field identifies the intended target. It does not benchmark a machine.
3. Choose **Preview tier files** and select manifest.json with every GLB for that member. Change **Test distance** in metres to preview the engine's choices. Inspect active bytes, animation and lighting. End preview to release the lease.
4. With permission for every tier, use **Bind preview to game** while previewing. Review the actor and pack IDs. This writes a revision-checked binding and stores content-addressed models. The game uses its own selected graphics profile and camera distance. The fixed actor stays resident as fallback, so measure its memory in addition to the streamed tier. Streamed assets use their own materials.
5. To revert, use **Remove selected binding**. After removing or replacing an actor, save the Room and use **Review stale bindings** before export. Removing a binding preserves model files. A build checks referenced hashes and includes each distinct tier file once. Test the exported game on the intended devices.

## Add an effect

Select **Camera & light → Add particle effect**. Use the [particle editor](https://github.com/Morville-Studios/maverick/blob/master/docs/WORLD-EFFECTS.md) to choose a preset, adjust its motion, then press Play or Step. Anime cameras also offer rim light color, strength and sunlight shadow controls.

## Paint a landscape

Open **Landscape** and click **Try staircase** in the starter room. Place a player at **−4, 0, 3** and hold D to climb seven steps to a bridge. Start at **4, 0, 2** and press S to pass underneath. Give a patrol the route `[[-4,0,3],[4,2.1,3]]` to walk between levels. Set **Pause on tick** to 60 before Play to inspect the first second. Metrics show the CPU time to submit a draw, excluding GPU completion.

Click individual squares to paint or erase. Each square spans one metre. Set a centre height and color. Ramps rise 0.4 metres per square in the selected cardinal direction. Paint adjacent ramp centres at heights 0.2, 0.6 and 1 for a continuous climb. A bridge needs at least 2 metres of clearance and connects to an adjacent raised tile. The same room document supplies the visible tiles and navigation grid. Keep the starter floor at height zero. Up to 1024 painted tiles in 4096 square metres are supported.

With a landscape, movement follows cardinal paths between tile centres, including elevation changes up to 0.6 metres per square. A key press completes one step. Spawn and patrol positions snap to the nearest centre. Choose a higher Y for a bridge destination. These routes use interpolated heights between centres. Free movement, diagonal travel and jumping return when you clear all tiles. Solid decorations still block travel.

Select a group and **Duplicate subtree** to place a separate copy one metre to the right. Edits to copies are independent. Use **Loop travel** on decorations to animate from the local starting point to an XYZ offset and back over the selected number of seconds. A rotating or travelling hierarchy cannot include a solid collider. **Undo**, **Save as startup**, **Reopen** and **Export web** retain the same authoring workflow.

See [cast playback](https://github.com/Morville-Studios/maverick/blob/master/docs/ROOM-STUDIO.md) for runtime bindings.

## Stack walkways in 0.12.0

Open **Landscape → Try stacked walkways** in a starter room. At X 4 and Z 3 the ground, first bridge and upper walkway share one square. Their heights are 0, 2.1 and 4.5 metres.

1. Spawn the player at `[-4,0,3]`. Hold D up the green stairs to the first bridge. Go north with W to the end of the blue stairs at Z −4. Step left once with A onto the gold path, then south with S and right with D to finish above the first bridge.
2. Set an NPC's start to `[-4,0,3]` and its patrol to `[[4,4.5,3],[-4,0,3]]`. Save, reopen and play. Actor and patrol coordinates select the closest surface by Y. The lower surface wins a tie. Actors cannot jump vertically between decks.
3. Select a **Deck** to paint or erase one layer. A ring indicates another layer at the same X/Z. Hover or focus a cell for its elevations. A ground tile replaces the default floor. Erasing it restores the floor. Higher tiles leave the ground in place.

A room's `landscape` array accepts `{x:4,z:3,y:2.1,deck:1}` and `{x:4,z:3,y:4.5,deck:2}` together. Decks 0–7 run from low to high. Omitted deck numbers still mean ground, or deck 1 with the original `bridge: true` flag. Use 0.12.0 or later for rooms with stacked decks. A shared edge permits crossing between levels when neighbouring centres differ by no more than 0.6 metres and the swept actor fits. Allow 1.8 metres for the actor beneath the 0.1 metre slab. Sloping ceilings use their lower edge for clearance. The automatic grid checks static solids and headroom. Crossing actors may share a tile by default.

### Actor collisions on stacked walkways

In 0.14.0, enable actor collisions when creating a painted room simulation.

```js
import { createRoomSimulation } from '@morvillestudios/maverick/production'

const game = createRoomSimulation(room, undefined, { actorCollisions: true })
game.step({ x: 1 }) // one tick at 60 Hz
```

Give each actor a separate starting space. Moving actors snap to tile centres. Static actors keep their authored coordinates. A 0.5 metre wide, 1.8 metre tall upright box reserves the full walk between centres. Faces can touch. Actors on separate decks can pass at the same X and Z when vertical clearance permits. The room rejects overlapping starts and unpainted rooms with this option enabled.

Actors take turns in room order. Players wait for a clear step. Patrols search around obstacles in slices of up to 128 nodes per tick, checking each step again before moving. Failed searches retry after 11 idle ticks. For opposing patrols, provide a side bay along the straight corridor. A patrol checks up to 128 cells behind it for a reachable bay, using only reversible steps. If someone takes the bay, the patrol checks for another route and retries the pending step once clear. A patrol stepping aside waits 40 ticks to let traffic pass. An occupied destination or a corridor with no passing space can block progress indefinitely. This local strategy cannot guarantee a solution for every crowd layout. Removing the option restores the original movement rules.

For historical verification steps see the [original browser scenario](https://github.com/Morville-Studios/maverick/blob/2a3bd5b5bff1084a1f3d55098e965a73ed50f3dc/docs/ROOM-STUDIO.md#reproduce-the-browser-check).
