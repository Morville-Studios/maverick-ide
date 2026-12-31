import {installedFixture} from './temporary.mjs'
import {examples} from '../editor/engine-examples.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {gzipSync} from 'node:zlib'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'
import {setTimeout as wait} from 'node:timers/promises'
import {browserSession,closeResources} from './browser-session.mjs'
import {editorBrowser} from './editor-browser.mjs'
import {installRuntime,npm} from './journey-runtime.mjs'
import {starterRoom} from '@morvillestudios/maverick/production'
import {inspectRoute} from '../editor/room-navigation.mjs'

assert.ok(!process.env.MAVERICK_ARCHIVE,'Use the published npm package for this check')
fs.mkdirSync('.artifacts',{recursive:true})

// Measured published 1.3.0 builds. Starters resolve their own tooling.
// Compare largest, all JS (including lazy chunks), and sum of per-file gzip.
const baseline130={
  room:{starter:[385648,1741091,526161]},
  blank:{starter:[308839,887611,247777],title:[308839,888464,248004]},
  starter:{starter:[308839,888466,248146],title:[308839,889319,248364]},
  platformer:{starter:[308839,888899,248274],title:[308839,889752,248460]},
  'top-down':{starter:[308839,888955,248291],title:[308839,889808,248485]},
  isometric:{starter:[309087,910071,254689],title:[309087,910924,254892]},
  'visual-game':{starter:[308839,961769,266633],title:[308839,961767,266635]}
}

// Maverick 1.0 / Vite 8.4.6 baseline, including lazy files. Each pair is raw and
// individually gzipped JS in bytes for the matching startup scene.
const budgets={
  room:{starter: [1903947,574272]},
  blank:{starter:[1056221,298113],title:[1057074,298340]},
  starter:{starter:[1057077,298484],title:[1057930,298702]},
  platformer:{starter:[1057035,298451],title:[1057888,298638]},
  'top-down':{starter:[1057091,298470],title:[1057944,298663]},
  isometric:{starter:[1060401,299625],title:[1061254,299829]},
  'visual-game':{starter:[1077301,302570],title:[1077299,302572]}
}

function checkExamples(root){
  const room=starterRoom()
  room.landscape=[{x:4,z:3,y:3,deck:1}]
  const points=[{x:4,z:3,deck:0},{x:4,z:3,deck:1}]
  const sample=path.join(root,'src/game/RouteExample.ts')
  fs.writeFileSync(sample,inspectRoute(room,points,'ladder').source,{flag:'wx'})
  const snippets=examples.map(({code},index)=>{
    const file=path.join(root,'src/game','Example'+index+'.ts')
    fs.writeFileSync(file,code,{flag:'wx'})
    return file
  })
  npm(['test'],root)
  for(const file of snippets)fs.unlinkSync(file)
  fs.unlinkSync(sample)
}

async function verify(template,startup){
  await installedFixture(path.resolve('.artifacts/standalone-'),dir=>checkGame(template,startup,dir))
}

