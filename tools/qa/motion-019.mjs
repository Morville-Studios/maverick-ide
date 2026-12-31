// Private Round 295 source preflight. No partner code or generated motion.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {setTimeout as wait} from 'node:timers/promises'
import {castGrant} from '../cast-grant.mjs'
import {browserSession,closeResources} from './browser-session.mjs'
import {editorBrowser} from './editor-browser.mjs'
import {playerSession} from './player-session.mjs'
import {installRuntime,npm} from './journey-runtime.mjs'
import {installedFixture} from './temporary.mjs'

const actor='fc03ce1ea9bb7d7dbb5d5ac3564e19ce9583ac19afd95e60576ea10838e35e61'
const manifest='dbf0b31776760a664965c2cbc82fca306cb8c9a5710ecd2ec160b1a0e1b12db4'
const hash=data=>createHash('sha256').update(data).digest('hex')
function verified(file,digest){
  const stat=fs.lstatSync(file)
  assert.ok(stat.isFile()&&stat.size<2*1024*1024&&!path.relative(file,fs.realpathSync(file)))
  const data=fs.readFileSync(file)
  assert.equal(hash(data),digest)
  return JSON.parse(data)
}

const [source,receipt]=process.argv.slice(2)
assert.ok(source&&receipt,'Supply the Round 295 manifest.json and stageStride295 final angles.json')
fs.mkdirSync('.artifacts',{recursive:true})
await installedFixture(path.resolve('.artifacts/motion-019-'),async dir=>{
  const file=path.resolve(source)
  const build=verified(file,manifest)
  const [entry]=build.entries
  assert.equal(entry.sha256,actor)
  const {physics,binding}=entry.collision
  const sidecar=verified(path.join(path.dirname(file),physics.path),physics.sha256)
  assert.equal(sidecar.bindingId,binding.bindingId)
  assert.equal(sidecar.assetId,binding.assetId)
  const [stage]=verified(path.resolve(receipt),'3d5f4ad38d31424cfd065f6f3b44667ce8f0041efe3a704a7bac4cb82389e5b4')
  assert.equal(stage.length,480)
  console.log('Reference only',stage.length,'frames, pivot yaw',stage[260].yaw,
    'return root displacement (m)',stage[449].root.map((v,i)=>v-stage[294].root[i]))
  const root=path.join(dir,'game')
  execFileSync(process.execPath,['tools/qa/scaffold.mjs',root,'--template','room'])
  installRuntime(root)
  console.log('Maverick',JSON.parse(fs.readFileSync(path.join(root,'node_modules/@morvillestudios/maverick/package.json'))).version)
  const resolve=createRequire(path.join(root,'package.json')).resolve
  const engine=await import(pathToFileURL(resolve('@morvillestudios/maverick/production')))
  const roomFile=path.join(root,'public/room.json')
  const room=JSON.parse(fs.readFileSync(roomFile))
  const grant=castGrant(root,file)
  const result=await grant.preview({manifest,castProject:build.projectId,castRevision:build.revision,
    member:entry.id,lod:entry.lod,actor:'guest',replace:false,license:'Private review only'},room)
  const bytes=result.read()
  const {metadata}=engine.inspectGLB(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),{metadata:true})
  const [skin]=metadata.skins
  assert.deepEqual(skin.rig,build.rig)
  assert.deepEqual(skin.joints.slice(0,55),build.rig.joints.map(j=>j.name))
  assert.equal(skin.joints.length,95)
  assert.deepEqual(result.change.clips,entry.clips.map(c=>c.name))
  console.log('Verified rig',skin.rig.id,skin.rig.version,'skin',skin.joints.length,'morphs',metadata.morphs.length,
    'sidecar shapes',sidecar.shapes.length,'clips',result.change.clips)
  const model='models/'+actor+'.glb'
  fs.mkdirSync(path.join(root,'.maverick-room/models'),{recursive:true})
  fs.writeFileSync(path.join(root,'.maverick-room',model),bytes,{flag:'wx'})
  fs.writeFileSync(roomFile,JSON.stringify(room))
  npm(['test'],root)
  npm(['run','build'],root)
  const reopened=JSON.parse(fs.readFileSync(path.join(root,'dist/room.json')))
  engine.validateRoom(reopened)
  assert.deepEqual(reopened,room)
  assert.equal(hash(fs.readFileSync(path.join(root,'dist',model))),actor)
  const {preview,createServer}=await import(pathToFileURL(path.join(root,'node_modules/vite/dist/node/index.js')))
  const host={host:'127.0.0.1',port:0}
  const browser=await browserSession(editorBrowser)
  try{
    const {send,evaluate,errors}=playerSession(browser)
    await send('Runtime.enable')
    await send('Page.enable')
    for(const production of [false,true]){
      const server=production?await preview({root,configFile:false,preview:host}):await createServer({root,server:host})
      try{
        if(!production)await server.listen()
        const url='http://127.0.0.1:'+server.httpServer.address().port+'/'
        await send('Page.navigate',{url})
        let loaded=false
        for(let i=0;i<400&&!loaded;i++){
          await wait(150)
          assert.deepEqual(errors,[])
          loaded=await evaluate(`location.href===${JSON.stringify(url)} && !!document.querySelector('#game-root canvas') &&
            !!document.querySelector('#room-backend')?.textContent &&
            performance.getEntriesByType('resource').some(r=>r.name.includes('${model}')&&r.decodedBodySize===${bytes.length})`)
        }
        assert.ok(loaded,await evaluate('document.body.innerText'))
        await send('Page.navigate',{url:'about:blank'})
        console.log('PASS',production?'production':'preview','Room canvas and full GLB transfer')
      }finally{await closeResources(server)}
    }
  }finally{
    await closeResources(browser)
    assert.equal(fs.existsSync(browser.profile),false)
    assert.throws(()=>process.kill(browser.pid,0),{code:'ESRCH'})
  }
  console.log('PENDING walking greeting, contacts, continuous visual comparison and artist approval')
})
