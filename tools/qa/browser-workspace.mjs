import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {openHub} from '../../server.mjs'
import {browserSession} from './browser-session.mjs'
import {editorBrowser} from './editor-browser.mjs'
import {navigate} from './serve-ide-smoke.mjs'
import {installRuntime,npm} from './journey-runtime.mjs'

fs.mkdirSync('.artifacts',{recursive:true})
const base=fs.mkdtempSync(path.resolve('.artifacts/hub-'))
const outside=fs.mkdtempSync(path.join(os.tmpdir(),'maverick-ide-hub-'))
const root=path.join(outside,'L’île test'),copy=path.join(base,'Independent fork')
console.log('Disposable workspace',root,'copy',copy)
for(const dir of [root,copy])fs.mkdirSync(dir)
const hub=await openHub({settings:path.join(base,'recent.json')})
const origin='http://127.0.0.1:'+hub.httpServer.address().port
let browser
try{
  browser=await browserSession(editorBrowser)
  const {socket}=browser,events=new Map(),errors=[]
  let id=0
  socket.onmessage=e=>{
    const message=JSON.parse(e.data)
    if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.exception?.description)
    events.get(message.id)?.(message)
  }
  function send(method,params={}){
    return new Promise((resolve,reject)=>{
      const key=++id
      const timer=setTimeout(()=>reject(Error('Timeout '+method)),30000)
      events.set(key,message=>{
        clearTimeout(timer)
        events.delete(key)
        if(message.error)reject(Error(message.error.message))
        else resolve(message)
      })
      socket.send(JSON.stringify({id:key,method,params}))
    })
  }
  async function js(expression){
    const {result}=await send('Runtime.evaluate',{expression:'(()=>{const el=id=>document.getElementById(id);return ('+expression+')})()',returnByValue:true})
    if(result.exceptionDetails)throw Error(result.exceptionDetails.exception.description)
    return result.result.value
  }
  async function until(expression){
    for(let i=0;i<200;i++){
      if(await js(expression))return
      await wait(100)
    }
    throw Error(expression+' '+await js('document.body.innerText')+' '+errors.join())
  }
  await send('Runtime.enable')
  await send('Page.enable')
  await navigate(send,origin+'/new-project.html')
  await js('el("destination").value='+JSON.stringify(root)+',el("template").value="visual-game",el("create").click()')
  await until('!el("next").hidden')
  const playtest=path.join(root,'tools/playtest.mjs')
  const fixture=fs.readFileSync('tools/qa/scenario-fixture.mjs','utf8')
  fs.writeFileSync(playtest,fixture.replace('state.coins+=2','state.coins+=1'),{flag:'wx'})
  const deps=JSON.parse(fs.readFileSync(path.join(root,'package.json'))).devDependencies
  assert.equal(deps['@morvillestudios/maverick'],'1.1.0')
  assert.ok(!JSON.stringify(deps).includes('@modelcontextprotocol'))
  installRuntime(root)
  await navigate(send,origin+'/projects.html')
  await until('el("items").querySelector("button")!==null')
  await js('el("items").querySelector("button").click()')
  await until('!el("actions").hidden&&!el("open").disabled')
  await js('el("open").click()')
  await until('!el("current").hidden')
  const url=await js('el("editor").href')
  assert.equal((await fetch(url)).status,200)
  const api=new URL('engine-api.json',url)
  assert.equal((await (await fetch(api)).json()).version,'1.1.0')
  await navigate(send,new URL('scenario.html',url).href)
  await js('el("load").click()')
  await until('!el("panels").hidden')
  async function snapshot(name){
    const {result}=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true})
    const image=Buffer.from(result.data,'base64')
    assert.equal(image.readUInt32BE(0),0x89504e47)
    fs.writeFileSync(path.join(base,name+'.png'),image,{flag:'wx'})
    fs.writeFileSync(path.join(base,name+'.json'),await js('el("log").textContent'),{flag:'wx'})
  }
  await js('el("entry").value="stage-98",el("field-level").value="8",el("field-quest").value="true",el("field-item").value="key",el("field-coins").value="12"')
  await js('el("sequence").value='+JSON.stringify('spawn\nbattle\nopen-gate\ndespawn')+',el("expected").value=JSON.stringify({coins:14,gate:true,target:false}),el("run").click()')
  await until('el("status").textContent==="Assertion failed"')
  assert.equal(await js('JSON.parse(el("state").textContent).coins'),13)
  await snapshot('reward-failed')
  fs.writeFileSync(playtest,fixture)
  await js('el("run").click()')
  await until('el("status").textContent.includes("Stale scenario")')
  await js('el("load").click()')
  await until('!el("state").textContent')
  await js('el("entry").value="stage-98",el("field-level").value="8",el("field-quest").value="true",el("field-item").value="key",el("field-coins").value="12"')
  await js('el("sequence").value='+JSON.stringify('spawn\nbattle\nopen-gate\ndespawn')+',el("step").click()')
  await until('el("state").textContent.includes("stage-98")')
  assert.equal(await js('JSON.parse(el("state").textContent).target'),true)
  await js('el("pause").click(),el("name").value="gate",el("expected").value=JSON.stringify({coins:14,gate:true,target:false}),el("save").click()')
  await until('el("saved").value==="gate"')
  await js('el("reset").click()')
  await until('JSON.parse(el("state").textContent).coins===12')
  await js('el("run").click()')
  await until('el("status").textContent==="Matched · tick 4"')
  assert.equal(await js('el("download").disabled'),false)
  await snapshot('reward-fixed')
  await js('el("replay").click()')
  await until('el("log").textContent.includes("recorded checkpoints")&&JSON.parse(el("state").textContent).gate===true')
  assert.equal(await js('JSON.parse(el("state").textContent).target'),false)
  const recordFile=path.join(root,'.maverick-ide/scenarios/gate.json')
  const old=fs.readFileSync(recordFile)
  const record=JSON.parse(old)
  record.result.checkpoints[2].hash='0'.repeat(64)
  fs.writeFileSync(recordFile,JSON.stringify(record))
  await js('el("replay").click()')
  await until('el("status").textContent==="First divergence at tick 2"')
  fs.writeFileSync(recordFile,old)
  await navigate(send,new URL('creation.html',url).href)
  await until('el("identity").textContent.includes("1.1.0")')
  await js('el("feedback-play").closest("details").open=true,el("feedback-play").click()')
  await until('!!el("feedback-game").contentDocument?.querySelector("canvas")&&el("feedback-timing").textContent.includes("ms")')
  await js('el("feedback-still").click(),el("feedback-mark").click()')
  await until('el("feedback-image").naturalWidth>0')
  assert.match(await js('el("issue").elements.steps.value'),/^At /)
  await js('window.confirm=()=>false,el("feedback-record").click()')
  assert.ok(await js('el("feedback-stop").disabled'))
  await js('window.confirm=()=>true,el("feedback-record").click()')
  await until('!el("feedback-stop").disabled')
  await until('el("feedback-note").textContent.includes("segments")')
  await js('el("feedback-stop").click()')
  await until('!el("feedback-video").hidden')
  // Override only in this disposable tab. No OS audio device is accessed.
  await js(`Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,
    value:async()=>{throw Error('Fixture denied audio')}}),el("feedback-voice").checked=true,el("feedback-record").click()`)
  await until('el("feedback-note").textContent==="Fixture denied audio"')
  assert.ok(await js('el("feedback-stop").disabled&&!el("feedback-voice").checked'))
  await send('Runtime.evaluate',{userGesture:true,awaitPromise:true,expression:`(async()=>{
    window.silentContext=new AudioContext()
    await window.silentContext.resume()
    const output=window.silentContext.createMediaStreamDestination()
    const silence=window.silentContext.createConstantSource()
    silence.offset.value=0
    silence.connect(output)
    silence.start()
    window.micTrack=output.stream.getAudioTracks()[0]
  })()`})
  await js(`void 0,
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,
      value:async()=>new MediaStream([window.micTrack])}),el("feedback-voice").checked=true,el("feedback-record").click()`)
  await until('el("feedback-note").textContent.includes("with microphone ·")')
  await js('el("feedback-close").click()')
  await until('window.micTrack.readyState==="ended"&&!el("feedback-voice").checked')
  await send('Runtime.evaluate',{expression:'window.silentContext.close()',awaitPromise:true})
  await js('el("issue").elements.contentRevision.value="draft",el("issue").elements.contentRevision.dispatchEvent(new Event("input",{bubbles:true}))')
  await js('Array.from(el("brief-form").querySelectorAll("textarea")).forEach(input=>input.value="Playable "+input.name),el("brief-form").requestSubmit()')
  await until('!el("apply").hidden')
  assert.deepEqual(fs.readdirSync(path.join(root,'.maverick-ide')),['scenarios'])
  await js('el("apply").click()')
  await until('el("identity").textContent.includes("record 1")')
  assert.match(await js('el("measurements").textContent'),/unmeasured/)
  await js('Array.from(el("measurement").querySelectorAll("input:not([type=checkbox]),textarea")).forEach(field=>field.value="fixture only"),el("measurement").requestSubmit()')
  await until('!el("apply").hidden')
  await js('el("apply").click()')
  await until('el("measurements").textContent.includes("fixture only on fixture only")')
  const scene=path.join(root,'src/content/scenes/starter.scene.json')
  const original=fs.readFileSync(scene)
  await js('el("proposal").elements.scene.value="starter",el("proposal").elements.names.value="hero",el("proposal").elements.dx.value="3",el("proposal").requestSubmit()')
  await until('!el("commit-change").hidden')
  await js('window.confirm=()=>true,el("commit-change").click()')
  await until('el("commit-change").textContent.includes("inverse")')
  const moved=fs.readFileSync(scene)
  assert.notDeepEqual(moved,original)
  await js('el("commit-change").click()')
  await until('!el("commit-change").hidden')
  assert.deepEqual(fs.readFileSync(scene),original)
  await js('el("commit-change").click()')
  await until('!el("commit-change").hidden')
  assert.deepEqual(fs.readFileSync(scene),moved)
  assert.equal(await js('el("issue").elements.contentRevision.value'),'draft')
  await js('el("ask").click()')
  await until('!el("issue").elements.contentRevision.value')
  const openTabs=await fetch(origin+'/__workspace',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Maverick-Hub':'1'},body:JSON.stringify({action:'list'})})
  assert.ok((await openTabs.json()).active.tabs.includes('creation.html'))
  const getHero=dir=>JSON.parse(fs.readFileSync(path.join(dir,'src/content/scenes/starter.scene.json'))).elements.find(e=>e.name==='hero')
  assert.equal(getHero(root).pos.x,27)
  await navigate(send,origin+'/projects.html')
  await until('!el("current").hidden')
  await js('window.confirm=message=>{window.closedMessage=message;return false},el("close").click()')
  await until('!!window.closedMessage')
  assert.equal(await js('el("current").hidden'),false)
  await js('window.confirm=()=>true,el("close").click()')
  await until('el("current").hidden')
  await assert.rejects(fetch(url))
  await js('el("items").querySelector("button").click()')
  await until('!el("actions").hidden')
  await js('el("manage").click()')
  await until('!el("files").hidden')
  await js('el("destination").value='+JSON.stringify(copy)+',el("name").value="new-copy",el("apply").click()')
  await until('el("items").textContent.includes("new-copy")')
  assert.equal(JSON.parse(fs.readFileSync(path.join(copy,'maverick.project.json'))).projectId,'new-copy')
  assert.equal(getHero(copy).pos.x,27)
  installRuntime(copy)
  npm(['run','build'],copy)
  assert.ok(!fs.existsSync(path.join(copy,'dist','.maverick-ide')))
  const {preview}=await import('vite')
  const standalone=await preview({root:copy,configFile:false,preview:{port:0,host:'127.0.0.1'}})
  try{
    const baseUrl='http://127.0.0.1:'+standalone.httpServer.address().port
    const denied=await fetch(baseUrl+'/__maverick/ide/scenario',{method:'POST',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'run',scenario:{entry:'stage-98',values:{coins:500}}})})
    assert.ok([404,405].includes(denied.status))
    const handler=await fetch(baseUrl+'/tools/playtest.mjs')
    assert.ok(handler.status===404||!((await handler.text()).includes('stage-')))
    await navigate(send,baseUrl+'/index.html')
    await until('!!document.querySelector("#game-root canvas")&&!document.querySelector("[data-maverick-loading]")')
  }finally{await standalone.close()}
  assert.deepEqual(errors,[])
  console.log('PASS project hub wizard, Unicode path, project selection, engine inventory, cancel, detach and independent Save As build')
}finally{
  browser?.close()
  await hub.close()
}
