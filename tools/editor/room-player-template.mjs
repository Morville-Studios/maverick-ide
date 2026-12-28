import {streamSource} from './room-stream-template.mjs'
// Generated game source. Keep the underlying CLI scaffold intact for parity checks.
export function roomPlayer(projectId, profile, backend, config, player) {
  return `import { LoadingSession, mountGameShell, SoundMixer, GameLog, GameLogLevels } from '@morvillestudios/maverick'
${player ? "import { playerOptions"+(config.resolution!=='high'?', initialResolution':'')+" } from '../src/game/PlayerOptions.ts'" : ''}
import { CharacterQuality3D, CharacterPreparation3D, projectedDetail3D, validatePortrait3D, resolvePortrait3D } from '@morvillestudios/maverick/production'
import { createGraphicsSession3D, PreviewQuality3D, roomDisplay, prepareRoom, createRoomSimulation } from '@morvillestudios/maverick/production'
import bindings from './room-portraits.json'${config.characterStreaming?'\n'+streamSource:''}
import { roomInput } from '../src/game/RoomBehavior.ts'

const host = document.getElementById('game-root')
host.style.cssText = 'position:relative;width:100vw;height:100dvh;overflow:hidden'
host.replaceChildren()
const events = new AbortController()
const keys = new Set()
const mixer = new SoundMixer(new GameLog('Room', GameLogLevels.warn))
let paused = false, previous, elapsed = 0, frameId
let game, room, session, display, quality, switching = false, ready = false
const planner = new CharacterQuality3D()
const portraitMaps = Object.create(null)
const portraits = ${JSON.stringify(config.portraits ?? {})}
const shell = mountGameShell(host, {
  ${player?'...playerOptions().shell,':''}
  title: document.title, shading: 'original', brightness: 100, shadows: true,
  storageKey: '${projectId}-room', backend: '${backend}', profile: '${profile}', independentResolution: true,
  onMenuChange(open) { paused = open; keys.clear(); previous = undefined },
  onSettings(settings) {
    for (const bus of ['master','sfx','music']) mixer.setBusVolume(bus, settings[bus])
    if (ready) applySettings()
  }
})
${config.resolution!=='high'?"initialResolution(host, '"+projectId+"-room')":''}
const surface = shell.surface
const message = document.createElement('output')
message.id = 'room-backend'
message.style.cssText = 'position:absolute;bottom:0;left:0;background:#111d;color:white;z-index:2;pointer-events:none'
host.append(message)
const loading = new LoadingSession({target:surface})
const resize = new ResizeObserver(resizeView)
resize.observe(surface)

function resizeView() {
  session?.resize(surface.clientWidth, surface.clientHeight, Math.min(devicePixelRatio, 2) * shell.settings.renderScale)
}
function backendForScene() {
  // Camera-bank shading and particle emitters require WebGL2.
  return Object.keys(portraits).length || room.shading || room.particles?.length || shell.settings.shading !== 'original'
    ? 'webgl2' : shell.settings.backend
}
function describeBackend() {
  const {actual,reason} = session.info
  message.textContent = actual + (reason ? ' · '+reason : '') +
    (backendForScene() !== shell.settings.backend ? ' · Room effects require WebGL2' : '')
}
async function applySettings(recover = false) {
  quality = PreviewQuality3D.fromProfile(shell.settings.profile)
  if (switching) return
  const backend = backendForScene()
  resizeView()
  if (!recover && session.info.requested === backend) { describeBackend(); return }
  switching = true
  try {${config.characterStreaming?'\n  releaseStreams()':''}
    if (recover) await session.recover(events.signal)
    else await session.switchBackend(backend, events.signal)
    display?.dispose()
    display = roomDisplay(session.view)
    resizeView()
    describeBackend()
  } catch (error) {
    if (events.signal.aborted) return
    message.textContent = error.message + ' · Continuing on ' + session.info.actual + '. Choose WebGL2 or press R to recover.'
  } finally {${config.characterStreaming?'\n    if(!events.signal.aborted)startStreams()':''}
    switching = false
    previous = undefined
    if (!events.signal.aborted && backend !== backendForScene()) void applySettings()
  }
}

function sceneForView() {
  const scene = game.frame()
  const actors = scene.actors || []
  if (!actors.length) return scene
  const views = [{camera:scene.camera,width:Math.max(1,surface.clientWidth*devicePixelRatio),height:Math.max(1,surface.clientHeight*devicePixelRatio)}]
  const decisions = planner.plan(game.tick/60,actors.map(actor=>({
    id:actor.id, screen:projectedDetail3D(actor.position,1,views),
    interactive:room.actors.some(a=>a.id===actor.id && a.control==='player'),
    castShadow:actor.castShadow
  })),{profile:quality?.settings.level ?? '${profile}', maxHigh:${config.maxHigh}, maxShadows:${config.maxShadows}})
  scene.actors = actors.map((actor,i)=>{
    const d = decisions[i]${config.characterStreaming?'\n    const fixed=actor;actor=streamActor(actor,views)':''}
    const portrait = ${config.characterStreaming?"actor===fixed && ":""}Object.hasOwn(portraits,actor.id) && portraits[actor.id]
    return {...actor, ...(d.castShadow?{}:{castShadow:false}),
      ...(portrait?{portrait:{...portrait,quality:d.material}}:{})}
  })
  return scene
}

function frame(now) {
  frameId = requestAnimationFrame(frame)
  if (switching) return
  if (session.view.status === 'lost') {
    message.textContent = 'Graphics device lost. Press R to recover or choose WebGL2.'
    previous = undefined
    return
  }
  const interval = Math.min(100, now - (previous ?? now))
  previous = now
  if (!paused) {
    elapsed += interval / 1000
    if (interval > 0) quality?.observe(interval, {hidden:document.hidden})
  }
  const held = code => Number(keys.has(code))
  while (elapsed >= 1/60) {
    game.step({x:held('KeyD')-held('KeyA'), z:held('KeyS')-held('KeyW'), jump:keys.has('Space'), run:keys.has('ShiftLeft')})
    elapsed -= 1/60
  }
  const settings = shell.settings
  const scene = sceneForView()
  if (scene.sun) {
    scene.sun = {...scene.sun}
    if (!settings.shadows) scene.sun.shadows = false
    if (quality) scene.sun.shadowSize = quality.settings.shadowSize
  }
  const override = scene.camera.kind === 'perspective' && settings.shading !== 'original'
  if (session.info.actual === 'webgpu') session.render(scene)
  else display.draw(scene, override ? {...room.shading,look:settings.shading} : room.shading, room.particles, game.tick/60)
}

async function read(path,signal) {
  const response = await fetch(new URL(path,location.href),{signal})
  if (!response.ok) throw Error('Missing room file '+path)
  return response
}
loading.run('Room', batch => batch.task('room', async signal => {
  room = await (await read('room.json',signal)).json()
  for(const actor of room.actors) {
    const binding=bindings.actors[actor.id]
    if(binding?.asset===actor.asset) {
      const {loadMaps}=await import('./portrait-maps.js')
      await loadMaps(binding.portrait,portraitMaps,location.href,signal)
      portraits[actor.id]=resolvePortrait3D(binding.portrait,portraitMaps)
    }
  }
  game = createRoomSimulation(room,roomInput,{actorCollisions:${config.actorCollisions} && !!room.landscape?.length})
  const shading = host.querySelector('select[aria-label="Shading"]')
  if (shading) shading.disabled = room.world.camera.kind !== 'perspective'
  session?.dispose()
  const backend = backendForScene()
  try {
    session = await createGraphicsSession3D(surface,{backend, studio:Boolean(room.shading || room.particles?.length)},signal)
    describeBackend()
  } catch (error) {
    if (signal.aborted || backend !== 'webgpu') throw error
    session = await createGraphicsSession3D(surface,{backend:'webgl2'},signal)
    message.textContent = error.message + ' · Using WebGL2'
  }
  resizeView()
  // prepareRoom verifies hashes and clips. The session retains models for recovery.
  const owner = session
  const models = {
    get status() { return owner.view.status },
    loadGLB: owner.loadGLB.bind(owner), unloadGLB: owner.unloadGLB.bind(owner)
  }
  const assets = await prepareRoom(models,room,async hash => (await read('models/'+hash+'.glb',signal)).arrayBuffer(),signal)
  try {
    quality = PreviewQuality3D.fromProfile(shell.settings.profile)
    planner.reset()${config.characterStreaming?'\n    startStreams()':''}
    for (const actor of room.actors) {
      if (Object.hasOwn(portraits,actor.id)) {
        const warnings = validatePortrait3D(portraits[actor.id],assets.loaded.get(actor.asset)?.materials)
        for (const warning of warnings) console.warn(warning)
      }
    }
    if (!room.shading && !room.particles?.length) {
      const preparation = new CharacterPreparation3D(session.view)
      try { await preparation.first(sceneForView(),{signal}) }
      finally { preparation.dispose() }
    }
    display = roomDisplay(session.view)
    return assets
  } catch (error) { assets.release(); throw error }
},false,assets => assets.release()), () => {
  ready = true
  quality = PreviewQuality3D.fromProfile(shell.settings.profile)
  const options = {signal:events.signal}
  window.addEventListener('keydown',e => {
    if (e.code === 'KeyR' && !e.repeat) void applySettings(true)
    if (!paused && !e.target.closest?.('button,dialog')) keys.add(e.code)
  },options)
  window.addEventListener('keyup',e => keys.delete(e.code),options)
  window.addEventListener('blur',() => keys.clear(),options)
  frameId = requestAnimationFrame(frame)
}).ready.catch(error => console.error('Room loading',error))

function destroy() {
  ready = false
  events.abort()
  cancelAnimationFrame(frameId)
  resize.disconnect()${config.characterStreaming?'\n  releaseStreams()':''}
  loading.dispose()
  display?.dispose()
  session?.dispose()
  for(const texture of Object.values(portraitMaps))texture.dispose()
  mixer.dispose()
  shell.dispose()
}
window.addEventListener('pagehide',e => { if (!e.persisted) destroy() },{signal:events.signal})
if (import.meta.hot) import.meta.hot.dispose(destroy)
`
}
