import {browserSession,closeResources} from './browser-session.mjs'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {createServer} from 'node:http'
import {createHash} from 'node:crypto'
import {playerSession} from '../player-session.mjs'
import {editorBrowser} from '../editor-browser.mjs'
import {benchmarkGame,sustainedDeviceRun} from '@morvillestudios/maverick/analysis'
import {gameCapture} from './performance-019-capture.mjs'
// Private, local-only Signal Run verification. See docs/PERFORMANCE-019.md.
// The original files are never edited. Only the verified in-memory response
// is marked up, and only for the explicitly timed simulation measurements.
const base=path.resolve(process.argv[2]??'.artifacts/SignalRun-VR-018')
const mode=process.argv[3]??'matrix'
assert.ok(['matrix','sustain','smoke','views'].includes(mode))
assert.notEqual(process.env.GITHUB_ACTIONS,'true','Run on a controlled local desktop')
assert.notEqual(process.env.MAVERICK_QA_PORTABLE,'1')
const hash=b=>createHash('sha256').update(b).digest('hex')
const manifest=fs.readFileSync(path.join(base,'controller-files.json'))
assert.equal(hash(manifest),'5cf70c4fef69cb0f10cc7d3dc5571312546caec5d0d29b860b4d6856b6fd00cf')
const game=new Map(JSON.parse(manifest).files.map(([name,digest])=>{
 const b=fs.readFileSync(path.join(base,'controller-review/dist',name))
 assert.equal(hash(b),digest)
 return ['/'+name,b]
}))
assert.equal(game.size,18)
const build=hash(manifest),assets=hash(game.get('/room.json'))

