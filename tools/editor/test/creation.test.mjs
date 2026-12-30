import {after as afterFixtures} from 'node:test'
import {temporaryScope} from '../../qa/temporary.mjs'
const testFixtures=temporaryScope()
afterFixtures(testFixtures.dispose)
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import path from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import {reviewExport} from '../../delivery.mjs'
import {creation} from '../../creation.cjs'

function setup(){
  fs.mkdirSync('.artifacts',{recursive:true})
  const root=testFixtures.directory(path.resolve('.artifacts/plan-'))
  const engine=path.join(root,'node_modules/@morvillestudios/maverick')
  fs.mkdirSync(engine,{recursive:true})
  fs.writeFileSync(path.join(engine,'package.json'),'{"version":"1.1.0"}')
  const file=path.join(root,'maverick.project.json')
  fs.writeFileSync(file,'{"projectId":"test"}')
  const ask=()=>creation(root,{mode:'ask'})
  const input=(operation,extra={})=>{
    const {version,project}=ask()
    return {operation,version,revision:project.revision,projectId:project.id,stage:'brief',...extra}
  }
  const act=(op,extra,options)=>creation(root,{...input(op,extra),mode:'act',approved:true},options)
  return {root,file,ask,input,act}
}
const brief={brief:{brief:'Collect shells',audience:'General',platform:'Web',genre:'Arcade',style:'Ink',loop:'Collect, return, repeat',constraints:'Offline',controls:'Arrows'},features:['Move'],qa:['Level clear']}
test('Room rights cover fixed and streamed models and portrait maps with explicit retirement',()=>{
  const {root,ask,act}=setup()
  function write(file,data){
    const target=path.join(root,file)
    fs.mkdirSync(path.dirname(target),{recursive:true})
    fs.writeFileSync(target,typeof data==='string'?data:JSON.stringify(data))
  }
  const digest=value=>createHash('sha256').update(value).digest('hex')
  const [base,tier,map]=['fixed','crowd','mask'].map(digest)
  const asset='glb-'+base
  write('public/room.json',{assets:[{id:asset,sha256:base}],actors:[{id:'hero',asset}]})
  write('tools/room-streams.json',{actors:{hero:{asset,member:'test',build:{entries:[
    {id:'test',lod:'gameplay',sha256:base},{id:'test',lod:'crowd',sha256:tier}
  ]}}}})
  write('tools/room-portraits.json',{actors:{hero:{asset,maps:[map]}}})
  write('.maverick-room/models/'+base+'.glb','fixed')
  const file='.maverick-room/models/'+tier+'.glb'
  write(file,'crowd')
  write('public/portrait-maps/'+map+'.png','mask')
  assert.equal(ask().available.length,3)
  assert.equal(ask().available[0].uses.length,2)
  assert.equal(ask().missingRights.length,3)
  act('brief',brief)
  for(const stage of ['brief','graybox','assets']){
    act('start',{stage,scope:'QA',budget:1})
    act('evidence',{stage,note:'fixture'})
    act('review',{stage,note:'Review'})
    if(stage!=='assets')act('approve',{stage,reason:'Accepted'})
  }
  const approve=()=>act('approve',{stage:'assets',reason:'Fixture approval'})
  assert.throws(approve,/review/)
  for(const {key,expected:sha256} of ask().available){
    act('asset',{key,sha256,source:'fixture',rights:'test only',contentRevision:'1',provider:'local',cost:'0',rig:'fixture',materials:'fixture',lod:'test'})
    act('approveAsset',{key,sha256,reason:'Fixture only'})
  }
  assert.equal(approve().state.stages[2].status,'approved')
  const roomFile=path.join(root,'public/room.json'),original=fs.readFileSync(roomFile,'utf8')
  write('public/room.json',original.replace('hero','patrol'))
  assert.ok(ask().invalidAssets.includes('model:'+base))
  write('public/room.json',original)
  const decision={key:'model:'+tier,sha256:tier,reason:'Removed stream'}
  write(file,'unexpected')
  assert.equal(ask().state.stages[2].status,'needs review')
  assert.throws(()=>act('retireAsset',decision),/unreferenced/)
  write('tools/room-streams.json',{actors:{}})
  assert.throws(()=>act('retireAsset',decision,{owner:false}),/Human/)
  assert.equal(act('retireAsset',decision).state.assets.length,2)
  assert.equal(fs.readFileSync(path.join(root,file),'utf8'),'unexpected')
  assert.equal(approve().state.stages[2].status,'approved')
})
test('ask and plan are read only, human approval and both revisions are required',()=>{
  const {root,file,ask,input,act}=setup()
  const request=input('brief',brief)
  assert.equal(creation(root,{...request,mode:'plan'}).preview,true)
  assert.equal(fs.existsSync(path.join(root,'.maverick-ide')),false)
  assert.throws(()=>creation(root,{...request,mode:'act'}),/approve/)
  act('brief',brief)
  assert.throws(()=>creation(root,{...request,mode:'act',approved:true}),/Stale/)
  const next=input('lock')
  fs.appendFileSync(file,' ')
  assert.throws(()=>creation(root,{...next,mode:'act',approved:true}),/Stale/)
  assert.equal(ask().sequence,1)
})
test('prerequisites, evidence, human lock, retry budget and accepted history',()=>{
  const {root,ask,act}=setup()
  act('brief',brief)
  const scope={scope:'Check welcome screen',budget:1}
  assert.throws(()=>act('start',{...scope,stage:'graybox'}),/prerequisite/)
  act('start',scope)
  assert.throws(()=>act('review',{note:'Go'}),/evidence/)
  act('evidence',{note:'Owner inspected initial screen'})
  act('review',{note:'Ready'})
  assert.throws(()=>act('approve',{reason:'ok'},{owner:false}),/Human/)
  const approved=act('approve',{reason:'accepted'})
  assert.throws(()=>act('brief',brief),/locked/)
  const stage='graybox'
  act('start',{...scope,stage})
  act('block',{stage,note:'Fix missing collider'})
  assert.throws(()=>act('start',{...scope,stage}),/exhausted/)
  act('start',{...scope,stage,budget:2})
  act('pause',{stage,note:'Await author'})
  assert.equal(ask().state.stages[1].status,'paused')
  assert.deepEqual(ask().state.stages[0],approved.state.stages[0])
  assert.equal(fs.readdirSync(path.join(root,'.maverick-ide/history')).length,ask().sequence)
})
test('asset approvals bind to file contents and cannot be reused after replacement',()=>{
  const {root,file,act}=setup()
  const asset='src/content/logo.png'
  fs.mkdirSync(path.join(root,'src/content'),{recursive:true})
  fs.writeFileSync(file,JSON.stringify({projectId:'test',resources:[{kind:'spritesheet',id:'logo',asset}]}))
  fs.writeFileSync(path.join(root,asset),'placeholder')
  const key='spritesheet:logo'
  const {sha256}=creation(root,{mode:'ask',asset:key})
  act('asset',{key,sha256,source:'fixture',rights:'test only',contentRevision:'1',provider:'local',cost:'0',rig:'none',materials:'none',lod:'none'})
  const approval={key,sha256,reason:'Reviewed'}
  assert.throws(()=>act('approveAsset',approval,{owner:false}),/Human/)
  assert.equal(act('approveAsset',approval).state.assets[0].approval.reason,'Reviewed')
  fs.writeFileSync(path.join(root,asset),'new art')
  const refreshed=creation(root,{mode:'ask'})
  assert.deepEqual(refreshed.invalidAssets,[key])
  assert.equal(refreshed.state.assets[0].approval,undefined)
  assert.throws(()=>act('approve',{reason:'reviewed'}),/Changed asset/)
  assert.throws(()=>act('approveAsset',approval),/changed/)
})
test('feedback records repro data and stops an ineffective retry',()=>{
  const {act}=setup()
  act('issue',{location:'starter',severity:'high',expected:'jump',actual:'still',steps:'Space',contentRevision:'a'})
  const triage=status=>act('triage',{id:1,status,note:'Test results'})
  assert.throws(()=>triage('verified'),/transition/)
  for(const status of ['accepted','retest','retry','retest'])triage(status)
  assert.throws(()=>triage('retry'),/limit/)
  assert.equal(triage('verified').state.issues[0].status,'verified')
})

