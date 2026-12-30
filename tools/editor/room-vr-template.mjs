import * as xr from '@morvillestudios/maverick/xr'
import { legacyRoomSession } from './room-vr-legacy-template.mjs'

// Select once in the IDE. No fallback session loop ships with the managed path.
export function renderRoomVR(api) {
  const managed = ['supportsVR3D','startXRSession3D','createHeadset','attachXRInput']
    .every(name => typeof api[name] === 'function')
  const imports = managed ? 'createHeadset, attachXRInput, supportsVR3D, startXRSession3D' : 'createHeadset, attachXRInput'
  return `import { ${imports} } from '@morvillestudios/maverick/xr'
import { Group, CanvasTexture, SpriteMaterial, Sprite, SRGBColorSpace } from 'three'
${managed ? '' : legacyRoomSession}
function mountCue(rig, signal) {
  const label = document.createElement('canvas')
  label.width = 1024
  label.height = 112
  const ctx = label.getContext('2d')
  const texture = new CanvasTexture(label)
  texture.colorSpace = SRGBColorSpace
  const sprite = new Sprite(new SpriteMaterial({map:texture,depthTest:false,depthWrite:false,toneMapped:false}))
  sprite.scale.set(2.2,.24,1)
  sprite.position.set(0,2,-3)
  sprite.renderOrder = 1000
  rig.add(sprite)
  let lastText
  function updateLabel() {
    const cue = document.querySelector('[data-room-vr-cue]')
    const text = cue?.dataset.roomVrCue || cue?.textContent || 'Move with stick · Trigger to jump · Menu to exit'
    if (lastText === text) return
    lastText = text
    ctx.fillStyle = '#12202f'
    ctx.fillRect(0,0,1024,112)
    ctx.textAlign = 'center'
    ctx.font = 'bold 36px system-ui'
    ctx.fillStyle = '#f3f8fe'
    ctx.fillText(text,512,69,990)
    texture.needsUpdate = true
  }
  signal.addEventListener('abort', () => {
    sprite.removeFromParent()
    texture.dispose()
    sprite.material.dispose()
  }, {once:true})
  return updateLabel
}

export function mountRoomVR({host, session, signal, suspend, resume, resetClock, draw, message, canEnter, camera, settings}) {
  const button = document.createElement('button')
  button.id = 'room-vr'
  button.type = 'button'
  button.style.cssText = 'position:absolute;top:3.75rem;right:1rem;min-height:48px;padding:.75rem 1rem;z-index:30;cursor:pointer;background:#12202f;color:white;border:2px solid #67e8f9;border-radius:.5rem'
  button.hidden = true
  button.textContent = 'Enter VR'
  host.append(button)
  let active
  void ${managed?'supportsVR3D':'legacySupport'}().then(available => {
    if (!signal.aborted) button.hidden = !available
  }).catch(() => { button.hidden = true })
  signal.addEventListener('abort', () => {
    button.onclick = null
    button.remove()
    active?.end()
  }, {once:true})

  button.onclick = () => {
    if (active) { active.end(); return }
    if (!canEnter()) { message.textContent = 'Close the game menu and wait for graphics to recover.'; return }
    button.disabled = true
    button.blur()
    let input, updateLabel, suspended = false, leave = false
    const held = new Set()
    const needsCenter = new Set()
    let x, z
    function onEnd(error) {
      active = undefined
      if (signal.aborted) return
      button.textContent = 'Enter VR'
      button.disabled = false
      if (suspended) resume()
      if (error) message.textContent = 'VR unavailable · ' + error.message
    }
    try {
      const canvas = session.canvas
      active = ${managed?'startXRSession3D':'startLegacyRoomVR'}(canvas, {
        setup(xr, lifetime) {
          if (session.canvas !== canvas || !canEnter()) throw Error('Graphics changed during entry. Retry.')
          suspended = true
          suspend()
          const rig = new Group()
          const target = camera.target || [0,0,0]
          rig.position.set(target[0],0,target[2]+6)
          rig.updateMatrixWorld()
          updateLabel = mountCue(rig,lifetime)
          const headset = createHeadset(session.view,rig,scene => {
            scene.add(rig)
            return () => rig.removeFromParent()
          })
          try {
            input = attachXRInput(headset,{
              press:pointer => { ${managed?'':"if (xr.visibilityState === 'visible') "}held.add(pointer) },
              up:pointer => held.delete(pointer),
              cancel:pointer => held.delete(pointer),
              menu:() => { leave = true },
              tracked(_pointer,_hand,source,index) {
                const axes = source.gamepad?.axes
                if (!axes) return
                const u = axes[2] ?? axes[0] ?? 0, v = axes[3] ?? axes[1] ?? 0
                if (Math.max(Math.abs(u),Math.abs(v)) < .55) {
                  needsCenter.delete(index)
                  return
                }
                if (needsCenter.has(index) || x || z) return
                if (Math.abs(u) > Math.abs(v)) x = Math.sign(u)
                else z = Math.sign(v)
              }
            })
            lifetime.addEventListener('abort', () => input.dispose(), {once:true})
            const look = settings()
            headset.setLook(look.shading)
            return {headset, input, scale:look.scale}
          } catch (error) {
            headset.dispose()
            throw error
          }
        },
        onReady() {
          button.disabled = false
          button.textContent = 'Exit VR'
          message.textContent = 'VR active'
        },
        onVisibility() {
          held.clear()
          // A stick held through a system overlay is not a new relay cue.
          needsCenter.add(0).add(1)
          resetClock()
        },
        onFrame(time, focused) {
          x = z = 0
          if (focused) input.update()
          if (leave) { active.end(); return }
          updateLabel()
          draw(time,{x,z,jump:focused && held.size>0,run:false},focused)
        },
        onEnd
      })
    } catch (error) { onEnd(error) }
  }
}
`
}

export const roomVRSource = renderRoomVR(xr)