const main='/assets/index-BjTT6IGY.js'
const source=game.get(main).toString()
const anchor=/R\.step\(t\?\?\{[^{}]+\}\)(?=,I-=1\/60)/g
assert.equal([...source.matchAll(anchor)].length,1)
const marked=Buffer.from(source.replace(anchor,'(window.stepStart=performance.now(),$&,window.simTime+=performance.now()-window.stepStart,window.stepCount++)'))
const probeDigest=hash(marked)
fs.mkdirSync('.artifacts',{recursive:true})
const dir=fs.mkdtempSync(path.resolve('.artifacts/performance-019-'))
console.log('Evidence',dir)
let timed=false
const blank='/qa-blank.html'
game.set(blank,Buffer.from('<!doctype html><title>QA baseline</title>'))
const stop=new AbortController(),abort=()=>stop.abort()
process.once('SIGINT',abort);process.once('SIGTERM',abort)
const timeout=setTimeout(abort,25*60000)
let browser,view='play'
const server=createServer((req,res)=>{
 const item=req.url.split('?')[0],key=item==='/'?'/index.html':item
 if(!game.has(key)){res.writeHead(404);res.end();return}
 let data=timed&&key===main?marked:game.get(key)
 if(key==='/room.json' && view!=='play'){
  const r=JSON.parse(data)
  if(view.startsWith('cell')){
    r.actors=[];r.assets=[];r.particles=[]
    r.nodes=r.nodes.filter(n=>view==='cell-floor'?n.id==='floor':!n.spin)
  }else{
   const [x,_,z]=r.actors[Number(view)].position
   // Preserve the two reviewed 0.18 camera placements for comparison.
   const [height,distance,target]=view==='0'?[0.08,1.2,0.44]:[0.85,1.1,0.8]
   r.world.camera={...r.world.camera,position:[x,height,z-distance],target:[x,target,z]}
   r.actors[1].control='static';delete r.actors[1].route
  }
  data=Buffer.from(JSON.stringify(r))
 }
 res.writeHead(200,{'cross-origin-opener-policy':'same-origin','cross-origin-embedder-policy':'require-corp','content-type':{'.js':'text/javascript','.html':'text/html','.glb':'model/gltf-binary','.json':'application/json'}[path.extname(key)]??'application/octet-stream','cache-control':'no-store','content-length':data.length});res.end(data)
})
function write(name,data){fs.writeFileSync(path.join(dir,name+'.json'),JSON.stringify(data,null,1))}
async function dispose(){
 clearTimeout(timeout)
 await closeResources(browser,server)
 if(browser){
  assert.ok(!fs.existsSync(browser.profile))
  assert.throws(()=>process.kill(browser.pid,0),{code:'ESRCH'})
 }
 console.log('CLOSED',browser?.pid,server.listening)
}
function observe(){
 const p=WebGL2RenderingContext.prototype
 window.interruptions=[]
 document.addEventListener('visibilitychange',()=>window.interruptions.push(document.visibilityState))
 window.frameData=[]
 let stats={calls:0,tri:0},prev=0,lastCanvas,first=0
 window.samples=[]
 const attached=new WeakSet()
 let count=0
 let vram=0,peakBuffers=0
 const buffers=new WeakMap(),allocate=p.bufferData,release=p.deleteBuffer
 p.bufferData=function(...args){
   const r=allocate.apply(this,args)
   if(args[0]===this.ARRAY_BUFFER||args[0]===this.ELEMENT_ARRAY_BUFFER){
     const b=this.getParameter(args[0]===this.ARRAY_BUFFER?this.ARRAY_BUFFER_BINDING:this.ELEMENT_ARRAY_BUFFER_BINDING)
     if(b){
       const bytes=this.getBufferParameter(args[0],this.BUFFER_SIZE)
       vram+=bytes-(buffers.get(b)??0)
       buffers.set(b,bytes);peakBuffers=Math.max(peakBuffers,vram)
     }
   }
   return r
 }
 p.deleteBuffer=function(b){vram-=buffers.get(b)??0;buffers.delete(b);return release.call(this,b)}
 for(const key of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
  const fn=p[key]
  p[key]=function(...args){
   if(this.canvas.closest?.('#game-root')){
    if(!first)first=performance.now()
    if(!attached.has(this.canvas)){attached.add(this.canvas);count++}
    const n=args[key.startsWith('drawElements')?1:2]
    const copies=key.endsWith('Instanced')?args.at(-1):1
    stats.calls++
    stats.tri+=copies*(args[0]===4?Math.floor(n/3):args[0]===5||args[0]===6?Math.max(0,n-2):0)
    lastCanvas=this.canvas
   }
   return fn.apply(this,args)
  }
 }
 const raf=window.requestAnimationFrame.bind(window),queries=[]
 window.pending=0
 window.requestAnimationFrame=cb=>raf(t=>{
   const gl=lastCanvas?.getContext('webgl2')
   const ext=gl?.getExtension('EXT_disjoint_timer_query_webgl2')
   if(ext){
     const bad=gl.getParameter(ext.GPU_DISJOINT_EXT)
     while(queries.length&&queries[0].gl===gl&&(bad||gl.getQueryParameter(queries[0].q,gl.QUERY_RESULT_AVAILABLE))){
       const {q,sample}=queries.shift()
       if(!bad)sample[4]=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6
       gl.deleteQuery(q)
     }
   }
   const query=ext&&window.recording?gl.createQuery():null
   if(query)gl.beginQuery(ext.TIME_ELAPSED_EXT,query)
   const before=performance.now()
   stats={calls:0,tri:0}
   window.simTime=0;window.stepCount=0
   cb(t)
   const ms=performance.now()-before
   if(query)gl.endQuery(ext.TIME_ELAPSED_EXT)
   if(stats.calls){
    if(window.monitor)window.frameData.push(t)
    if(prev&&t>prev&&window.recording){
     const sample=[t-prev,ms,stats.calls,stats.tri,null,window.simTime,window.stepCount]
     window.samples.push(sample)
     if(query)queries.push({q:query,sample,gl})
    }else if(query)gl.deleteQuery(query)
    prev=t
    window.last={first,when:performance.now(),width:lastCanvas.width,height:lastCanvas.height,count,stat:stats,vram,peakBuffers}
   }else if(query)gl.deleteQuery(query)
   window.pending=queries.length
 })
}
try{
 await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))
 const addr='http://127.0.0.1:'+server.address().port+'/'
 browser=await browserSession(editorBrowser,false,{signal:stop.signal})
 const {socket}=browser
 console.log('OWNED',browser.pid,browser.profile,addr)
 const until=async(fn,ms=15000)=>{
  let until=Date.now()+ms
  while(Date.now()<until){stop.signal.throwIfAborted();if(await fn())return;await wait(40)}
  throw Error('Timeout '+fn)
 }
 const {send,evaluate,errors}=playerSession({socket})
 await send('Page.enable');await send('Runtime.enable')
 await send('Emulation.setDeviceMetricsOverride',{width:1000,height:600,deviceScaleFactor:1,mobile:false})
 await send('Page.addScriptToEvaluateOnNewDocument',{source:'('+observe.toString()+')()'})
 const hud="document.querySelector('#signal-run')?.dataset"
 const key=async(code,type)=>send('Input.dispatchKeyEvent',{type,code,key:code==='Space'?' ':code.slice(-1).toLowerCase()})
 async function load(profile,scale,id){
  const url=addr+'?test='+id
  await send('Page.navigate',{url})
  await until(()=>evaluate("location.href==="+JSON.stringify(url)+"&& window.last && "+(view.startsWith('cell')?'true':hud+".step==='0'")+" && !document.querySelector('[data-maverick-loading]')"),45000)
  const cold=await evaluate('window.last')
  const set=await evaluate('('+function(profile,scale){
   return [['Preview quality',profile],['Render scale',scale]].map(([name,value])=>{
    const el=document.querySelector('select[aria-label="'+name+'"]')
    el.value=value;el.dispatchEvent(new Event('change'));return el.value})
  }+')('+JSON.stringify(profile)+','+JSON.stringify(scale)+')')
  assert.deepEqual(set,[profile,scale])
  await wait(1200);assert.deepEqual(errors,[])
  return {cold,data:await evaluate(`(()=>{const c=document.querySelector('#game-root canvas'),gl=c.getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');return {...window.last,gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),timers:!!gl.getExtension('EXT_disjoint_timer_query_webgl2'),mem:typeof performance.measureUserAgentSpecificMemory,download:[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')].reduce((a,r)=>a+r.encodedBodySize,0)}})()`)}
 }
 const analyzer=JSON.parse(fs.readFileSync(new URL('../../node_modules/@morvillestudios/maverick/package.json',import.meta.url))).version
 const env={analyzer,probeDigest,cpu:os.cpus()[0].model,ram:os.totalmem(),os:os.release(),browser:(await send('Browser.getVersion')).product,build,assets}
 console.log(env)
 const round=async()=>{
  for(const [code,n] of [['KeyD',1],['KeyW',2],['Space',3],['KeyD',3],['KeyA',4],['KeyS',5],['Space',6],['Space',0]]){
   await key(code,'keyDown');await until(()=>evaluate(hud+'.held && '+hud+'.step=='+n))
   if(n===6)assert.equal(await evaluate(hud+'.attempts'),'1')
   await key(code,'keyUp');await until(()=>evaluate(hud+".held===''"))
  }
 }
 const shot=async id=>fs.writeFileSync(path.join(dir,id+'.png'),Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'))
 const recover=async()=>{
  const before=await evaluate('window.last')
  await key('KeyR','keyDown');await key('KeyR','keyUp')
  await until(()=>evaluate('window.last.count>'+before.count),30000)
  const after=await evaluate('window.last')
  assert.equal(after.width,before.width);assert.equal(after.height,before.height)
  if(!view.startsWith('cell'))assert.equal(await evaluate(hud+'.step'),'0');assert.deepEqual(errors,[])
  return {before,after}
 }
 const heap=async()=>{
  const {usedSize,backingStorageSize}=await send('Runtime.getHeapUsage')
  assert.ok(Number.isFinite(usedSize)&&Number.isFinite(backingStorageSize))
  return {usedSize,backingStorageSize}
 }
 const blankHeap=async()=>{
  await send('Page.navigate',{url:new URL(blank,addr).href})
  await until(()=>evaluate("document.title==='QA baseline' && document.readyState==='complete'"))
  await send('HeapProfiler.collectGarbage')
  return heap()
 }
 if(mode==='sustain'){
  const info=await load('quality','1','extended')
  const profile={mode:'pc',backend:'webgl2',width:info.data.width,height:info.data.height,hz:60}
  assert.equal(await evaluate("document.visibilityState"),'visible')
  await evaluate('window.monitor=true')
  const minutes=[]
  let prev,acc=0,current=[],rounds=0
  while(minutes.length<15){
   await round();rounds++
   const stamps=await evaluate('window.frameData.splice(0)')
   for(const t of stamps){
    if(prev!=null){
     const dt=t-prev
     assert.ok(dt>0)
     current.push(dt);acc+=dt
     if(acc>=60000){
      minutes.push(current);acc=0;current=[]
      const interruptions=await evaluate('window.interruptions')
      const result=sustainedDeviceRun({profile,minutes,interruptions})
      console.log(minutes.length,rounds,result.minutes.at(-1),result.complete,result.pass)
      write('extended',{info,env,profile,minutes,rounds,interruptions,result})
      if(minutes.length===15){
       assert.equal(result.complete,true)
       assert.equal(result.pass,true,'Sustained frame-time limits failed')
      }
     }
    }
    prev=t
   }
   assert.deepEqual(errors,[])
  }
  await evaluate('window.monitor=false')
  assert.equal(await evaluate('window.last.count'),1)
 }else if(mode==='views'){
  for(const id of ['0','1','cell-floor','cell-all']){
   view=id
   const baseline=await blankHeap()
   const x=await load('quality','1',id)
   await send('HeapProfiler.collectGarbage')
   const loaded=await heap()
   await shot('before'+id)
   const result=await recover()
   await wait(1000);await shot('after'+id)
   await send('HeapProfiler.collectGarbage')
   const restarted=await heap()
   if(!id.startsWith('cell'))await round()
   write('close'+id,{env,x,result,baseline,loaded,restarted})
   console.log(id,x.cold.first,result.before.stat,result.after.stat)
  }
 }else{
  const options=['performance','balanced','quality'].flatMap(p=>[['0.65','low'],['0.8','medium'],['1','high']].map(([s,r])=>[p,s,r]))
  const entries=mode==='smoke'?[]:options.slice(0,-1)
  for(const [profile,scale,res,probe] of [['quality','1','high',false],...entries,options.at(-1)]){
   timed=probe!==false
   const preset=profile+'-'+res,id=timed?preset:'control'
   const baseline=await blankHeap()
   const info=await load(profile,scale,id)
   const {width,height}=info.data
   assert.ok(await evaluate("window.crossOriginIsolated && document.visibilityState==='visible'"))
   const duration=mode==='smoke'?1500:preset==='quality-high'?60000:10000
   const scenario=duration>=60000?'extended':'typical'
   const heaps=[await heap()]
   await evaluate('window.samples=[];window.recording=true')
   const start=Date.now()
   let rounds=0
   do{
    await round()
    heaps.push(await heap())
    rounds++
   }while(Date.now()-start<duration)
   await evaluate('window.recording=false')
   await until(()=>evaluate('window.pending===0'))
   await send('HeapProfiler.collectGarbage')
   const retained=await heap()
   const samples=await evaluate('window.samples')
   assert.deepEqual(errors,[])
   assert.deepEqual(await evaluate('window.interruptions'),[])
   const {steps,capture}=gameCapture(id,info,samples,timed)
   // A sampled V8 delta is diagnostic. It is not the engine's calibrated
   // working set, so the peaks.memory field intentionally stays absent.
   const delta=key=>Math.max(...heaps.map(h=>h[key]))-baseline[key]
   const memory={js:delta('usedSize'),backing:delta('backingStorageSize')}
   const plan={engine:'1.1.0',build:timed?probeDigest:build,assets,fixture:'actions-13',profile:{mode:'pc',backend:'webgl2',width,height,hz:60},seed:1,tickHz:60,limits:{},run:()=>capture}
   const report=await benchmarkGame(plan,preset,scenario,false)
   assert.equal(report.complete,false);assert.equal(report.draft,null)
   write(id,{env,preset,rounds,info,samples,report,steps,memory,baseline,heaps,retained})
   console.log(id,width,height,rounds,samples.length,steps,report.peaks.frame95.value,report.peaks.cpu?.value,report.peaks.gpu?.value,memory)
  }
 }
}finally{await dispose()}
