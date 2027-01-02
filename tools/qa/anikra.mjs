// Local only. Run on a trusted arena checkout. Copy source, never configuration,
// secrets or the consumer's node_modules. No game services or accounts needed.
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {installedFixture} from './temporary.mjs'
import {installRuntime,npm} from './journey-runtime.mjs'
import {browserSession,closeResources} from './browser-session.mjs'
import {playerSession} from '../player-session.mjs'
import {editorBrowser} from './editor-browser.mjs'
import {gameBuildConfig} from '../editor/game-build-template.mjs'

assert.ok(!process.env.GITHUB_ACTIONS && process.env.MAVERICK_QA_PORTABLE!=='1')
assert.ok(process.argv[2],'Pass a trusted ANIKRA arena folder')
const arena=path.resolve(process.argv[2])
const engine='@morvillestudios/maverick'
const json=file=>JSON.parse(fs.readFileSync(file,'utf8'))
const digest=data=>createHash('sha256').update(data).digest('hex')
fs.mkdirSync('.artifacts',{recursive:true})
const controller=new AbortController()
const abort=()=>controller.abort()
process.once('SIGINT',abort)
process.once('SIGTERM',abort)

async function run(id,source,version,browser,evidence){
  const circus=id==='circus'
  const root=path.join(evidence,id)
  fs.mkdirSync(root)
  fs.cpSync(path.join(source,'src'),path.join(root,'src'),{recursive:true,filter:file=>{
    assert.ok(!fs.lstatSync(file).isSymbolicLink(),'Unexpected link in src')
    return true
  }})
  const manifest=json(path.join(source,'package.json'))
  // Preview sets NODE_ENV=production. Always install each project's dev tools.
  process.env.npm_config_include='dev'
  const baseline=manifest.devDependencies[engine]
  assert.equal(baseline,circus?'1.3.1':'1.2.1')
  const write=(file,data)=>fs.writeFileSync(path.join(root,file),data,{flag:'wx'})
  manifest.devDependencies[engine]=version
  write('package.json',JSON.stringify(manifest))
  if(version==='1.2.1'){
    write('package-lock.json',fs.readFileSync(path.join(source,'package-lock.json')))
    npm(['ci','--ignore-scripts','--no-audit','--no-fund'],root)
  }else installRuntime(root)
  const entry=json(path.join(root,'package-lock.json')).packages['node_modules/'+engine]
  assert.equal(entry.version,version)
  assert.ok(entry.integrity && entry.resolved.startsWith('https://registry.npmjs.org/'))
  if(circus)write('maverick.esm.js',"export * from '@morvillestudios/maverick'")
  const imports=circus?"import {CircusGame as Consumer} from './src/game/CircusGame.js'":
    "import {MyGame as Consumer} from './src/game/MyGame.ts';import {TableUI} from './src/game/TableUI.ts';import {CardFinish} from './src/game/CardFinish.ts';import {brand} from './src/game/MenuArt.ts';import {surface} from './src/game/GameSurface.ts'"
  write('probe.js',imports+"\nimport {createNative2D} from '@morvillestudios/maverick/render3d'\n"+
    'window.measure='+measure.toString())
  write('index.html','<div id="game-root"></div><script type="module" src="./probe.js"></script>')
  write('vite.config.cjs',gameBuildConfig())
  const files=fs.readdirSync(path.join(root,'src'),{recursive:true}).sort()
  const hash=createHash('sha256')
  for(const file of files){
    const src=path.join(root,'src',file)
    if(fs.statSync(src).isFile())hash.update(file.replaceAll('\\','/')).update(fs.readFileSync(src))
  }
  console.log(id,version,hash.digest('hex'),entry.integrity)
  npm(['exec','--offline','--','vite','build','--base=./'],root)
  const {preview}=await import(pathToFileURL(path.join(root,'node_modules/vite/dist/node/index.js')))
  const server=await preview({root,configFile:false,preview:{port:0,host:'127.0.0.1',open:false}})
  const {send,evaluate,errors}=playerSession(browser)
  try{
    await send('Runtime.enable')
    await send('Page.enable')
    await send('Emulation.setDeviceMetricsOverride',{width:1000,height:600,deviceScaleFactor:1,mobile:false})
    const url='http://127.0.0.1:'+server.httpServer.address().port+'/'
    for(const mode of circus?['three','canvas2d']:['external','three','canvas2d','external-foil','external-foil-cache','world']){
      controller.signal.throwIfAborted()
      await send('Page.navigate',{url})
      await evaluate('new Promise((resolve,reject)=>{let n=0;function poll(){if(window.measure)resolve(true);else if(++n>400)reject(Error("missing entry"));else setTimeout(poll,25)}poll()})')
      const result=await evaluate('measure('+JSON.stringify(mode)+','+circus+')')
      console.log(id,mode,JSON.stringify(result))
      assert.equal(result.visible,1)
      assert.equal(result.frames,60)
      if(mode==='three'||mode==='world'){
        assert.equal(result.gl,1)
        assert.equal(result.full,0)
      }
      if(mode.includes('foil'))assert.equal(result.foil,true)
      const frame=Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64')
      console.log('Capture',digest(frame))
      if(process.env.MAVERICK_ANIKRA_CAPTURES)fs.writeFileSync(path.join(process.env.MAVERICK_ANIKRA_CAPTURES,id+'-'+mode+'.png'),frame,{flag:'wx'})
      const menu=await evaluate('window.stopProbe()')
      console.log('MenuArt.brand',menu)
      if(!circus)assert.equal(menu,mode==='three'||mode==='world'?'Native clip requires a convex quad':'accepted')
      await send('Page.navigate',{url:'about:blank'})
      assert.deepEqual(errors,[])
    }
  }finally{await closeResources(server)}
}

