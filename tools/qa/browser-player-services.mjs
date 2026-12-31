import {installedFixture} from './temporary.mjs'
import {playerSession} from './player-session.mjs'
// Run with npm run verify:player. Only create and operate on disposable games.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import {browserSession,closeResources} from './browser-session.mjs'
import {editorBrowser} from './editor-browser.mjs'
import {installRuntime,npm} from './journey-runtime.mjs'
import {examples} from '../editor/engine-examples.mjs'

const portable=process.env.MAVERICK_QA_PORTABLE==='1'

// The archived 1.1.0 engines wrote these records using the progress captured
// by each release's generated game. Test the current menu on the same origin.
async function checkSaveReleases(evaluate){
  const first=await evaluate("localStorage.getItem('game:save:1')")
  assert.ok(first)
  const action=(slot,label)=>evaluate(`(()=>{
    const dialog=document.querySelector('dialog')
    const select=dialog.querySelector('[aria-label="Save slot"]')
    select.selectedIndex=${slot-1}
    select.dispatchEvent(new Event('change'))
    const button=[...dialog.querySelectorAll('button')].find(b=>b.textContent==='${label}')
    if(button.disabled)return false
    button.click()
    return dialog.textContent.includes('Game ${label==='Load'?'loaded':'saved'}.')
  })()`)
  // Load the populated record first so an ignored scene-only restore fails.
  for(const [record,expected] of [
    ['{"version":3,"savedAt":"2026-12-29T12:16:35.391Z","data":{"scene":"starter","score":37,"items":["old-key","lantern"]}}',
      {scene:'starter',score:37,items:['old-key','lantern']}],
    ['{"version":1,"savedAt":"2026-12-29T12:16:34.421Z","data":{"scene":"starter"}}',
      {scene:'starter',score:0,items:[]}]
  ]){
    await evaluate(`localStorage.setItem('game:save:2',${JSON.stringify(record)})`)
    assert.equal(await action(2,'Load'),true)
    await wait(500)
    assert.equal(await action(3,'Save'),true)
    const current=JSON.parse(await evaluate("localStorage.getItem('game:save:3')"))
    assert.equal(current.version,3)
    assert.deepEqual(current.data,expected)
    assert.equal(await evaluate("localStorage.getItem('game:save:2')"),record)
    assert.equal(await evaluate("localStorage.getItem('game:save:1')"),first)
    await evaluate("localStorage.removeItem('game:save:3')")
  }
  console.log('PASS 0.16.0 and 0.17.0 player records restored and saved separately on 0.19.0')
}

async function checkRevisions(evaluate,dist,metadata){
  const manifest=path.join(dist,'version.json')
  const original=fs.readFileSync(manifest)
  const update={...metadata,version:'candidate'}
  try{
    const first=await evaluate(`(async()=>{
      const {startup}=await import('/startup.js')
      window.launcher=startup('./version.json',()=>window.safe===true)
      window.safe=true
      const installed=await launcher.open()
      return [installed.version,installed.files.size,installed.files.has('index.html')]
    })()`)
    assert.deepEqual(first,[metadata.version,metadata.startup.length,true])
    const corrupt=structuredClone(update)
    corrupt.startup[0].sha256='0'.repeat(64)
    fs.writeFileSync(manifest,JSON.stringify(corrupt))
    assert.equal(await evaluate("launcher.install().then(()=>false,()=>true)"),true)
    assert.equal(await evaluate("launcher.current().then(r=>r.version)"),metadata.version)
    fs.writeFileSync(manifest,JSON.stringify(update))
    assert.equal(await evaluate("window.safe=false;launcher.install().then(r=>r===undefined)"),true)
    assert.equal(await evaluate("launcher.current().then(r=>r.version)"),metadata.version)
    assert.equal(await evaluate("window.safe=true;launcher.install().then(r=>r.version)"),'candidate')
    fs.writeFileSync(manifest,'invalid offline manifest')
    assert.equal(await evaluate("launcher.rollback().then(r=>r.version)"),metadata.version)
    assert.equal(await evaluate("launcher.open().then(r=>r.version)"),metadata.version)
    await evaluate('launcher.dispose()')
    console.log('PASS corrupt startup, declined update, activation, offline rollback and reopen')
  }finally{fs.writeFileSync(manifest,original)}
}

