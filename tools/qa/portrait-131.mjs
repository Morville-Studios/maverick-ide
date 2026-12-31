// Local-only comparison. No partner paths, game changes or bundled private assets.
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {setTimeout as wait} from 'node:timers/promises'
import {openGame} from '../../server.mjs'
import {castGrant} from '../cast-grant.mjs'
import {browserSession,closeResources} from './browser-session.mjs'
import {editorBrowser} from './editor-browser.mjs'
import {playerSession} from './player-session.mjs'
import {installedFixture} from './temporary.mjs'
import {npm} from './journey-runtime.mjs'

const [file,digest,member]=process.argv.slice(2)
const hash=data=>createHash('sha256').update(data).digest('hex')
const source=fs.readFileSync(file)
assert.equal(hash(source),digest)
const build=JSON.parse(source)
fs.mkdirSync('.artifacts',{recursive:true})
await installedFixture(path.resolve('.artifacts/portrait-'),async dir=>{
  const evidence=fs.mkdtempSync(path.resolve('.artifacts/portrait-review-'))
  console.log('Private captures',evidence)
  for(const version of ['1.3.0','1.3.1']){
    const root=path.join(dir,version,'portrait-test')
    execFileSync(process.execPath,['tools/qa/scaffold.mjs',root,'--template','room','--backend','webgl2','--project-id','portrait-test'])
    const pkg=path.join(root,'package.json'),data=JSON.parse(fs.readFileSync(pkg))
    const engine='@morvillestudios/maverick'
    assert.equal(data.devDependencies[engine],'1.3.1')
    if(version==='1.3.0'){
      data.devDependencies[engine]=version
      fs.writeFileSync(pkg,JSON.stringify(data))
    }
    npm(['install','--ignore-scripts','--no-audit','--no-fund'],root)
    const scene=path.join(root,'public/room.json'),room=JSON.parse(fs.readFileSync(scene))
    room.nodes=[]
    room.world.camera={kind:'perspective',position:[.35,1.55,1.25],target:[0,1.48,0],fov:.66}
    const grant=castGrant(root,path.resolve(file))
    const cast=await grant.preview({manifest:digest,castProject:build.projectId,castRevision:build.revision,
      member,lod:'gameplay',actor:'guest',replace:false,license:'Private review only'},room)
    const bytes=cast.read(),model='models/'+hash(bytes)+'.glb'
    assert.ok(cast.change.clips.includes('combat'))
    room.actors[0].idle='combat'
    fs.mkdirSync(path.join(root,'.maverick-room/models'),{recursive:true})
    fs.writeFileSync(path.join(root,'.maverick-room',model),bytes,{flag:'wx'})
    fs.writeFileSync(scene,JSON.stringify(room))
    npm(['run','build'],root)
    assert.equal(hash(fs.readFileSync(path.join(root,'dist',model))),hash(bytes))
    fs.copyFileSync(new URL('./portrait-samples.mjs',import.meta.url),path.join(root,'portrait-samples.mjs'))
    assert.ok(!fs.existsSync(path.join(root,'dist/portrait-samples.mjs')))
    console.log(version,model)
    const browser=await browserSession(editorBrowser)
    try{
      const {send,evaluate,errors}=playerSession(browser)
      await send('Runtime.enable')
      await send('Page.enable')
      await send('Emulation.setDeviceMetricsOverride',{width:960,height:600,deviceScaleFactor:1,mobile:false})
      const {preview}=await import(pathToFileURL(path.join(root,'node_modules/vite/dist/node/index.js')))
      for(const target of ['studio','preview','export']){
        const studio=target==='studio'
        const server=target==='export'?await preview({root,configFile:false,preview:{host:'127.0.0.1',port:0}}):await openGame(root)
        try{
          const url='http://127.0.0.1:'+server.httpServer.address().port+(studio?'/tools/editor/room-studio.html':'/')
          await send('Page.navigate',{url})
          const check=studio?"document.querySelector('#status')?.textContent==='Room reopened'":
            "document.querySelector('#room-backend')?.textContent && !document.querySelector('[data-maverick-loading]')"
          for(let i=0;i<400;i++){
            await wait(150)
            assert.deepEqual(errors,[])
            if(await evaluate('location.href==='+JSON.stringify(url)+'&&!!('+check+')'))break
            if(i===399)throw Error(await evaluate('document.body.innerText'))
          }
          if(studio)await evaluate("document.getElementById('inspect-frame').click()")
          else assert.match(await evaluate("document.querySelector('#room-backend').textContent"),/webgl2/i)
          for(const index of [0,1]){
            if(studio&&index)await evaluate("document.getElementById('step').click()")
            await wait(500)
            const frame=await send('Page.captureScreenshot',{format:'png'})
            fs.writeFileSync(path.join(evidence,version+'-'+target+'-'+index+'.png'),Buffer.from(frame.data,'base64'))
          }
          if(studio){
            assert.match(await evaluate("document.getElementById('frame-details').textContent"),/overlaps/)
            assert.match(await evaluate("document.getElementById('metrics').textContent"),/^Tick 1\b/)
            const measurements=await evaluate("import('/portrait-samples.mjs').then(m=>m.measure())")
            assert.equal(measurements.version,version)
            console.log(JSON.stringify(measurements))
          }
          assert.deepEqual(errors,[])
          console.log('Captured',version,target)
          await send('Page.navigate',{url:'about:blank'})
        }finally{await closeResources(server)}
      }
    }finally{
      await closeResources(browser)
      assert.equal(fs.existsSync(browser.profile),false)
      assert.throws(()=>process.kill(browser.pid,0),{code:'ESRCH'})
    }
    assert.equal(JSON.parse(fs.readFileSync(pkg)).devDependencies[engine],version)
  }
})