import {mockBoard} from '../../board-fixture.cjs'
test('mock board v1 links an existing item and reconciles offline, stale, denied and retried evidence',()=>{
  const {ask,act,root,input}=setup()
  const item={id:'QA-98',revision:1,status:'In review',reviewer:'fixture reviewer',evidence:[]}
  const board=mockBoard({item,canAttach:true})
  act('brief',brief)
  act('start',{scope:'Playtest',budget:2})
  act('evidence',{note:'local/qa-98.json'})
  const local=ask().state.stages[0]
  const request={item:item.id,evidenceAt:local.evidence[0].at,boardRevision:1}
  assert.throws(()=>act('link',request),/pending/)
  act('link',request,{board})
  board.setOnline(false)
  assert.throws(()=>act('link',request,{board}),/offline/)
  board.setOnline(true)
  board.attach({id:item.id,expected:1,key:'other',evidence:'peer'})
  assert.throws(()=>act('attach',request,{board}),/revision/)
  act('link',request,{board})
  request.boardRevision=2
  const preview=input('attach',request)
  creation(root,{...preview,mode:'plan'},{board})
  assert.equal(board.read(item.id).revision,2)
  board.setPermission(false)
  assert.throws(()=>act('attach',request,{board}),/permission/)
  board.setPermission(true)
  act('attach',request,{board})
  act('attach',{...request,boardRevision:3},{board})
  const stage=ask().state.stages[0]
  assert.equal(stage.status,'active')
  assert.deepEqual(stage.evidence,local.evidence)
  assert.equal(stage.board.status,'In review')
  assert.equal(stage.board.reviewer,item.reviewer)
  assert.deepEqual(stage.board.evidence,['peer','local/qa-98.json'])
})

