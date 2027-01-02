import {installedFixture} from './temporary.mjs'
import {browserSession,closeResources} from './browser-session.mjs'
import {editorBrowser} from './editor-browser.mjs'
import {verifyRoomVR} from './room-vr.mjs'
import os from 'node:os'
import {devicePack} from './device-pack.mjs'
import {stageRelayCast,relayMotion,recordRelayCast} from './relay-cast.mjs'
// npm run verify:room creates a new headless wizard game, edits it and previews its web export.
// To supply other models, use npm run verify:room -- <disposable game> [first.glb second.glb].
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { setTimeout as wait } from 'node:timers/promises'

import { openGame } from '../../server.mjs'
import { installRuntime } from './journey-runtime.mjs'

await installedFixture(path.join(os.tmpdir(),'Maverick Room QA – '),async workspace=>{
const externalCast=process.argv[2]==='--signal-run'
const pilot=externalCast||!process.argv[2]
const synthetic=pilot&&!externalCast
const root=pilot?path.join(workspace,'game'):fs.realpathSync(process.argv[2])
if(pilot){
  execFileSync(process.execPath,[fileURLToPath(new URL('./scaffold.mjs',import.meta.url)),root,'--template','room','--project-id','room-pilot','--input-preset','all','--profile','performance','--room-vr','true','--static-detail','true','--character-streaming','true'])
  // Preserve the generated beacon outside this disposable project so Studio
  // still exercises first save, including the no-write preview checks.
  fs.renameSync(path.join(root,'public/room.json'),path.join(workspace,'starter-room.json'))
  fs.copyFileSync(new URL('./fixtures/room/SignalRun.ts',import.meta.url),path.join(root,'src/game/RoomBehavior.ts'))
  fs.copyFileSync(new URL('./interaction-fixture.mjs',import.meta.url),path.join(root,'tools/interaction-preview.mjs'))
  fs.copyFileSync(new URL('./scenery-fixture.mjs',import.meta.url),path.join(root,'tools/scenery-preview.mjs'))
  assert.ok(!fs.existsSync(path.join(root,'tools/editor')))
  const dependencies=JSON.parse(fs.readFileSync(path.join(root,'package.json'))).devDependencies
  assert.equal(dependencies['@morvillestudios/maverick'],'1.3.1')
  const vrSource=fs.readFileSync(path.join(root,'tools/room-vr.js'),'utf8')
  assert.match(vrSource,/startXRSession3D/)
  fs.appendFileSync(path.join(root,'tools/room-entry.js'),"\nimport {rendererVersion3D as qaVersion} from '@morvillestudios/maverick/cinematic'\nglobalThis.qaRendererVersion=qaVersion\n")
  assert.doesNotMatch(vrSource,/startLegacyRoomVR|requestSession\(|requestAnimationFrame\(/)
  assert.ok(!JSON.stringify(dependencies).includes('@modelcontextprotocol'))
  for(const file of ['relay.mjs','relay.d.mts'])fs.copyFileSync(new URL('./fixtures/room/'+file,import.meta.url),path.join(root,'src/game',file))
  fs.copyFileSync(new URL('./fixtures/room/relay-test.mjs',import.meta.url),path.join(root,'tools/playtest.mjs'))
  installRuntime(root)
  const {reviewRelay}=await import('./review-relay.mjs')
  await reviewRelay(root)
}
console.log('Room game',root)
const staged=externalCast?await stageRelayCast(root,workspace,process.argv[3],process.argv[4]):null
const manifest=staged?.manifest??(process.argv[3]?.endsWith('manifest.json')?fs.realpathSync(process.argv[3]):null)
const build=manifest&&JSON.parse(fs.readFileSync(manifest,'utf8'))
function files(tier){
  return build.entries.filter(e=>e.lod===tier).map(e=>{
    assert.match(e.file,/^[\w-]+(?:\.[\w-]+)?\.glb$/)
    return fs.realpathSync(path.join(path.dirname(manifest),e.file))
  })
}
const actors=manifest?[manifest,...files('gameplay')]:['azure','amber'].map((name,index)=>
  fs.realpathSync(process.argv[index+3]??new URL('./fixtures/room/'+name+'.glb',import.meta.url)))
assert.ok(!fs.existsSync(path.join(root,'public/room.json')),'Use a fresh project without an existing room')
const {preview}=await import(pathToFileURL(path.join(root,'node_modules/vite/dist/node/index.js')).href)
const config={root,configFile:path.join(root,'vite.config.cjs'),logLevel:'error'}
const address={host:'127.0.0.1',port:0}
let dev,built,browser,socket
const pending=new Map(),errors=[]
let serial=0
function send(method,params={}){
  return new Promise((resolve,reject)=>{
    const id=++serial
    const timer=setTimeout(()=>{pending.delete(id);reject(Error(method+' timed out'))},300000)
    pending.set(id,message=>{
      clearTimeout(timer)
      if(message.error)reject(Error(method+' '+message.error.message))
      else resolve(message.result)
    })
    socket.send(JSON.stringify({id,method,params}))
  })
}
async function evaluate(expression){
  const result=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true})
  if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description??result.exceptionDetails.text)
  return result.result.value
}
async function until(expression,timeout=90000){
  const deadline=Date.now()+timeout
  while(Date.now()<deadline){
    if(errors.length)throw Error(errors.join('\n'))
    const status=await evaluate(`document.querySelector('#status[data-error=true]')?.textContent`)
    if(status)throw Error(status)
    if(await evaluate(expression))return
    await wait(150)
  }
  throw Error('Timed out: '+expression+' '+await evaluate(`JSON.stringify({body:document.body.innerText.slice(-300),canvas:document.querySelectorAll('#game-root canvas').length,glb:performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.glb')).length,draws:window.roomDraws,particles:window.particleDraws})`))
}
async function playRelay(){
  const data="document.getElementById('signal-run')?.dataset"
  const press=async(code,step,attempts)=>{
    const key=code==='Space'?' ':code.slice(-1).toLowerCase()
    await send('Input.dispatchKeyEvent',{type:'keyDown',code,key})
    await until(data+"?.held && "+data+".step=="+step+" && "+data+".attempts=="+attempts,20000)
    await send('Input.dispatchKeyEvent',{type:'keyUp',code,key})
    await until(data+".held===''",20000)
  }
  await until(data+"?.step==='0'")
  await press('KeyD',1,0)
  await press('KeyW',2,0)
  await press('Space',3,0)
  assert.equal(await evaluate(data+'.checkpoint'),'3')
  await press('KeyD',3,1)
  await press('KeyA',4,1)
  await press('KeyS',5,1)
  await press('Space',6,1)
  assert.match(await evaluate("document.getElementById('signal-run').textContent"),/Relay complete/)
  await press('Space',0,0)
  console.log('PASS Signal Run checkpoint, wrong input, recovery, completion and restart')
}
async function click(id){
  await evaluate(`(()=>{const element=document.getElementById(${JSON.stringify(id)});if(!element||element.disabled)throw Error('Unavailable '+${JSON.stringify(id)});element.click()})()`)
}
async function navigate(url){
  const loaded=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Failed to load '+url)),60000)
    const listener=event=>{
      if(JSON.parse(event.data).method!=='Page.loadEventFired')return
      socket.removeEventListener('message',listener);clearTimeout(timer);resolve()
    }
    socket.addEventListener('message',listener)
  })
  await send('Page.navigate',{url})
  await loaded
}
async function reviewFixtureRights(url){
  await navigate(url)
  await until("document.querySelector('#asset')?.options.length>0",15000)
  assert.match(await evaluate("document.querySelector('#issues summary')?.textContent"),/verified · src\/game\/relay\.mjs/)
  const keys=await evaluate("[...document.querySelector('#asset').options].map(o=>o.value).filter(k=>/^(model|portrait):/.test(k))")
  assert.deepEqual(keys.map(k=>k.split(':')[0]).sort(),['model','model','portrait'])
  const status="document.querySelector('#status').textContent"
  for(const key of keys){
    for(const operation of ['asset','approveAsset']){
      await evaluate(`document.querySelector('#asset').value=${JSON.stringify(key)}`)
      await click('inspect')
      await until("!document.querySelector('#license').hidden",10000)
      assert.ok((await evaluate("document.querySelector('#hash').textContent")).includes(key.split(':')[1]))
      if(operation==='asset'){
        await evaluate(`(()=>{
          const form=document.querySelector('#license')
          for(const field of form.querySelectorAll('textarea')){
            field.value='Synthetic test only - '+field.name
            field.dispatchEvent(new Event('input',{bubbles:true}))
          }
          form.requestSubmit()
        })()`)
      }else{
        await evaluate("window.prompt=()=> 'Synthetic test only';document.querySelector('#license button[type=button]').click()")
      }
      await until(status+".startsWith('Review "+operation+" ')",10000)
      await click('apply')
      await until(status+".startsWith('Recorded "+operation+" ')",10000)
    }
  }
  await navigate(url)
  await until("document.querySelector('#rights')?.textContent.includes('Synthetic test only')",10000)
  const records=await evaluate("JSON.parse(document.querySelector('#rights').textContent)")
  assert.deepEqual(records.map(r=>r.key).sort(),keys.sort())
  for(const record of records)assert.equal(record.approval.reason,'Synthetic test only')
  console.log('Reopened synthetic rights records for both models and the portrait map')
}
const origin=server=>'http://127.0.0.1:'+server.httpServer.address().port
try{
  dev=await openGame(root)
  browser=await browserSession(process.env.EDGE??editorBrowser)
  socket=browser.socket
  const {profile}=browser
  socket.onmessage=event=>{
    const message=JSON.parse(event.data)
    if(message.method==='Runtime.exceptionThrown'){
      const detail=message.params.exceptionDetails
      errors.push(detail.exception?.description??detail.text)
    }
    if(pending.has(message.id)){pending.get(message.id)(message);pending.delete(message.id)}
  }
  console.log((await send('Browser.getVersion')).product)
  await send('Page.enable');await send('Runtime.enable')
  await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:profile})
  await send('Emulation.setDeviceMetricsOverride',{width:1000,height:600,deviceScaleFactor:1,mobile:false})
  const url=origin(dev)+'/tools/editor/room-studio.html'
  await navigate(url)
  await until("document.querySelector('#status')?.textContent.includes('Starter room')")
  await evaluate("document.querySelector('#graphics').open=true")
  await until("document.querySelector('#report').textContent.includes('geometryBytes')")
  await click('compare')
  await until("document.querySelector('#backend-info').textContent.includes('draws')")
  await evaluate("const choice=document.querySelector('#backend');choice.value='webgl2';choice.dispatchEvent(new Event('change'))")
  await until("document.querySelector('#backend-info').textContent.includes('webgl2 → webgl2')")
  await click('recover')
  await until("document.querySelector('#backend-info').textContent.includes('draws')")
  await click('dismiss')
  const count="document.querySelectorAll('#tree button').length"
  await evaluate(`(()=>{
    const shading=[...document.querySelectorAll('#fields label')].find(l=>l.firstChild.textContent==='Shading').querySelector('select')
    shading.value='anime';shading.dispatchEvent(new Event('change'))
  })()`)
  await click('add-effect')
  await evaluate(`(()=>{const preset=document.querySelector('#fields [aria-label="Effect"]');preset.value='snow';preset.dispatchEvent(new Event('change'))})()`)
  assert.equal(await evaluate("document.querySelector('#fields [aria-label=Effect]').value"),'snow')
  const baseline=await evaluate(count)
  await click('box');assert.equal(await evaluate(count),baseline+1)
  await evaluate("[...document.querySelectorAll('#fields button')].find(b=>b.textContent==='Duplicate subtree').click()")
  assert.equal(await evaluate(count),baseline+2)
  await click('undo')
  assert.equal(await evaluate(count),baseline+1)
  await click('stairs')
  if(synthetic){
    await click('room-mark')
    await until("document.querySelector('#room-mark-status').textContent==='Captured tick 0'")
    await click('room-restore')
    await until("document.querySelector('#status').textContent==='Restored Room tick 0'")
    console.log('PASS painted Room checkpoint and restore')
  }
  await click('avoid')
  assert.equal(await evaluate("document.querySelector('#avoid').checked"),true)
  await click('avoid')
  assert.equal(await evaluate("Array.from(document.querySelectorAll('#terrain button')).filter(b=>b.textContent==='B').length"),1)
  await click('undo')
  await click('crossing')
  const stacked="[...document.querySelectorAll('#terrain button')].find(b=>b.title.startsWith('X 4, Z 3 '))"
  assert.equal(await evaluate("document.querySelector('#deck').value"),'2')
  assert.equal(await evaluate(stacked+'.textContent'),'4.5')
  await evaluate("document.querySelector('#routes').open=true")
  await wait(100)
  await evaluate(stacked+".click();document.querySelector('#deck').value='1';document.querySelector('#deck').onchange()")
  await evaluate(stacked+".click();document.querySelector('#link-kind').value='ladder';document.querySelector('#link-kind').onchange()")
  assert.match(await evaluate("document.querySelector('#route-result').textContent"),/uses link/)
  await click('link-busy')
  assert.equal(await evaluate("document.querySelector('#route-result').textContent"),'No available route')
  await evaluate("document.querySelector('#routes').open=false;document.querySelector('#deck').value='2';document.querySelector('#deck').onchange()")
  await wait(100)
  await evaluate("document.querySelector('#brush').value='Erase';"+stacked+".click()")
  assert.equal(await evaluate(stacked+'.textContent'),'○')
  assert.match(await evaluate(stacked+'.title'),/Deck 1 at 2\.1 m/)
  await click('undo')
  assert.equal(await evaluate(stacked+'.textContent'),'4.5')
  await click('undo')
  await click('undo');assert.equal(await evaluate(count),baseline)
  await click('redo');assert.equal(await evaluate(count),baseline+1)
  const {root:documentNode}=await send('DOM.getDocument')
  const {nodeId}=await send('DOM.querySelector',{nodeId:documentNode.nodeId,selector:'#files'})
  await send('DOM.setFileInputFiles',{nodeId,files:actors})
  await until(count+'==='+ (baseline+3)+" && !document.querySelector('#save').disabled")
  if(synthetic){
    await evaluate("[...document.querySelectorAll('#fields button')].find(b=>b.textContent==='Duplicate actor').click()")
    assert.equal(await evaluate(count),baseline+4)
    await click('prepare-frame')
    await until("document.querySelector('#status').textContent==='Prepared 3 actors from 2 models'")
    await click('undo')
    assert.equal(await evaluate(count),baseline+3)
  }
  const setup=await evaluate(`(()=>{
    const buttons=[...document.querySelectorAll('#tree button')].slice(-2)
    const choose=index=>[...document.querySelectorAll('#tree button')].slice(-2)[index].click()
    const control=()=>[...document.querySelectorAll('#fields label')].find(l=>l.firstChild.textContent==='Behavior').querySelector('select')
    choose(0)
    const first=control().value
    choose(1)
    const select=control()
    select.value='patrol';select.dispatchEvent(new Event('change'))
    return [first, control().value]
  })()`)
  assert.deepEqual(setup,['player','patrol'])
  if(staged){
    for(const [index,actor] of staged.actors.entries()){
      const bindings=relayMotion(actor)
      await evaluate(`(()=>{
        const choose=()=>[...document.querySelectorAll('#tree button')].slice(-2)[${index}].click()
        choose()
        for(const [role,name] of Object.entries(${JSON.stringify(bindings)})){
          const select=[...document.querySelectorAll('#fields label')].find(l=>l.firstChild.textContent===role).querySelector('select')
          if(select.value===name)continue
          select.value=name
          if(select.value!==name)throw Error('Missing declared movement clip '+name)
          select.dispatchEvent(new Event('change'))
        }
      })()`)
    }
  }
  if(synthetic){
    // Synthetic device pack exercises published selection and stable replacement.
    const {entries,pack}=devicePack(workspace,actors)
    const {nodeId:replace}=await send('DOM.querySelector',{nodeId:documentNode.nodeId,selector:'#replace-model'})
    await evaluate(`(()=>{
      for(const [id,value] of Object.entries({tier:'device','pack-project':'pilot','pack-revision':'r1','pack-member':'probe'}))
        document.getElementById(id).value=value
      window.originalConfirm=window.confirm
      window.confirm=()=>true
    })()`)
    const {nodeId:streamInput}=await send('DOM.querySelector',{nodeId:documentNode.nodeId,selector:'#stream-files'})
    await evaluate("document.getElementById('pack-device').value='fixture'")
    await send('DOM.setFileInputFiles',{nodeId:streamInput,files:[pack,...actors]})
    const streamReport="document.getElementById('stream-report').textContent"
    await until(streamReport+".includes('gameplay') && !document.querySelector('#save').disabled")
    for(const [metres,tier] of [[8,'crowd'],[1,'gameplay']]){
      await evaluate("(()=>{const d=document.getElementById('stream-distance');d.value="+metres+";d.dispatchEvent(new Event('change'))})()")
      await until(streamReport+".includes('"+tier+"') && !document.querySelector('#save').disabled")
    }
    await click('stream-stop')
    assert.equal(await evaluate(streamReport),'')
    assert.ok(!fs.existsSync(path.join(root,'public/room.json')))
    console.log('Live CharacterStream3D gameplay, crowd and return without saving passed')
    await evaluate("document.getElementById('pack-device').value=''")
    await send('DOM.setFileInputFiles',{nodeId:replace,files:[pack,...actors]})
    await until("document.querySelector('#pack-result').textContent.includes('crowd')&&!document.querySelector('#save').disabled")
    await evaluate("window.confirm=window.originalConfirm")
    await click('save')
    await until("document.getElementById('status').textContent.startsWith('Saved')")
    const changed=JSON.parse(fs.readFileSync(path.join(root,'public/room.json')))
    assert.deepEqual(changed.assets.map(a=>a.sha256).sort(),entries.map(e=>e.sha256).sort())
    assert.equal(changed.actors[1].asset,'glb-'+entries[0].sha256)
    assert.equal(changed.actors[1].control,'patrol')
    assert.ok(changed.actors[1].id.startsWith('amber-'))
    await click('undo')
    console.log('Device fallback, stable patrol replacement and undo passed')
    await evaluate("document.getElementById('interactions').open=true")
    for(const [time,shot] of [[0.5,'wide'],[1,'reverse'],[2,null],[0.5,'wide']]){
      await evaluate("document.getElementById('motion-time').value="+time)
      await click('inspect-motion')
      await until("!document.getElementById('inspect-motion').disabled")
      const text=await evaluate("document.getElementById('motion-report').textContent")
      if(!shot)assert.match(text,/exactly one shot/)
      else{
        const report=JSON.parse(text)
        assert.equal(report.shot,shot)
        assert.equal(report.contact.id,'door')
        assert.ok(report.constraint)
      }
    }
    await evaluate("document.getElementById('interactions').open=false")
    await evaluate("document.getElementById('scenery').open=true")
    await click('cell-open')
    const report="document.getElementById('cell-report').textContent"
    const stats=[]
    for(const mode of ['original','authored','worker','batch','original']){
      if(stats.length)await evaluate(`document.querySelector('[data-scenery="${mode}"]').click()`)
      await until(report+".split('geometryBytes').length>"+(stats.length+1)+"||"+report+".includes('Unavailable')",20000)
      const text=await evaluate(report)
      assert.doesNotMatch(text,/Unavailable/)
      const result=JSON.parse('['+text.trim().replaceAll('}\n{','},{')+']').at(-1)
      assert.equal(result.mode,mode)
      stats.push(result)
    }
    assert.equal(stats[3].eligibleInstances,4)
    assert.deepEqual(stats.map(s=>s.drawCalls),[4,4,4,1,4])
    assert.ok(stats[2].vertices<stats[0].vertices)
    assert.equal(stats[4].geometryBytes,stats[0].geometryBytes)
    await click('cell-close')
    await evaluate("document.getElementById('scenery').open=false")
    console.log('Scenery measurements',stats)
    await click('portrait-preview')
    const look="document.getElementById('portrait-json').value"
    assert.match(await evaluate(look),/tint/)
    await click('look-undo')
    assert.deepEqual(JSON.parse(await evaluate(look)),{})
    await click('look-redo')
    assert.match(await evaluate(look),/tint/)
    const {nodeId:mapInput}=await send('DOM.querySelector',{nodeId:documentNode.nodeId,selector:'#look-map'})
    await send('DOM.setFileInputFiles',{nodeId:mapInput,files:[path.join(root,'src/content/spritesheets/marker.png')]})
    await until("document.getElementById('portrait-note').textContent.startsWith('Bound mask')")
    assert.match(await evaluate(look),/mask/)
  }
  await click('save')
  await until("document.getElementById('status').textContent.startsWith('Saved')")
  if(synthetic)assert.match(fs.readFileSync(path.join(root,'tools/room-portraits.json'),'utf8'),/tint/)
  if(synthetic){
    await evaluate(`(()=>{
      document.querySelectorAll('#tree button')[document.querySelectorAll('#tree button').length-2].click()
      document.getElementById('pack-device').value='fixture'
      window.confirm=()=>true
    })()`)
    const {nodeId:picker}=await send('DOM.querySelector',{nodeId:documentNode.nodeId,selector:'#stream-files'})
    await send('DOM.setFileInputFiles',{nodeId:picker,files:[path.join(workspace,'manifest.json'),...actors]})
    await until("document.querySelector('#stream-report').textContent.includes('gameplay')&&!document.querySelector('#save').disabled")
    const bound="document.querySelector('#stream-bindings').textContent.includes('azure-')"
    await click('stream-bind')
    await until(bound+"&&!document.querySelector('#save').disabled")
    await click('stream-clear')
    await until("!"+bound+"&&!document.querySelector('#save').disabled")
    await click('stream-bind')
    await until(bound+"&&!document.querySelector('#save').disabled")
    await click('stream-stop')
    await evaluate("window.confirm=window.originalConfirm")
    console.log('PASS persisted, removed and rebound game stream')
  }
  const saved=fs.readFileSync(path.join(root,'public/room.json'))
  if(staged){
    const {actors}=JSON.parse(saved)
    for(const [i,entry] of staged.actors.entries()){
      assert.equal(actors[i].asset,'glb-'+entry.sha256)
      for(const [key,clip] of Object.entries(relayMotion(entry)))assert.equal(actors[i][key],clip)
    }
    recordRelayCast(root,staged)
  }
  await click('open')
  await until("document.getElementById('status').textContent==='Room reopened'")
  await navigate(url)
  await until("document.getElementById('status')?.textContent==='Room reopened'")
  if(synthetic)assert.match(await evaluate("document.getElementById('portrait-json').value"),/tint/)
  assert.equal(await evaluate(count),baseline+3)
  if(synthetic)await evaluate(`(()=>{
    document.querySelector('#tree button:last-child').click()
    document.getElementById('clearance-mesh').value='0'
    document.getElementById('clearance-floor').value='0.015'
  })()`)
  await click('inspect-frame')
  await until("document.querySelector('#frame-details').textContent.includes('overlaps')")
  if(synthetic){
    const sample=await evaluate("JSON.parse(document.querySelector('#frame-details').textContent).clearance")
    assert.equal(sample?.status,'measured',JSON.stringify(sample))
    assert.equal(sample.source,'room')
    assert.equal(sample.floor,0.015)
    assert.equal(sample.mm,(sample.minY-sample.floor)*1000)
  }
  const tick="Number(document.getElementById('metrics').textContent.split(' ')[1])"
  await evaluate("document.getElementById('breakpoint').value='3'")
  await click('play')
  await until("document.getElementById('status').textContent==='Paused at tick 3'")
  assert.equal(await evaluate(tick),3)
  await evaluate("document.getElementById('breakpoint').value=''")
  if(synthetic){
    await click('room-mark')
    await until("document.querySelector('#room-mark-status').textContent==='Captured tick 3'")
    await click('play')
    await send('Input.dispatchKeyEvent',{type:'keyDown',code:'KeyD',key:'d'})
    await until("document.querySelector('#signal-run').dataset.step==='1'")
    await send('Input.dispatchKeyEvent',{type:'keyUp',code:'KeyD',key:'d'})
    await click('play')
    assert.ok(await evaluate(tick)>3)
    await click('room-restore')
    await until("document.querySelector('#status').textContent==='Restored Room tick 3'")
    assert.equal(await evaluate(tick),3)
    assert.equal(await evaluate("document.querySelector('#signal-run').dataset.step"),'0')
    await click('prepare-frame')
    await until("document.querySelector('#status').textContent.startsWith('Prepared 2 actors')")
    assert.equal(await evaluate(tick),3)
    assert.equal(await evaluate("document.querySelector('#budget-panel').hidden"),false)
    console.log('PASS Room snapshot, restoration and character preparation at tick 3')
  }
  await click('stop')
  await click('step');assert.equal(await evaluate(tick),1)
  await click('play')
  await send('Input.dispatchKeyEvent',{type:'keyDown',code:'KeyD',key:'d'})
  await until(tick+'>5')
  await send('Input.dispatchKeyEvent',{type:'keyUp',code:'KeyD',key:'d'})
  await click('play')
  const paused=await evaluate(tick)
  await click('step');assert.equal(await evaluate(tick),paused+1)
  await click('stop');assert.equal(await evaluate(tick),0)
  if(pilot){
    await click('play')
    await playRelay()
    await click('stop')
  }
  console.log('Imported and reopened both actors, verified player and patrol, Play, pause, Step and Stop')
  await click('export')
  await until("document.getElementById('status').textContent.includes('Exported checked web ZIP')",180000)
  const zip=path.join(profile,'room.zip')
  for(let i=0;i<200&&!fs.existsSync(zip);i++)await wait(100)
  const archive=fs.readFileSync(zip)
  assert.equal(archive.readUInt32LE(0),0x04034b50)
  const exported=fs.readFileSync(path.join(root,'dist/room.json'))
  assert.deepEqual(JSON.parse(exported),JSON.parse(saved))
  assert.ok(!fs.existsSync(path.join(root,'dist/tools/editor')))
  const room=JSON.parse(exported)
  assert.deepEqual(room.actors.map(a=>a.control),['player','patrol'])
  assert.equal(room.assets.length,2)
  assert.equal(room.shading.look,'anime')
  assert.equal(room.particles[0].preset,'snow')
  for(const asset of room.assets)assert.ok(archive.includes(Buffer.from('models/'+asset.sha256+'.glb')))
  if(staged){
    assert.deepEqual(room.actors.map(actor=>actor.asset),staged.actors.map(entry=>'glb-'+entry.sha256))
    for(const entry of staged.actors){
      const model='models/'+entry.sha256+'.glb'
      assert.deepEqual(fs.readFileSync(path.join(root,'dist',model)),fs.readFileSync(path.join(path.dirname(manifest),entry.file)))
    }
    console.log('Verified player and patrol model bytes against the supplied cast. Rights require owner review.')
  }
  if(manifest&&(!staged||staged.crowd)){
    await evaluate("document.body.insertAdjacentHTML('beforeend','<input type=file multiple hidden id=variants>')")
    const {root:doc}=await send('DOM.getDocument')
    const {nodeId}=await send('DOM.querySelector',{nodeId:doc.nodeId,selector:'#variants'})
    const variants=staged?[path.join(path.dirname(manifest),staged.crowd.file)]:files('crowd')
    await send('DOM.setFileInputFiles',{nodeId,files:[manifest,...variants]})
  }
  const probe=path.join(root,'room-take.mjs')
  fs.copyFileSync(new URL('./room-take.mjs',import.meta.url),probe,fs.constants.COPYFILE_EXCL)
  try{
    const {precision,...take}=await evaluate("import('/room-take.mjs').then(m=>m.verifyTake("+JSON.stringify(room)+","+pilot+"))")
    if(pilot){
      assert.ok(['float32Blend','fallback'].includes(precision))
      console.log('PASS six zero-draw pose comparisons, visible seek and camera precision:',precision)
    }
    assert.deepEqual(take,{events:1,restores:2,accepted:[107,108,109],complete:true})
    console.log('Two-actor dialogue, camera cut, seek, skip, 1080p resume and 4K readback passed')
    // Leave the editor before removing its dynamically imported verification module.
    if(synthetic)await reviewFixtureRights(new URL('creation.html',url).href)
    if(staged){
      await navigate(new URL('creation.html',url).href)
      await until("document.querySelector('#pending-rights')?.textContent.includes('Awaiting owner approval')")
      const pending=await evaluate("document.querySelector('#pending-rights').textContent")
      const records=await evaluate("JSON.parse(document.querySelector('#rights').textContent)")
      assert.equal(records.length,2)
      for(const entry of staged.actors){
        assert.ok(pending.includes('model:'+entry.sha256))
        const record=records.find(a=>a.sha256===entry.sha256)
        assert.equal(record.contentRevision,staged.revision)
        assert.equal(record.approval,undefined)
        assert.equal(record.actor,'agent')
      }
      assert.ok(!archive.includes(Buffer.from('CAST-REVIEW.json')))
      console.log('PASS reopened movement bindings and two unapproved cast records')
    }
    await navigate('about:blank')
  }finally{fs.unlinkSync(probe)}
  if(pilot){
    const response=await fetch(origin(dev)+'/room.json')
    assert.match(response.headers.get('content-type')??'',/application\/json/)
    assert.deepEqual(await response.json(),room)
    await send('Page.addScriptToEvaluateOnNewDocument',{source:`
      const logError=console.error
      console.error=(...args)=>{
        if(args[0]==='Room loading')window.roomError=String(args[1]?.reason?.stack??args[1]?.reason??args[1])
        logError(...args)
      }`})
    await navigate(origin(dev)+'/')
    await until("window.roomError || !document.querySelector('[data-maverick-loading]') && document.querySelector('#game-root canvas') && document.querySelector('#room-backend')?.textContent && performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.glb')).length>=2",180000)
    assert.equal(await evaluate("window.roomError??'ready'"),'ready')
    console.log('PASS live first-save Room JSON and development preview')
    await navigate('about:blank')
  }
  await dev.close()
  dev=undefined
  built=await preview({...config,preview:address})
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`
    window.roomDraws=0
    const gl=WebGL2RenderingContext.prototype
    window.particleDraws=0
    for(const name of ['drawElements','drawArrays','drawElementsInstanced']){
      const original=gl[name]
      gl[name]=function(...args){
        window.roomDraws++
        if(name==='drawElementsInstanced'&&args[4]===720)window.particleDraws++
        return original.apply(this,args)
      }
    }
  `})
  await navigate(origin(built)+'/')
  await until("document.querySelectorAll('#game-root canvas').length===1 && performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.glb')).length>=2 && window.roomDraws>0 && window.particleDraws>0",180000)
  assert.equal(await evaluate("document.querySelectorAll('[data-maverick-shell] [data-options]').length"),1)
  if(synthetic){
    assert.equal(await evaluate('globalThis.qaRendererVersion'),'1.3.1')
    console.log('PASS live production renderer 1.3.1 and managed XR source')
    await until("document.getElementById('room-backend')?.dataset.streamTier==='crowd'",30000)
    console.log('PASS standalone performance profile selected crowd tier')
  }
  if(pilot)await playRelay()
  if(pilot)await verifyRoomVR({send,evaluate,until,navigate,click,url:origin(built)+'/'})
  const before=await evaluate('window.roomDraws')
  await until('window.roomDraws>'+before)
  assert.equal(await evaluate("document.querySelector('#game-root canvas').getContext('webgl2').getError()"),0)
  assert.deepEqual(errors,[])
  console.log('Checked web ZIP and preview rendered both imported models',archive.length,'bytes')
}finally{
  await closeResources(browser,built,dev)
}
})
