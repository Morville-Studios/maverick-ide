import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import * as three from 'three'
import * as installed from '@morvillestudios/maverick/xr'
import {roomVRSource} from '../room-vr-template.mjs'

test('new VR projects require the published session and input APIs',()=>{
  for(const name of ['supportsVR3D','startXRSession3D','createHeadset','attachXRInput']){
    assert.equal(typeof installed[name],'function',name)
    assert.ok(roomVRSource.includes(name))
  }
  assert.doesNotMatch(roomVRSource,/startLegacyRoomVR|requestSession\(/)
})

function roomControls(source,api){
  const button={style:{},blur(){},remove(){this.removed=true}}
  const document={createElement(tag){
    if(tag==='button')return button
    return {getContext:()=>({fillRect(){},fillText(){}})}
  },querySelector:()=>null}
  const mount=runInNewContext(source.replace(/^import .*$/gm,'').replace('export function','function')+'\nmountRoomVR',
    {...three,...api,document})
  return {button,mount}
}

// Exercise just the template's documented callbacks. The simulator in
// verify:room separately runs the real published package in a browser.
test('managed adapter delegates XR lifecycle, owns controller cues and releases input once',async()=>{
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
  const source=roomVRSource
  assert.match(source,/supportsVR3D, startXRSession3D.*maverick\/xr/)
  assert.doesNotMatch(source,/navigator\.xr|requestAnimationFrame|setTimeout|visibilitychange|requestReferenceSpace|makeXRCompatible/)
  const {button,mount}=roomControls(source,xr)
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

// Use the installed controller bindings and session manager.
// Replace only the device and rendering boundaries. No browser or GPU.
test('published Room adapter recovers from denial and hidden context loss, then releases a late grant',async t=>{
  assert.doesNotMatch(roomVRSource,/startLegacyRoomVR|requestAnimationFrame|setTimeout|requestSession\(/)
  const canvas=new EventTarget()
  canvas.getContext=()=>({getContextAttributes:()=>({xrCompatible:true}),isContextLost:()=>false})
  const game=new AbortController()
  const message={},frames=[]
  let paused=0,resumed=0,disposed=0,closed=0,requests=0,frame,grant
  const session=Object.assign(new EventTarget(),{
    visibilityState:'visible',requestReferenceSpace:async()=>({}),
    requestAnimationFrame(fn){frame=fn;return 1},
    cancelAnimationFrame(){frame=undefined},
    async end(){closed++}
  })
  const xr={
    isSessionSupported:async type=>type==='immersive-vr',
    async requestSession(){
      if(++requests===1)throw Error('denied')
      if(requests===2)return session
      return new Promise(resolve=>{grant=resolve})
    }
  }
  const platform={isSecureContext:true,navigator:{xr}}
  for(const [key,value] of Object.entries(platform)){
    const original=Object.getOwnPropertyDescriptor(globalThis,key)
    t.after(()=>original?Object.defineProperty(globalThis,key,original):delete globalThis[key])
    Object.defineProperty(globalThis,key,{value,configurable:true})
  }
  const pointers=[new three.Group(),new three.Group()]
  const axes=[0,0,0,-1]
  const {button,mount}=roomControls(roomVRSource,{...platform,AbortController,setTimeout,clearTimeout,...installed,createHeadset:()=>({
    getController:i=>pointers[i],getHand:()=>new three.Group(),setLook(){},
    start(){pointers[1].dispatchEvent({type:'connected',data:{gamepad:{axes}}})},
    prepare:()=>true,stereoDrawn:true,dispose(){disposed++}
  })})
  const settle=()=>new Promise(resolve=>setImmediate(resolve))
  try{
    mount({host:{append(){}},session:{canvas},signal:game.signal,message,canEnter:()=>true,
      suspend(){paused++},resume(){resumed++},resetClock(){},camera:{},settings:()=>({scale:1}),
      draw(_t,input,focused){frames.push([input.z,input.jump,focused])}})
    await settle()
    assert.equal(button.hidden,false)
    button.onclick()
    await settle()
    assert.match(message.textContent,/denied/)
    assert.equal(button.disabled,false)
    button.onclick()
    await settle()
    assert.equal(button.textContent,'Exit VR')
    pointers[1].dispatchEvent({type:'selectstart'})
    frame(1,{})
    for(const state of ['visible-blurred','visible','hidden']){
      session.visibilityState=state
      session.dispatchEvent(new Event('visibilitychange'))
      frame(2,{})
    }
    assert.deepEqual(frames,[[-1,true,true],[0,false,false],[0,false,true]])
    canvas.dispatchEvent(new Event('webglcontextlost'))
    assert.equal(button.textContent,'Enter VR')
    assert.deepEqual([paused,resumed,closed,disposed],[1,1,1,1])
    assert.equal(frame,undefined)
    button.onclick()
    game.abort()
    grant(session)
    await settle()
    assert.equal(button.removed,true)
    assert.deepEqual([paused,resumed,closed,disposed],[1,1,2,1])
  }finally{game.abort()}
})