async function checkGame(template,startup,dir){
  const root=path.join(dir,'game')
  console.log('Standalone project',template,startup,root)
  execFileSync(process.execPath,['tools/qa/scaffold.mjs',root,'--template',template,'--startup-scene',startup,'--profile','quality'])
  installRuntime(root)
  const {packages}=JSON.parse(fs.readFileSync(path.join(root,'package-lock.json')))
  console.log('Standalone dependencies',...['@morvillestudios/maverick','three','vite','rolldown']
    .map(name=>name+'@'+packages['node_modules/'+name].version))
  assert.ok(!fs.existsSync(path.join(root,'tools/editor')))
  if(template==='room')checkExamples(root)
  else npm(['test'],root)
  npm(['run','build'],root)
  const assets=path.join(root,'dist/assets')
  const chunks=fs.readdirSync(assets).filter(f=>f.endsWith('.js')).map(name=>({
    name, bytes:fs.statSync(path.join(assets,name)).size
  })).sort((a,b)=>b.bytes-a.bytes)
  assert.ok(chunks.length && chunks[0].bytes<=(template==='room'?390000:360000),JSON.stringify(chunks))
  assert.doesNotMatch(fs.readFileSync(path.join(root,'dist/index.html'),'utf8'),/three-gpu-|gpu-backend-|webgpu-surface-|actors-|GLTFLoader-|SkeletonUtils-/)
  const total=chunks.reduce((sum,chunk)=>sum+chunk.bytes,0)
  const gzip=chunks.reduce((sum,{name})=>sum+gzipSync(fs.readFileSync(path.join(assets,name))).length,0)
  console.log('Largest JS',chunks[0].name,chunks[0].bytes,'bytes, total',total,'gzip',gzip)
  const [largest,rawLimit,gzipLimit]=baseline130[template][startup]
  assert.ok(chunks[0].bytes<=largest,'Largest JS exceeds '+largest)
  assert.ok(total<=rawLimit,'All JS exceeds '+rawLimit)
  assert.ok(gzip<=gzipLimit,'Compressed JS exceeds '+gzipLimit)
  const [previousRaw,previousGzip]=budgets[template][startup]
  // The 1.1 engine adds player services and a larger lazy GPU graph.
  const maxRaw=previousRaw+(template==='room'?120000:30000)
  const maxGzip=previousGzip+(template==='room'?35000:10000)
  // Charge the new PNG at full size in both comparisons, even when cached.
  const mark=fs.readdirSync(assets).find(name=>/^loading-mark-.*\.png$/.test(name))
  assert.ok(mark,'Missing local loading mark')
  const image=fs.readFileSync(path.join(assets,mark))
  const engine=fs.readFileSync(path.join(root,'node_modules/@morvillestudios/maverick/dist/esm/index.js'),'utf8')
  const inline=engine.match(/var mark = 'data:image\/png;base64,([A-Za-z0-9+/=]+)'/)
  assert.ok(inline && image.equals(Buffer.from(inline[1],'base64')),'Loading mark differs from installed engine')
  const game=chunks.find(({name})=>name.startsWith('maverick-game-'))
  assert.ok(fs.readFileSync(path.join(assets,game.name),'utf8').includes(mark))
  assert.ok(total+image.length<=maxRaw,'JS and mark exceed '+maxRaw+' bytes')
  assert.ok(gzip+image.length<=maxGzip,'Gzipped JS and mark exceed '+maxGzip+' bytes')
  if(process.env.MAVERICK_QA_PORTABLE==='1'){
    console.log('PASS:',template,startup,'standalone build and bundle budgets')
    return
  }
  const {preview}=await import(pathToFileURL(path.join(root,'node_modules/vite/dist/node/index.js')))
  const server=await preview({root,configFile:false,preview:{host:'127.0.0.1',port:0}})
  let browser
  try{
    browser=await browserSession(editorBrowser)
    const {socket}=browser, calls=new Map(), errors=[]
    let serial=0
    socket.onmessage=event=>{
      const message=JSON.parse(event.data)
      if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.exception?.description)
      calls.get(message.id)?.(message)
    }
    function send(method,params={}){
      return new Promise((resolve,reject)=>{
        const id=++serial
        const timeout=setTimeout(()=>reject(Error(method+' timeout')),30000)
        calls.set(id,message=>{
          clearTimeout(timeout)
          calls.delete(id)
          if(message.error)reject(Error(message.error.message))
          else resolve(message.result)
        })
        socket.send(JSON.stringify({id,method,params}))
      })
    }
    async function evaluate(expression){
      const answer=await send('Runtime.evaluate',{expression,returnByValue:true})
      if(answer.exceptionDetails)throw Error(answer.exceptionDetails.exception.description)
      return answer.result.value
    }
    async function until(expression){
      for(let i=0;i<300;i++){
        assert.deepEqual(errors,[])
        if(await evaluate(expression))return
        await wait(100)
      }
      throw Error(expression+' · '+await evaluate('document.body.innerText'))
    }
    await send('Page.enable')
    await send('Runtime.enable')
    await send('Page.addScriptToEvaluateOnNewDocument',{source:`
      window.draws=0
      window.submissions=0
      if(window.GPUQueue){
        const submit=GPUQueue.prototype.submit
        GPUQueue.prototype.submit=function(...args){window.submissions++;return submit.apply(this,args)}
      }
      const gl=WebGL2RenderingContext.prototype
      for(const method of ['drawArrays','drawElements','drawElementsInstanced']){
        const draw=gl[method]
        gl[method]=function(...args){window.draws++;return draw.apply(this,args)}
      }
    `})
    await send('Page.navigate',{url:'http://127.0.0.1:'+server.httpServer.address().port+'/'})
    if(template!=='room'){
      await until("window.draws>0 && document.querySelectorAll('#game-root canvas').length===1 && !document.querySelector('[data-maverick-loading]')")
      await evaluate("document.querySelector('#game-root canvas').focus()")
      const key=startup==='title'?'Enter':'ArrowRight'
      const screenshot=async()=> (await send('Page.captureScreenshot',{format:'png'})).data
      const title=startup==='title'?await screenshot():null
      if(title && template==='visual-game'){
        const {x,y}=await evaluate(`(()=>{
          const rect=document.querySelector('#game-root canvas').getBoundingClientRect()
          return {x:rect.left+rect.width*115/640,y:rect.top+rect.height*61/360}
        })()`)
        for(const type of ['mousePressed','mouseReleased']){
          await send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1})
        }
      }else{
        for(const type of ['keyDown','keyUp']){
          await send('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:key==='Enter'?13:39})
          await wait(150)
        }
      }
      const count=await evaluate('window.draws')
      await until('window.draws>'+count)
      await wait(350)
      if(title)assert.notEqual((await screenshot())===title,true,'Start input left the title unchanged')
      assert.equal(await evaluate("document.querySelector('#game-root canvas').getContext('webgl2').getError()"),0)
      assert.deepEqual(errors,[])
      console.log('PASS:',template,startup,'production playback')
      return
    }
    await until("document.querySelector('#game-root canvas') && document.querySelector('#room-backend')?.textContent")
    const actual=await evaluate("document.querySelector('#room-backend').textContent")
    console.log('Auto chose',actual)
    if(actual==='webgpu'){
      await until('window.submissions>2')
      console.log('WebGPU submitted frames')
    }else await until('window.draws>0')
    await evaluate(`(()=>{
      const select=document.querySelector('select[aria-label="Graphics backend"]')
      select.value='webgl2'
      select.dispatchEvent(new Event('change'))
    })()`)
    await until("document.querySelector('#room-backend').textContent==='webgl2' && window.draws>0")
    await evaluate("window.beforeCanvas=document.querySelector('#game-root canvas');window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyR'}))")
    await until("document.querySelector('#game-root canvas')!==window.beforeCanvas")
    const before=await evaluate('window.draws')
    await until('window.draws>'+before)
    assert.equal(await evaluate("document.querySelectorAll('#game-root canvas').length"),1)
    assert.equal(await evaluate("document.querySelector('#game-root canvas').getContext('webgl2').getError()"),0)
    await send('Page.addScriptToEvaluateOnNewDocument',{source:"localStorage.clear();Object.defineProperty(navigator,'gpu',{value:undefined});window.noGPU=true"})
    await send('Page.reload',{ignoreCache:true})
    await until("window.noGPU && document.querySelector('#room-backend')?.textContent.startsWith('webgl2') && window.draws>0")
    console.log('Verified Auto fallback with WebGPU unavailable')
    assert.deepEqual(errors,[])
    console.log('PASS: independent production build, WebGL2 selection, recovery and continued drawing')
  }finally{
    await closeResources(browser,server)
  }
}

// Vite preview sets NODE_ENV=production. Isolate each game so the next npm
// install includes its build dependencies and gets a fresh module cache.
if(process.argv.includes('--all')){
  const cases=[['room','starter']]
  for(const template of ['blank','starter','platformer','top-down','isometric','visual-game']){
    for(const startup of ['starter','title'])cases.push([template,startup])
  }
  const failures=[]
  for(const [template,startup] of cases){
    try{
      execFileSync(process.execPath,[...process.execArgv,process.argv[1],template,startup],{stdio:'inherit'})
    }catch{failures.push(template+'/'+startup)}
  }
  assert.deepEqual(failures,[])
}else{
  await verify(process.argv[2]??'room',process.argv[3]??'starter')
}
