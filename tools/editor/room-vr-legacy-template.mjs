// Retain the existing low-level Room lifecycle only for published packages
// without managed XR. Never include it in the managed template.
export const legacyRoomSession = `
async function legacySupport() {
  return isSecureContext && !!navigator.xr && navigator.xr.isSessionSupported('immersive-vr')
}

function startLegacyRoomVR(canvas, callbacks) {
  const lifetime = new AbortController()
  const {signal} = lifetime
  let xr, headset, timer, drawn = false
  function finish(error) {
    if (signal.aborted) return
    clearTimeout(timer)
    lifetime.abort()
    headset?.dispose()
    callbacks.onEnd(error)
  }
  function end(error) {
    if (signal.aborted) return
    finish(error)
    if (xr) void xr.end().catch(() => {})
  }
  function deadline() {
    clearTimeout(timer)
    if (!drawn || xr.visibilityState !== 'hidden')
      timer = setTimeout(() => end(Error('Tracking timed out. Retry entry.')),10000)
  }
  async function enter() {
    xr = await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor']})
    if (signal.aborted) { await xr.end(); return }
    xr.addEventListener('end', () => finish(), {signal})
    canvas.addEventListener('webglcontextlost', () => end(Error('Graphics lost. Press R to recover.')), {signal})
    xr.addEventListener('visibilitychange', () => {
      callbacks.onVisibility(xr.visibilityState)
      if (drawn) deadline()
    }, {signal})
    deadline()
    const setup = callbacks.setup(xr,signal)
    headset = setup.headset
    const gl = canvas.getContext('webgl2')
    if (!gl.getContextAttributes()?.xrCompatible) await gl.makeXRCompatible()
    if (signal.aborted) return
    const space = await xr.requestReferenceSpace('local-floor')
    if (signal.aborted) return
    headset.start(xr,setup.scale,space,false)
    deadline()
    callbacks.onReady()
    function tick(time,frame) {
      if (signal.aborted) return
      try {
        if (gl.isContextLost()) throw Error('Graphics lost. Press R to recover.')
        if (xr.visibilityState !== 'hidden' && headset.prepare(frame,space)) {
          callbacks.onFrame(time,xr.visibilityState === 'visible')
          if (signal.aborted) return
          if (headset.stereoDrawn) {
            drawn = true
            deadline()
          }
        }
        xr.requestAnimationFrame(tick)
      } catch (error) { end(error) }
    }
    xr.requestAnimationFrame(tick)
  }
  void enter().catch(end)
  return {end}
}
`
