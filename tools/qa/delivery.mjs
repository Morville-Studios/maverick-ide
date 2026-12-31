import {stopChild} from '../browser-session.mjs'
import {temporaryScope} from './temporary.mjs'
import {browserSession} from './browser-session.mjs'
import {editorBrowser} from './editor-browser.mjs'
import {playerSession} from './player-session.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {execFileSync,spawn} from 'node:child_process'
import {createRequire} from 'node:module'
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import {createInterface} from 'node:readline'
import assert from 'node:assert/strict'
import {installRuntime} from './journey-runtime.mjs'
import {deliver} from '../delivery.mjs'
fs.mkdirSync('.artifacts',{recursive:true})
const temporary=temporaryScope()
try {
const base=temporary.directory(path.resolve('.artifacts/delivery-'))
const root=path.join(base,'harbor')
const out=path.join(base,'deliveries')
fs.mkdirSync(out)
execFileSync(process.execPath,['tools/qa/scaffold.mjs',root,'--template','visual-game','--save-policy','manual'])
installRuntime(root)
const project=createRequire(import.meta.url)(path.join(root,'tools/project.cjs'))
const input={projectId:'harbor',revision:project.revision(root),approved:true}
assert.throws(()=>deliver(root,{...input,target:'macos'},out),/supported/)
assert.throws(()=>deliver(root,{...input,target:'windows',steam:{app:'0'}},out),/numeric/)
assert.throws(()=>deliver(root,{...input,target:'web'},root),/separate/)
// Model an external edit between ZIP validation and packaging.
const readDirectory=fs.readdirSync
let changed=false
try{
  fs.readdirSync=(dir,...args)=>{
    if(!changed&&dir===path.join(root,'dist')&&!args.length){
      fs.appendFileSync(path.join(dir,'index.html'),'<!-- concurrent update -->')
      changed=true
    }
    return readDirectory(dir,...args)
  }
  assert.throws(()=>deliver(root,{...input,target:'web'},out),/changed after archive/)
  assert.equal(changed,true)
  assert.deepEqual(fs.readdirSync(out),[])
}finally{fs.readdirSync=readDirectory}
fs.mkdirSync(path.join(root,'public'),{recursive:true})
fs.writeFileSync(path.join(root,'public/extra.glb'),'untracked QA file')
let webId
console.log('Local QA only',out)
const targets=process.env.MAVERICK_QA_PORTABLE==='1'?['web']:['web','windows','linux','mobile']
for(const target of targets){
  const steam=['windows','linux'].includes(target)?{app:'100000',depot:target==='windows'?'100001':'100002',branch:'fixture',packageId:'100003'}:null
  const result=deliver(root,{...input,target,steam},out)
  const folder=path.join(out,result.name)
  const data=JSON.parse(fs.readFileSync(path.join(folder,'delivery.json')))
  assert.match(data.webZipSha256,/^[a-f0-9]{64}$/)
  assert.match(data.reviewedContent,/^[a-f0-9]{64}$/)
  assert.ok(Array.isArray(data.indexedAssets))
  assert.deepEqual(data.untrackedModels,['extra.glb'])
  assert.equal(result.summary.untrackedModels,1)
  assert.equal(result.summary.pendingRights,data.indexedAssets.length)
  assert.equal(result.summary.creative,'pending')
  assert.ok(data.indexedAssets.every(asset=>asset.scope==='pending'))
  webId??=data.buildId
  assert.equal(data.buildId,webId)
  for(const file of data.files){
    assert.equal(createHash('sha256').update(fs.readFileSync(path.join(folder,file.path))).digest('hex'),file.sha256)
  }
  if(steam){
    const checklist=JSON.parse(fs.readFileSync(path.join(folder,'steam-review.json')))
    assert.equal(checklist.releaseReady,false)
    assert.equal(checklist.buildId,webId)
    assert.deepEqual(checklist.packageMapping,{packageId:steam.packageId,depots:[steam.depot]})
    assert.equal(checklist.launch.executable,path.basename(data.executable))
    const vdf=fs.readFileSync(path.join(folder,'preview.vdf'),'utf8')
    assert.match(vdf,/"Preview" "1"/)
    assert.ok(vdf.includes(steam.depot))
    assert.deepEqual([...vdf.matchAll(/"LocalPath"\s+"([^"]+)"/g)].map(m=>m[1]),[path.basename(data.executable),'THIRD-PARTY.txt'])
    assert.deepEqual(fs.readFileSync(path.join(folder,'content/THIRD-PARTY.txt')),fs.readFileSync(path.join(folder,'THIRD-PARTY.txt')))
    const bytes=fs.readFileSync(path.join(folder,data.executable))
    assert.equal(bytes.subarray(0,2).toString('hex'),target==='windows'?'4d5a':'7f45')
  }
  console.log(target,result.name,result.summary)
  if(data.verification.nativeProbe){
    const browser=await browserSession(editorBrowser)
    const {send,evaluate,ready,errors}=playerSession(browser)
    let original
    async function launch(label){
      const child=spawn(path.join(folder,data.executable),['--serve'],{cwd:folder,windowsHide:true,stdio:['ignore','pipe','inherit']})
      const lines=createInterface({input:child.stdout})
      try{
        const [url]=await once(lines,'line',{signal:AbortSignal.timeout(15000)})
        assert.match(url,/^http:\/\/127\.0\.0\.1:\d+$/)
        original??=url
        assert.equal(url,original)
        for(const item of data.web){
          const file=await fetch(url+'/'+(item.path==='index.html'?'':item.path))
          assert.equal(file.status,200)
          assert.equal(createHash('sha256').update(Buffer.from(await file.arrayBuffer())).digest('hex'),item.sha256)
        }
        assert.equal((await fetch(url+'/__maverick/ide/status')).status,404)
        await send('Page.navigate',{url:url+'/'})
        await ready()
        assert.ok(await evaluate(`(()=>{
          const dialog=document.querySelector('dialog')
          const control=[...dialog.querySelectorAll('button')].find(b=>b.textContent==='${label}')
          control?.click()
          return dialog.textContent.includes('Game ${label==='Save'?'saved':'loaded'}.')
        })()`),label+' through packaged launcher')
        await send('Page.navigate',{url:'about:blank'})
      }finally{
        lines.close()
        await stopChild(child)
      }
    }
    try{
      await send('Page.enable')
      await send('Runtime.enable')
      await launch('Save')
      await launch('Load')
      assert.deepEqual(errors,[])
      console.log('PASS native launcher served every hashed file, played and restored the save after relaunch')
    }finally{await browser.close()}
  }
}
} finally { temporary.dispose() }