async function checkSessions(evaluate){
  const results=await evaluate(`(async()=>{
    const {campaign}=await import('/src/game/ConcurrentExample.ts')
    const a=await campaign('concurrent'),b=await campaign('concurrent')
    try{
      const first=await a.load('campaign'),second=await b.load('campaign')
      const write=await a.save('campaign',first.value.revision,{stage:98})
      const stale=await b.save('campaign',second.value.revision,{stage:1})
      const remove=await b.delete('campaign',second.value.revision)
      const saved=await b.load('campaign')
      return [write.ok,stale.reason,remove.reason,saved.value.envelope.data.stage]
    }finally{a.close();b.close()}
  })()`)
  assert.deepEqual(results,[true,'changed','changed',98])
  console.log('PASS concurrent sessions rejected stale write and delete')
}

// A dev-only page uses the exact guide example. Leave the generated game's
// synchronous menu, localStorage records and production build untouched.
const sharedPage=`<!doctype html><main style="width:640px;height:360px"></main>
<script type="module">
import {mountGameShell} from '@morvillestudios/maverick'
import {sharedCampaign} from '/src/game/SharedCampaign.ts'
const state={stage:location.search==='?a'?98:1}
window.confirm=()=>true
const {session,saves}=await sharedCampaign('menu-test',()=>state.stage,stage=>{state.stage=stage})
let shell
window.addEventListener('pagehide',()=>{shell?.dispose();session.close()},{once:true})
shell=mountGameShell(document.querySelector('main'),{saves,controls:{display:false,graphics:false,audio:false}})
document.querySelector('[data-options]').click()
const panel=document.querySelector('[aria-label="Save slot"]').closest('fieldset')
window.qa={
  state,panel,
  press(label){
    const button=[...panel.querySelectorAll('button')].find(b=>b.textContent===label)
    if(!button||button.disabled||panel.disabled)throw Error('Cannot press '+label)
    button.click()
  },
  async read(){
    const result=await session.load('campaign')
    if(!result.ok)throw Error(result.reason)
    return result.value
  }
}
</script>`

async function checkSessionMenu(send,evaluate){
  const url=await evaluate("new URL('/shared-menu.html?a',location.href).href")
  await send('Page.navigate',{url})
  async function ready(tab){
    for(let i=0;i<150;i++){
      if(await evaluate(tab+'.qa?.panel.disabled===false'))return
      await wait(100)
    }
    throw Error('Shared save menu did not become ready in '+tab)
  }
  async function press(tab,label,expected){
    await evaluate(tab+'.qa.press('+JSON.stringify(label)+')')
    await ready(tab)
    assert.match(await evaluate(tab+`.qa.panel.querySelector('[role="status"]').textContent`),expected)
  }
  await ready('window')
  try{
    const opened=await send('Runtime.evaluate',{userGesture:true,
      expression:"!!(window.other=window.open('/shared-menu.html?b','_blank'))"})
    assert.equal(opened.result.value,true)
    await ready('other')
    await press('window','Save',/Game saved/)
    const first=await evaluate('qa.read()')
    assert.deepEqual([first.revision,first.envelope.data.stage],[1,98])
    await press('other','Save',/changed elsewhere/)
    assert.equal(await evaluate('other.qa.state.stage'),1)
    assert.deepEqual(await evaluate('other.qa.read()'),first)
    // Reconcile before another write. A conflict disables replacement.
    await press('other','Load',/Game loaded/)
    assert.equal(await evaluate('other.qa.state.stage'),98)
    await evaluate('qa.state.stage=99')
    await press('window','Save',/Game saved/)
    const latest=await evaluate('qa.read()')
    assert.deepEqual([latest.revision,latest.envelope.data.stage],[2,99])
    await press('other','Delete',/changed elsewhere/)
    assert.deepEqual(await evaluate('qa.read()'),latest)
    assert.equal(await evaluate('other.qa.state.stage'),98)
    await evaluate('other.qa=undefined;other.location.reload()')
    await ready('other')
    await press('other','Load',/Game loaded/)
    assert.equal(await evaluate('other.qa.state.stage'),99)
    assert.deepEqual(await evaluate('other.qa.read()'),latest)
    console.log('PASS two-tab session menu rejected stale save and delete, restored committed progress after reload')
  }finally{
    await evaluate('window.other?.close()')
  }
}