test('manual evidence keeps PC and headset observations separate and requires a worn session',()=>{
  const {act,ask}=setup()
  const fields={hardware:'fixture',profile:'quality',resolution:'low',scene:'harbor',actions:'move',report:'test',build:'qa-1',observations:'test only'}
  assert.throws(()=>act('measurement',{...fields,report:'',device:'pc'}),/nonempty/)
  act('measurement',{...fields,device:'pc'})
  assert.throws(()=>act('measurement',{...fields,device:'headset'}),/wearing/)
  assert.throws(()=>act('measurement',{...fields,device:'pc'},{owner:false}),/Human/)
  act('measurement',{...fields,device:'headset',worn:true})
  assert.equal(ask().review.wornSessions,1)
  assert.equal(ask().review.pcSessions,1)
  assert.deepEqual(ask().state.measurements.map(m=>m.worn),[false,true])
})

test('asset stage requires a current human decision even after replacement rights are recorded',()=>{
  const {root,file,act}=setup()
  const asset='src/content/logo.png',key='spritesheet:logo'
  fs.mkdirSync(path.join(root,'src/content'),{recursive:true})
  fs.writeFileSync(file,JSON.stringify({projectId:'test',resources:[{kind:'spritesheet',id:'logo',asset}]}))
  function record(version){
    fs.writeFileSync(path.join(root,asset),version)
    const {sha256}=creation(root,{mode:'ask',asset:key})
    act('asset',{key,sha256,source:'fixture',rights:'test only',contentRevision:version,provider:'local',cost:'0',rig:'none',materials:'none',lod:'none'})
    return {key,sha256,reason:'Reviewed '+version}
  }
  act('brief',brief)
  for(const stage of ['brief','graybox','assets']){
    act('start',{stage,scope:'QA',budget:1})
    act('evidence',{stage,note:'QA report'})
    act('review',{stage,note:'Review'})
    if(stage!=='assets')act('approve',{stage,reason:'Accepted'})
  }
  for(const version of ['first','replacement']){
    const decision=record(version)
    const approve=()=>act('approve',{stage:'assets',reason:'accepted'})
    assert.throws(approve,/current rights/)
    act('approveAsset',decision)
    assert.equal(approve().state.stages[2].status,'approved')
  }
})

test('saved game changes require fresh evidence and invalidate planned actions without changing the index',()=>{
  const {root,ask,input,act,file}=setup()
  act('brief',brief)
  for(const {id:stage} of ask().state.stages){
    act('start',{stage,scope:'fixture',budget:1})
    act('evidence',{stage,note:'first build'})
    act('review',{stage,note:'check'})
    act('approve',{stage,reason:'fixture'})
  }
  const review={decision:'accepted',reviewer:'test',studio:'test',standalone:'test',appearance:'A',framing:'B',controls:'C',motion:'D',recovery:'E'}
  assert.throws(()=>act('creativeReview',review,{owner:false}),/Human/)
  assert.throws(()=>act('creativeReview',{...review,standalone:''}),/nonempty/)
  act('creativeReview',review)
  const plan=input('creativeReview',review)
  fs.mkdirSync(path.join(root,'src'))
  fs.writeFileSync(path.join(root,'src/game.js'),'// changed')
  assert.equal(ask().project.revision,plan.revision)
  assert.throws(()=>creation(root,{...plan,mode:'act',approved:true}),/Stale/)
  assert.equal(ask().review.creative,'historical')
  assert.notEqual(ask().state.creativeReview.project.content,ask().project.content)
  for(const stage of ['implementation','verification','delivery']){
    assert.equal(ask().state.stages.find(s=>s.id===stage).status,'needs review')
    assert.throws(()=>act('approve',{stage,reason:'stale'}),/current revision/)
    act('evidence',{stage,note:'retested'})
    act('approve',{stage,reason:'current'})
  }
  act('creativeReview',{...review,decision:'changes requested'})
  assert.throws(()=>act('approve',{stage:'verification',reason:'no'}),/creative review/)
  fs.writeFileSync(file,'{"projectId":"other"}')
  assert.ok(ask().state.stages.every(s=>s.status==='needs review'))
})

