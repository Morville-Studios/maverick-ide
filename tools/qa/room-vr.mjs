import assert from 'node:assert/strict'

// Inject browser hardware boundaries only. The installed engine owns tracking,
// stereo rendering, camera resources and input. Never include this in a game.
function device(){
  const identity=x=>new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,x,1.6,0,1])
  const pose={transform:{position:{x:0,y:1.6,z:0},orientation:{x:0,y:0,z:0,w:1}},
    views:['left','right'].map((eye,i)=>({eye,transform:{matrix:identity(i ? .032 : -.032)},
      projectionMatrix:new Float32Array([1,0,0,0,0,1,0,0,0,0,-1.001,-1,0,0,-.08,0])}))}
  const device=window.fixture={mode:'deny',eyes:new Set(),frames:0,axes:[0,0,0,0],labels:[]}
  const text=CanvasRenderingContext2D.prototype.fillText
  CanvasRenderingContext2D.prototype.fillText=function(...args){
    if(this.canvas.width===1024&&this.canvas.height===112)device.labels.push(args[0])
    return text.apply(this,args)
  }
  WebGL2RenderingContext.prototype.makeXRCompatible=async()=>{}
  window.XRWebGLLayer=class {
    constructor(session,gl){
      const prev=gl.getParameter(gl.FRAMEBUFFER_BINDING)
      const saved=gl.getParameter(gl.RENDERBUFFER_BINDING)
      this.framebufferWidth=512
      this.framebufferHeight=256
      this.framebuffer=gl.createFramebuffer()
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.framebuffer)
      const buffers=[]
      for(const [format,slot] of [[gl.RGBA8,gl.COLOR_ATTACHMENT0],[gl.DEPTH_COMPONENT16,gl.DEPTH_ATTACHMENT]]){
        const buffer=gl.createRenderbuffer()
        buffers.push(buffer)
        gl.bindRenderbuffer(gl.RENDERBUFFER,buffer)
        gl.renderbufferStorage(gl.RENDERBUFFER,format,512,256)
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,slot,gl.RENDERBUFFER,buffer)
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,prev)
      gl.bindRenderbuffer(gl.RENDERBUFFER,saved)
      session.addEventListener('end',()=>{
        for(const buffer of buffers)gl.deleteRenderbuffer(buffer)
        gl.deleteFramebuffer(this.framebuffer)
      })
    }
    getViewport(view){
      device.eyes.add(view.eye)
      return {x:view.eye==='left'?0:256,y:0,width:256,height:256}
    }
  }
  Object.defineProperty(navigator,'xr',{value:{
    isSessionSupported:async kind=>kind==='immersive-vr'&&!location.search.includes('no-xr'),
    async requestSession(kind,options){
      if(kind!=='immersive-vr'||!options.requiredFeatures.includes('local-floor'))throw Error('Unexpected session')
      if(device.mode==='deny')throw Error('Fixture denied')
      const controllers=['left','right'].map(handedness=>({
        handedness,targetRayMode:'tracked-pointer',targetRaySpace:{},
        gamepad:{mapping:'xr-standard',axes:handedness==='left'?device.axes:[0,0,0,0],buttons:[]}
      }))
      const session=device.session=new EventTarget()
      const frame={session,getViewerPose:()=>device.lost?null:pose,getPose:()=>({transform:{matrix:identity(0)}})}
      device.visibility=value=>{
        session.visibilityState=value
        session.dispatchEvent(new Event('visibilitychange'))
      }
      device.trigger=(down,hand)=>session.dispatchEvent(Object.assign(new Event(down?'selectstart':'selectend'),{inputSource:controllers[hand],frame}))
      return Object.assign(session,{
        inputSources:controllers,visibilityState:'visible',
        async requestReferenceSpace(type){
          if(device.mode==='fail'||type!=='local-floor')throw Error('Fixture setup failure')
          if(device.mode==='pending')await new Promise(resolve=>{device.releaseSpace=resolve})
          return {}
        },
        updateRenderState(){},
        requestAnimationFrame(callback){
          return requestAnimationFrame(time=>{
            if(!session.ended){device.frames++;callback(time,frame)}
          })
        },
        async end(){session.ended=true;session.dispatchEvent(new Event('end'))}
      })
    }
  }})
}