fs.mkdirSync('.artifacts',{recursive:true})
await installedFixture(path.resolve('.artifacts/player-services-'),async fixtures=>{
for(const policy of ['manual','checkpoint','hardcore']){
  const root=path.join(fixtures,policy,'game')
  console.log('Player fixture',root)
  execFileSync(process.execPath,['tools/qa/scaffold.mjs',root,'--static-detail','true','--save-policy',policy,'--resolution','medium','--device-score','true','--delivery','true'])
  installRuntime(root)
  if(policy==='manual')fs.writeFileSync(path.join(root,'src/game/ConcurrentExample.ts'),
    examples.find(e=>e.code.includes('function campaign(')).code)
  if(policy==='manual')fs.writeFileSync(path.join(root,'src/game/SharedCampaign.ts'),
    examples.find(e=>e.code.includes('createSessionSaveMenu')).code)
  npm(['test'],root)
  npm(['run','build'],root)
  const dist=path.join(root,'dist')
  const metadata=JSON.parse(fs.readFileSync(path.join(dist,'version.json'),'utf8'))
  assert.equal(metadata.gameId,'game')
  assert.ok(metadata.startup.some(f=>f.url==='index.html'))
  assert.ok(metadata.startup.some(f=>f.url.endsWith('.js')))
  for(const {url,sha256} of metadata.startup){
    assert.doesNotMatch(url,/gpu-backend-|three-gpu-|actors-/)
    assert.equal(createHash('sha256').update(fs.readFileSync(path.join(dist,url))).digest('hex'),sha256,url)
  }
  if(portable){
    console.log('PASS',policy,'game build and startup integrity')
    continue
  }
  if(policy==='manual')fs.writeFileSync(path.join(root,'shared-menu.html'),sharedPage,{flag:'wx'})
  const {createServer,preview}=await import(pathToFileURL(path.join(root,'node_modules/vite/dist/node/index.js')))
  for(const production of [false,true]){
    const server=production ? await preview({root,configFile:false,preview:{host:'127.0.0.1',port:0}})
      : await createServer({root,server:{host:'127.0.0.1',port:0}})
    let browser
    try {
      if(!production)await server.listen()
      browser=await browserSession(editorBrowser)
      const {send,evaluate,ready,errors}=playerSession(browser)
      await send('Page.enable')
      await send('Runtime.enable')
      if(production)await send('Page.addScriptToEvaluateOnNewDocument',{source:`
        const networkFetch=window.fetch.bind(window)
        window.fetch=(url,...rest)=>{
          if(window.interrupt && String(url?.url??url).includes('version.json')){
            window.interrupt=false
            window.interrupted=true
            return Promise.reject(new TypeError('Fixture connection interrupted'))
          }
          return networkFetch(url,...rest)
        }
      `})
      await send('Page.navigate',{url:'http://127.0.0.1:'+server.httpServer.address().port+'/'})
      await ready()
      if(policy==='manual'){
        if(production)await checkRevisions(evaluate,dist,metadata)
        else await checkSessions(evaluate)
      }
      const state=await evaluate(`(()=>{
        const el=document.querySelector('dialog')
        const button=label=>[...el.querySelectorAll('button')].find(b=>b.textContent===label||b.getAttribute('aria-label')===label)
        if('${policy}'==='manual')button('Save')?.click()
        return {scale:el.querySelector('[aria-label="Render scale"]')?.value,
          write:!!button('Save'),load:!!button('Load'),score:!!button('Test device'),save:el.textContent.includes('Game saved.'),
          repair:!!button('Repair game files'),text:el.textContent.slice(0,400)}
      })()`)
      console.log(production?'Production':'Dev',state)
      assert.equal(state.scale,'0.8')
      assert.equal(state.score,true)
      assert.equal(state.write,policy==='manual')
      assert.equal(state.load,policy!=='hardcore')
      assert.equal(state.save,policy==='manual')
      const progress=await evaluate("Object.values(localStorage).find(value=>value.includes('starter'))")
      if(policy==='checkpoint')assert.ok(progress)
      assert.equal(state.repair,production)
      if(production){
        await evaluate(`(async()=>{
          const neighbor=await caches.open('neighbor-game')
          await neighbor.put('/neighbor',new Response('still here'))
          localStorage.setItem('neighbor-progress','42')
          window.confirm=()=>{window.declined=true;return false}
          document.querySelector('button[aria-label="Repair game files"]').click()
        })()`)
        for(let i=0;i<100&&!await evaluate('window.declined');i++)await wait(100)
        assert.equal(await evaluate('window.declined'),true)
        assert.equal(await evaluate("Object.values(localStorage).find(value=>value.includes('starter'))"),progress)
        assert.equal(await evaluate("performance.getEntriesByType('navigation')[0]?.type"),'navigate')
        await evaluate(`window.interrupt=true
          document.querySelector('button[aria-label="Repair game files"]').click()`)
        for(let i=0;i<100;i++){
          if(await evaluate(`window.interrupted && !document.querySelector('button[aria-label="Repair game files"]')?.disabled`))break
          await wait(100)
        }
        assert.equal(await evaluate('window.interrupted'),true)
        assert.equal(await evaluate("performance.getEntriesByType('navigation')[0]?.type"),'navigate')
        assert.equal(await evaluate("Object.values(localStorage).find(value=>value.includes('starter'))"),progress)
        assert.equal(await evaluate("caches.open('neighbor-game').then(c=>c.match('/neighbor')).then(r=>r.text())"),'still here')
        await evaluate(`window.confirm=()=>true; document.querySelector('button[aria-label="Repair game files"]').click()`)
        for(let i=0;i<150;i++){
          await wait(100)
          if(await evaluate("performance.getEntriesByType('navigation')[0]?.type==='reload'"))break
        }
        assert.equal(await evaluate("performance.getEntriesByType('navigation')[0]?.type"),'reload')
      }else await send('Page.reload',{ignoreCache:true})
      await ready()
      if(production){
        assert.equal(await evaluate("localStorage.getItem('neighbor-progress')"),'42')
        assert.equal(await evaluate("caches.open('neighbor-game').then(c=>c.match('/neighbor')).then(r=>r.text())"),'still here')
      }
      if(policy==='checkpoint'&&!production){
        assert.equal(await evaluate("Object.values(localStorage).find(value=>value.includes('starter'))"),progress)
      }
      if(policy!=='hardcore')assert.equal(await evaluate(`(()=>{
        const dialog=document.querySelector('dialog')
        const load=[...dialog.querySelectorAll('button')].find(b=>b.textContent==='Load')
        load.click()
        return dialog.textContent.includes('Game loaded.')
      })()`),true)
      await wait(500)
      if(policy==='manual')await checkSaveReleases(evaluate)
      if(policy==='manual'&&!production)await checkSessionMenu(send,evaluate)
      assert.deepEqual(errors,[])
    } finally {
      await closeResources(browser,server)
    }
  }
}
if(!portable)console.log('PASS: manual, checkpoint and hardcore, preview and production menus, save, reload, restore and verified production repair')
})
