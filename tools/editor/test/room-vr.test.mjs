import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import * as three from 'three'
import * as installed from '@morvillestudios/maverick/xr'
import {renderRoomVR, roomVRSource} from '../room-vr-template.mjs'

test('wizard selects the managed adapter only with the complete installed API',()=>{
  const managed=['supportsVR3D','startXRSession3D','createHeadset','attachXRInput'].every(k=>typeof installed[k]==='function')
  assert.equal(roomVRSource.includes('startXRSession3D'),managed)
  assert.equal(roomVRSource.includes('requestSession('),!managed)
  assert.doesNotMatch(renderRoomVR({createHeadset(){},attachXRInput(){},supportsVR3D(){}}),/startXRSession3D/)
})

// Exercise just the template's documented callbacks. The simulator in
// verify:room separately runs the real published package in a browser.
test('managed adapter delegates XR lifecycle, owns controller cues and releases input once',async()=>{
  const button={style:{},blur(){},remove(){this.removed=true}}
  const document={createElement(tag){
    if(tag==='button')return button
    return {getContext:()=>({fillRect(){},fillText(){}})}
  },querySelector:()=>null}
  const controller=new AbortController()
  const session={canvas:{},view:{}}
  let config,ended=0,disposed=0,paused=0,resumed=0,controls,reset=0
  const frames=[]
  const xr={
    supportsVR3D:async()=>true,
    startXRSession3D(canvas,options){
      assert.equal(canvas,session.canvas)
      config=options
      return {end(){ended++}}
    },
    createHeadset(view){
      assert.equal(view,session.view)
      return {setLook(look){assert.equal(look,'cel')},dispose(){assert.fail('Engine owns the returned headset')}}
    },
    attachXRInput(headset,handlers){
      controls=handlers
      return {update(){handlers.tracked(null,null,{gamepad:{axes:[0,0,1,0]}},0)},dispose(){disposed++}}
    }
  }
  const source=renderRoomVR(xr)
  assert.match(source,/supportsVR3D, startXRSession3D.*maverick\/xr/)
  assert.doesNotMatch(source,/navigator\.xr|requestAnimationFrame|setTimeout|visibilitychange|requestReferenceSpace|makeXRCompatible/)
  const mount=runInNewContext(source.replace(/^import .*$/gm,'').replace('export function','function')+'\nmountRoomVR',
    {...three,...xr,document})
  const message={}
  mount({host:{append(){}},session,signal:controller.signal,message,canEnter:()=>true,
    suspend(){paused++},resume(){resumed++},resetClock(){reset++},camera:{},
    settings:()=>({shading:'cel',scale:.8}),draw(t,input,focused){frames.push([t,input.x,input.jump,focused])}})
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(button.hidden,false)
  button.onclick()
  config.onEnd(Error('denied'))
  assert.equal(resumed,0)
  assert.match(message.textContent,/denied/)
  button.onclick()
  session.canvas={}
  assert.throws(()=>config.setup({},controller.signal),/Graphics changed/)
  config.onEnd(Error('Retry'))
  assert.equal(paused,0)
  button.onclick()
  const lifetime=new AbortController()
  const setup=config.setup({visibilityState:'visible'},lifetime.signal)
  assert.equal(setup.scale,.8)
  assert.ok(setup.input&&setup.headset)
  config.onReady()
  assert.equal(button.textContent,'Exit VR')
  controls.press({})
  config.onFrame(1,true)
  config.onVisibility('visible-blurred')
  config.onFrame(2,false)
  config.onFrame(3,true)
  assert.deepEqual(frames,[[1,1,true,true],[2,0,false,false],[3,0,false,true]])
  assert.equal(reset,1)
  button.onclick()
  assert.equal(ended,1)
  lifetime.abort()
  config.onEnd()
  assert.deepEqual([paused,resumed,disposed],[1,1,1])
  assert.equal(button.textContent,'Enter VR')
  button.onclick()
  controller.abort()
  assert.equal(ended,2)
  assert.equal(button.removed,true)
})

test('legacy XR ends on context loss even without another headset frame',async()=>{
  const canvas=new EventTarget()
  canvas.getContext=()=>({getContextAttributes:()=>({xrCompatible:true}),isContextLost:()=>false})
  const session=new EventTarget()
  let frame,ended=0,disposed=0,failure
  Object.assign(session,{visibilityState:'visible',requestReferenceSpace:async()=>({}),
    requestAnimationFrame(fn){frame=fn},async end(){ended++}})
  const start=runInNewContext(renderRoomVR({}).replace(/^import .*$/gm,'').replace('export function','function')+'\nstartLegacyRoomVR',
    {navigator:{xr:{requestSession:async()=>session}},AbortController,setTimeout,clearTimeout})
  start(canvas,{setup:()=>({headset:{start(){},prepare:()=>true,stereoDrawn:true,dispose(){disposed++}}}),
    onReady(){},onVisibility(){},onFrame(){},onEnd(error){failure=error}})
  await new Promise(resolve=>setImmediate(resolve))
  frame(1,{})
  session.visibilityState='hidden'
  session.dispatchEvent(new Event('visibilitychange'))
  canvas.dispatchEvent(new Event('webglcontextlost'))
  assert.match(failure.message,/Graphics lost/)
  assert.deepEqual([ended,disposed],[1,1])
})