test('distribution review requires a grant and attribution, local use is the default',()=>{
  const {root,file,act,ask}=setup()
  const asset='src/content/icon.png',key='spritesheet:icon'
  fs.mkdirSync(path.join(root,'src/content'),{recursive:true})
  fs.writeFileSync(file,JSON.stringify({projectId:'test',resources:[{kind:'spritesheet',id:'icon',asset}]}))
  fs.writeFileSync(path.join(root,asset),'test')
  const {sha256}=creation(root,{mode:'ask',asset:key})
  act('asset',{key,sha256,source:'fixture',rights:'test',contentRevision:'1',provider:'local',cost:'0',rig:'none',materials:'none',lod:'none'})
  const local={key,sha256,reason:'fixture only'}
  assert.equal(act('approveAsset',local).state.assets[0].approval.scope,'local')
  const grant={...local,scope:'distribution',evidence:'test reference'}
  assert.throws(()=>act('approveAsset',grant),/nonempty/)
  act('approveAsset',{...grant,attribution:'test credit'})
  assert.equal(ask().state.assets[0].approval.scope,'distribution')
  assert.deepEqual(ask().review.distributionPending,[])
  fs.writeFileSync(file,JSON.stringify({projectId:'copy',resources:[{kind:'spritesheet',id:'icon',asset}]}))
  assert.deepEqual(ask().invalidAssets,[key])
})

test('Vite environment and config changes invalidate review without exposing their values',()=>{
  const {root,ask}=setup()
  for(const name of ['.env','.env.production','.env.development.local','vite.config.cts']){
    const before=ask()
    fs.writeFileSync(path.join(root,name),'VITE_ROUND_LENGTH=9999-private-fixture')
    const after=ask()
    assert.notEqual(after.version,before.version)
    assert.ok(!JSON.stringify(after).includes('9999-private-fixture'))
  }
})

test('export reports missing and duplicate models and rejects substituted bytes at a reviewed path',()=>{
  const {root,act,ask}=setup()
  const sha256=createHash('sha256').update('fixture').digest('hex')
  const key='model:'+sha256
  fs.mkdirSync(path.join(root,'public'))
  fs.mkdirSync(path.join(root,'.maverick-room/models'),{recursive:true})
  fs.writeFileSync(path.join(root,'.maverick-room/models',sha256+'.glb'),'fixture')
  fs.writeFileSync(path.join(root,'public/room.json'),JSON.stringify({assets:[{id:'a',sha256}],actors:[{id:'player',asset:'a'}]}))
  const model={path:'models/'+sha256+'.glb',sha256}
  assert.deepEqual(reviewExport(ask(),[]).missingModels,[model.path])
  assert.equal(reviewExport(ask(),[model]).summary.pendingRights,1)
  act('asset',{key,sha256,source:'fixture',rights:'test',contentRevision:'1',provider:'local',cost:'0',rig:'none',materials:'none',lod:'none'})
  act('approveAsset',{key,sha256,scope:'distribution',reason:'fixture',evidence:'private reference',attribution:'fixture'})
  const report=reviewExport(ask(),[model,{...model,path:'extra.GLB'}])
  assert.equal(report.summary.pendingRights,0)
  assert.equal(report.indexedAssets[0].scope,'distribution')
  assert.deepEqual(report.untrackedModels,['extra.GLB'])
  assert.ok(!JSON.stringify(report).includes('private reference'))
  assert.throws(()=>reviewExport(ask(),[{...model,sha256:'wrong'}]),/differs/)
})