// Serialized into disposable browser entries only. Always render the final frame.
async function measure(mode,circus){
  const contexts=new Set()
  const getContext=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(...args){
    const ctx=getContext.apply(this,args)
    if(ctx instanceof WebGL2RenderingContext)contexts.add(ctx)
    return ctx
  }
  let full=0,uploads=0,draws=0
  const game=new Consumer(()=>{})
  const view=game.Viewport
  const native=mode==='world'
  if(!mode.startsWith('external'))Object.assign(view.Config,{
    renderer:native?'external':mode.split('-')[0],present2D:undefined,native2D:native?createNative2D:undefined
  })
  const canvas=game.mount(document.getElementById('game-root'),{deferStart:true,shell:false})
  for(const name of ['texImage2D','texSubImage2D','drawArrays','drawElements','drawElementsInstanced','drawArraysInstanced']){
    const api=WebGL2RenderingContext.prototype
    const original=api[name]
    api[name]=function(...args){
      if(name.startsWith('draw'))draws++
      else{
        uploads++
        if(args.some(s=>s instanceof HTMLCanvasElement&&s.width===canvas.width&&s.height===canvas.height))full++
      }
      return original.apply(this,args)
    }
  }
  const ui=circus?null:new TableUI()
  const foil=mode.includes('foil')?new CardFinish():null
  const ink=document.createElement('canvas')
  ink.width=320
  ink.height=464
  const pen=ink.getContext('2d')
  pen.fillStyle='#6288ae'
  pen.fillRect(0,0,320,464)
  if(ui)ui.begin(game)
  const elapsed=[],wall=[]
  let previous,valid=false
  for(let i=-20;i<60;i++){
    const t=await new Promise(resolve=>requestAnimationFrame(resolve))
    if(i===0)full=uploads=draws=0
    const start=performance.now()
    view.clear()
    if(mode==='world')view.draw3D({
      camera:{kind:'perspective',position:[0,0,4],target:[0,0,0],fov:0.8},
      nodes:[{id:'object',shape:'box',rotation:[0.2,i/100,0],color:0x1c9daa}],
      overlays:[{width:960,height:540,items:[
        {x:810,y:20,width:90,height:90,image:ink,masks:[{shape:'ellipse',x:810,y:20,width:90,height:90}]}
      ]}],
      ambient:0.9,background:0x0f172a
    })
    if(circus)game.drawHud()
    else{
      for(let k=0;k<6;k++){
        ui.box(20,25+k*62,210,52,'#151849','#704cd1')
        ui.text('Sample '+k,125,51+k*62)
      }
      if(foil){
        const target=surface(canvas)
        const cached=mode.endsWith('-cache')
        valid=foil.draw(target,ui.ctx,ink,510,270,275,0.12,i/120,false,0.4,0.6,0,cached?'panels':undefined)
        if(cached)target.cacheControls('empty')
      }
    }
    view.flush()
    if(i>=0){elapsed.push(t-previous);wall.push(performance.now()-start)}
    previous=t
  }
  const percentile=(values,p)=>+values.sort((a,b)=>a-b)[Math.ceil(p*values.length)-1].toFixed(3)
  const result={frames:elapsed.length,visible:document.querySelectorAll('canvas').length,gl:contexts.size,
    size:[canvas.width,canvas.height],full,uploads,draws,foil:valid,ms:[percentile(elapsed,.5),percentile(elapsed,.95)],
    submit:[percentile(wall,.5),percentile(wall,.95)]}
  window.stopProbe=()=>{
    try{
      if(circus)return 'not applicable'
      brand(ui,0,960,'Sample',100,25,'')
      return 'accepted'
    }catch(error){return error.message}
    finally{game.unmount()}
  }
  return result
}

await installedFixture(path.resolve('.artifacts/anikra-'),async evidence=>{
  const browser=await browserSession(editorBrowser,false,{signal:controller.signal})
  try{
    await run('arena',arena,'1.2.1',browser,evidence)
    await run('candidate',path.join(evidence,'arena'),'1.3.1',browser,evidence)
    await run('circus',path.resolve('fixtures/circus'),'1.3.1',browser,evidence)
  }finally{
    await closeResources(browser)
    assert.ok(!fs.existsSync(browser.profile))
  }
})
