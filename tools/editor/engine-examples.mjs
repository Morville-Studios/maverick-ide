// These short, game-owned examples are typechecked against the installed starter.
// Only offer an example when its imports exist in the opened game's inventory.
export const examples = [
  {
    title:'Coordinate a save across tabs',
    tip:'Capture the revision when progress is loaded. On changed, ask the player to reconcile. Keep existing synchronous slots separate.',
    code:`import { openSaveSession } from '@morvillestudios/maverick'

export async function campaign(gameId: string) {
  const opened = await openSaveSession(gameId, 1, {
    manual: ['campaign'],
    validate: (v: unknown): v is { stage: number } => typeof v === 'object' && v !== null &&
      'stage' in v && Number.isSafeInteger(v.stage)
  })
  if (!opened.ok) throw Error(opened.reason)
  return opened.value // Load, save against the loaded revision, then close.
}`
  },
  {
    title:'Bind the player menu to a shared save slot',
    tip:'Use this instead of a synchronous menu for a new IndexedDB campaign on one origin. Pass saves to the game shell. Close the session on teardown. On conflict let the player choose Load. Keep old slots until an explicit migration.',
    code:`import { createSessionSaveMenu, openSaveSession } from '@morvillestudios/maverick'

export async function sharedCampaign(id: string, capture: () => number, restore: (stage: number) => void) {
  const opened = await openSaveSession(id, 1, {
    manual: ['campaign'],
    validate: (v: unknown): v is { stage: number } => typeof v === 'object' && v !== null &&
      'stage' in v && Number.isSafeInteger(v.stage)
  })
  if (!opened.ok) throw Error(opened.reason)
  const session = opened.value
  const saves = createSessionSaveMenu(session, () => ({stage: capture()}), data => restore(data.stage))
  return { saves, session } // This menu is the only manual writer. Use Load to resume.
}`
  },
  {
    title:'Schedule optional cosmetics',
    tip:'Call once per fixed update. Never skip simulation or scripted events. Reset after seeking.',
    code:`import { FixedCadence } from '@morvillestudios/maverick'

export const cosmetics = new FixedCadence(1 / 60)
export function updateDetail(tick:number, draw:(elapsedSeconds:number)=>void) {
  const [detail] = cosmetics.plan(tick, [{id:'sparkle',rate:'quarter'}])
  if (detail.due) draw(detail.elapsedSeconds)
}`
  },
  {
    title:'Batch fixed scenery and restore the original',
    tip:'Use one immutable cell. Compare draw counts before and after. Dispose the batch before editing the source.',
    code:`import { batchScenery3D } from '@morvillestudios/maverick/production'

export function batchCell(cell: Parameters<typeof batchScenery3D>[0]) {
  const batch = batchScenery3D(cell)
  return { instances: batch.instances, batches: batch.batches, restore: () => batch.dispose() }
}`
  },
  {
    title:'Prepare a static prop in a worker',
    tip:'In a separate detail.worker.ts import installStaticDetailWorker3D from the production entry and call it once. Supply a module Worker factory. Use only eligible indexed, closed, untextured basic meshes.',
    code:`import { StaticDetailCache3D, installStaticDetailWorker3D } from '@morvillestudios/maverick/production'

export function staticProps(worker: () => Worker) {
  const cache = new StaticDetailCache3D(worker)
  return {
    prepare: async (mesh: Parameters<typeof cache.prepare>[0], signal: AbortSignal) => {
      try { return await cache.prepare(mesh, {keep:0.5, signal}) }
      catch (error) {
        if (signal.aborted) throw error
        console.warn('Keep original geometry', error)
        return undefined
      }
    },
    clear: () => cache.clear()
  }
}
// In the dedicated worker only, call installStaticDetailWorker3D().`
  },
  {
    title:'Use checkpoint saves with validated progress',
    tip:'Call checkpoint at a safe game boundary. Hardcore mode exposes no slots. Keep a stable game ID and version any schema changes.',
    code:`import { SaveManager, createSaveMenu } from '@morvillestudios/maverick'

export function progress(id:string, capture:()=>number, restore:(stage:number)=>void) {
  const slots = new SaveManager(id,1).slots({
    checkpoint:true, validate:(v:unknown):v is number => typeof v==='number' && Number.isSafeInteger(v) && v>=0
  })
  return { menu:createSaveMenu(slots,capture,restore),
    checkpoint:()=>slots.save({kind:'checkpoint'},capture()) }
}`
  },
  {
    title:'Check a swept collision and pin a body',
    tip:'Create once per scene. Pass fixed seconds to step and inspect the first hit before moving a projectile.',
    code:`import { RigidWorld2D } from '@morvillestudios/maverick'

export function pendulum() {
  const world = new RigidWorld2D({ x: 0, y: 500 })
  const shape = { kind: 'circle', radius: 8 } as const
  const a = world.add({ x: 100, y: 30, mass: 0, shape })
  const b = world.add({ x: 160, y: 30, mass: 1, shape })
  const disconnect = world.connect({ kind: 'pin', a, b, length: 60 })
  return {
    step(dt: number) {
      world.step(dt)
      return world.cast(shape, { x: 0, y: 80 }, { x: 240, y: 80 })
    },
    disconnect
  }
}`
  },
  {
    title:'Light a room with a local reflection and indirect light',
    tip:'Pass the returned frame and panels together to a WebGL2 camera bank. Choose the probe position in world metres. Rebake static UV charts when lights or geometry change.',
    code:`import { prepareSceneLighting3D, StaticLightmap3D } from '@morvillestudios/maverick/production'

type Lighting = Parameters<typeof prepareSceneLighting3D>
export function lightRoom(frame: Lighting[0], panels: Lighting[1], grid: Lighting[2]['grid']) {
  return prepareSceneLighting3D({
    ...frame,
    reflectionProbes: [{ position: [0, 2, 0], size: 64, blur: true }]
  }, panels, { grid })
}

export function bakeRoom(...inputs: Parameters<StaticLightmap3D['bake']>) {
  const baker = new StaticLightmap3D(512, 512)
  try {
    const texture = baker.bake(...inputs)
    return { texture, dispose: () => baker.dispose() }
  } catch (error) {
    baker.dispose()
    throw error
  }
}`
  },
  {
    title:'Limit streaming and check visibility',
    tip:'Give the stream authored mesh tiers and a loader. Wait for update before using the selection. Inspect resident and queued counts. Change revision when a blocker moves.',
    code:`import { SceneStream3D, VisibilityCells3D } from '@morvillestudios/maverick/production'

export function streamWorld(options: ConstructorParameters<typeof SceneStream3D>[0]) {
  const stream = new SceneStream3D({ ...options, concurrency: 2 })
  return {
    async update(view: Parameters<typeof stream.update>[0]) {
      const selection = await stream.update(view)
      return { selection, stats: stream.stats }
    },
    dispose: () => stream.dispose()
  }
}

export function bakeVisibility(...inputs: ConstructorParameters<typeof VisibilityCells3D>) {
  const cells = new VisibilityCells3D(...inputs)
  return cells.visible.bind(cells)
}`
  },
  {
    title:'Connect a fixed-step authority',
    tip:'Run this on a trusted host with authenticated peer IDs. Supply deterministic game rules that validate actions. Connect a transport with connect, step once per tick, save checkpoints and call stop on shutdown.',
    code:`import { GameAuthority, type ReplicationRules } from '@morvillestudios/maverick'

export function hostGame<State, Event>(
  session: string,
  rules: ReplicationRules<State, Event>
) {
  return new GameAuthority<State, Event>(session, 1 / 60, rules)
}`
  },
  {
    title:'Clip a video to a HUD panel',
    tip:'Load once. Start playback from a user gesture. Append item() to a screen pass each draw and dispose the player on scene exit.',
    code:`import { GameVideo } from '@morvillestudios/maverick/production'

export async function openPanel(source: Blob) {
  const video = await GameVideo.load(source, { muted: true })
  const rect = { x: 8, y: 8, width: 160, height: 90 }
  const masks = [rect, { ...rect, shape: 'ellipse' as const }]
  return {
    play: () => video.play(),
    item: () => ({ ...video.frame(rect), masks }),
    dispose: () => video.dispose()
  }
}`
  },
  {
    title:'Route dialogue and save progress',
    tip:'Connect your own audio sources to the graph inputs. Duck music during speech. Use a stable project ID as the save namespace and dispose the graph on exit.',
    code:`import { createMixerGraph, SaveManager } from '@morvillestudios/maverick'

export function dialogue(ctx: AudioContext, projectId: string) {
  const mixer = createMixerGraph(ctx, [{ id: 'speech' }, { id: 'music' }])
  const saves = new SaveManager(projectId, 1)
  return {
    speech: mixer.input('speech'),
    music: mixer.input('music'),
    quietMusic: () => mixer.duck('music', 0.25, 0.1, 2, 0.3),
    save: (line: number) => saves.save('dialogue', { line }),
    restore: () => saves.load<{ line: number }>('dialogue'),
    dispose: () => mixer.dispose()
  }
}`
  }
]