export async function verifyRoomVR({send,evaluate,until,navigate,click,url}){
  await send('Page.addScriptToEvaluateOnNewDocument',{source:'('+device.toString()+')()'})
  await navigate(url)
  const button="document.querySelector('#room-vr')"
  const hud="document.querySelector('#signal-run')?.dataset"
  await until(button+"?.hidden===false && "+hud+"?.step==='0'")
  assert.doesNotMatch(await evaluate("document.querySelector('#room-backend').textContent"),/requires WebGL2/i)
  for(const [width,height] of [[360,480],[1280,720]]){
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
    await until(`(() => {
      const b=${button},r=b.getBoundingClientRect()
      return !b.disabled && r.width>=44 && r.height>=44 && r.top>=0 && r.bottom<=innerHeight &&
        r.left>=0 && r.right<=innerWidth && document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===b
    })()`,10000)
  }
  assert.match(await evaluate("document.querySelector('#signal-run').textContent"),/0\/6 · Move right/)
  for(const [mode,error] of [['deny','Fixture denied'],['fail','Fixture setup failure']]){
    await evaluate("fixture.mode='"+mode+"'")
    await click('room-vr')
    await until("document.querySelector('#room-backend').textContent.includes('"+error+"')",10000)
    const count=await evaluate('roomDraws')
    await until('roomDraws>'+count,10000)
  }
  await evaluate("fixture.mode='play';fixture.lost=true")
  await click('room-vr')
  await until("fixture.session.ended && "+button+".textContent==='Enter VR' && !"+button+".disabled",20000)
  assert.equal(await evaluate('fixture.eyes.size'),0)
  await evaluate("fixture.lost=false")
  console.log('PASS headset button hit testing and first stereo timeout')
  async function enter(){
    await click('room-vr')
    await until(button+".textContent==='Exit VR' && fixture.eyes.size===2",15000)
  }
  await enter()
  console.log('PASS rejected entry, setup recovery and stereo viewports')
  const interrupted=await evaluate("fixture.visibility('visible-blurred'),fixture.axes[2]=1,fixture.eyes.clear(),[fixture.frames,roomDraws]")
  await until('fixture.frames>'+ (interrupted[0]+3)+' && roomDraws>'+interrupted[1]+' && fixture.eyes.size===2',10000)
  assert.equal(await evaluate(hud+'.step'),'0')
  const hidden=await evaluate("fixture.visibility('hidden'),fixture.frames")
  await until('fixture.frames>'+ (hidden+2),10000)
  assert.equal(await evaluate(hud+'.step'),'0')
  const resumed=await evaluate("fixture.visibility('visible'),fixture.frames")
  await until('fixture.frames>'+ (resumed+3),10000)
  assert.equal(await evaluate(hud+'.step'),'0')
  const centered=await evaluate("fixture.axes[2]=0,fixture.frames")
  await until('fixture.frames>'+ (centered+1),10000)
  async function cue(x,z,step,hand){
    const axes='fixture.session.inputSources['+hand+'].gamepad.axes'
    await evaluate(x||z?axes+'.splice(2,2,'+x+','+z+')':'fixture.trigger(true,'+hand+')')
    await until(hud+'.step=='+step+' && '+hud+'.held',10000)
    await evaluate(x||z?axes+'.splice(2,2,0,0)':'fixture.trigger(false,'+hand+')')
    await until(hud+".held===''",10000)
  }
  async function prompt(text){
    await until('fixture.labels.at(-1)?.includes('+JSON.stringify(text)+')',10000)
  }
  await prompt('Move right (stick)')
  await cue(1,0,1,0)
  await prompt('Move forward (stick)')
  await cue(0,-1,2,1)
  await prompt('Jump (trigger)')
  await cue(0,0,3,1)
  await prompt('Move left (stick)')
  await evaluate('fixture.session.end()')
  await until(button+".textContent==='Enter VR' && "+hud+".checkpoint==='3'",10000)
  await evaluate('fixture.eyes.clear()')
  await enter()
  await cue(-1,0,4,1)
  await prompt('Move back (stick)')
  await cue(0,1,5,0)
  await prompt('Jump (trigger)')
  await cue(0,0,6,0)
  await prompt('Trigger to retry')
  await cue(0,0,0,1)
  await prompt('Move right (stick)')
  console.log('PASS simulated controller cues and session re-entry')
  await evaluate('fixture.session.inputSources[0].gamepad.buttons[4]={pressed:true}')
  await until('fixture.session.ended',10000)
  await evaluate('fixture.eyes.clear()')
  await enter()
  await evaluate('fixture.lost=true')
  await until("fixture.session.ended && document.querySelector('#room-backend').textContent.includes('VR unavailable')",20000)
  const [frames,count]=await evaluate('[fixture.frames,roomDraws]')
  await until('roomDraws>'+count,30000)
  assert.equal(await evaluate('fixture.frames'),frames)
  await evaluate('fixture.lost=false;fixture.eyes.clear()')
  await enter()
  await click('room-vr')
  await until('fixture.session.ended && !'+button+'.disabled')
  await evaluate("fixture.mode='pending'")
  await click('room-vr')
  await until("typeof fixture.releaseSpace==='function'")
  await evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide'));fixture.releaseSpace()")
  await until('fixture.session.ended && !'+button)
  await navigate(url+'?no-xr')
  await until(button+"?.hidden && "+hud+"?.step==='0' && roomDraws>0")
  console.log('PASS overlay stereo, hidden input, stalled session retry, setup cleanup and desktop-only launch')
  console.log('PASS simulated headset denial, setup failure, stereo, cues, checkpoint, exit, re-entry and restart')
}
