import {temporaryScope} from './temporary.mjs'
import {closeResources} from './browser-session.mjs'
import {cinematicFixture,checkCinematic} from './cinematic-fixture.mjs'
import {devicePack} from './device-pack.mjs'
import {controlRoom} from './control-room.mjs'
import {renderWizardProject} from '../editor/project-wizard-files.mjs'
import {createGame} from '../workspace.mjs'
import {starterRoom} from '@morvillestudios/maverick/production'
import {createHash} from 'node:crypto'
import {openHub} from '../../server.mjs'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import {Client} from '@modelcontextprotocol/client'
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio'
import {installRuntime} from './journey-runtime.mjs'
const portable=process.env.MAVERICK_QA_PORTABLE==='1'
fs.mkdirSync('.artifacts',{recursive:true})
const temporary=temporaryScope()
try {
const base=temporary.directory(path.resolve('.artifacts/mcp-'))
const root=path.join(base,'game')
const output=path.join(base,'output')
fs.mkdirSync(output)
fs.mkdirSync(root)
const creator=new Client({name:'wizard-qa',version:'0.19.0'},{versionNegotiation:{mode:'auto'}})
try{
  await creator.connect(new StdioClientTransport({command:process.execPath,args:['tools/mcp.mjs','--create-in',root,'--write','--test-receipts',base]}))
  const invoke=(key,args)=>creator.callTool({name:'maverick_ide.'+key,arguments:args})
  assert.deepEqual((await creator.listTools()).tools.map(t=>t.name),['maverick_ide.preview_project','maverick_ide.create_project'])
  const options={projectId:'game',projectName:'game',template:'visual-game',width:640,height:360,savePolicy:'manual',
    deviceScore:true,delivery:true,profile:'quality',resolution:'medium'}
  assert.ok((await invoke('preview_project',{options:{...options,template:'room'}})).isError)
  const roomOptions={...options,template:'room',savePolicy:'none',roomVR:true,basePath:'/games/relay/',
    characterStreaming:true,actorCollisions:true,staticDetail:true,maxHigh:1,maxShadows:3,backend:'webgl2',inputPreset:'all'}
  for(const basePath of ['../','/games/../','https://example.com/','/games/demo/;echo']){
    assert.ok((await invoke('preview_project',{options:{...roomOptions,basePath}})).isError)
  }
  const vr=await invoke('preview_project',{options:roomOptions})
  assert.ok(vr.structuredContent?.files.some(entry=>entry.file==='tools/room-vr.js'))
  const human=renderWizardProject(JSON.parse(fs.readFileSync('tools/editor/new-project-template.json')),roomOptions)
  assert.deepEqual(vr.structuredContent.files,human.files.map(({path:file,bytes})=>({
    file,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')
  })))
  assert.match(JSON.parse(Buffer.from(human.files.find(f=>f.path==='package.json').bytes)).scripts.build,/--base=\/games\/relay\//)
  assert.throws(()=>createGame(root,{...roomOptions,resolution:'low'},vr.structuredContent.sha256),/Generated files changed/)
  const plan=await invoke('preview_project',{options})
  assert.ok(plan.structuredContent?.files.length,plan.content[0].text.slice(0,140))
  assert.deepEqual(fs.readdirSync(root),[])
  const approval={token:plan.structuredContent.token,approved:true,idempotencyKey:'new',correlationId:'wizard'}
  const created=await invoke('create_project',approval)
  assert.equal(created.structuredContent?.projectId,'game',created.content[0].text.slice(0,140))
  for(const {file,sha256} of plan.structuredContent.files)
    assert.equal(createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex'),sha256,file)
  assert.deepEqual((await invoke('create_project',approval)).structuredContent,created.structuredContent)
  assert.ok(!fs.existsSync(path.join(root,'node_modules')))
  console.log('PASS scoped empty-folder project creation and wizard validation')
}finally{await creator.close()}
// Seed a local game-rule bug. Verify the checked repair, regression and exact inverse.
const rules='src/game/HarborRules.mjs'
fs.writeFileSync(path.join(root,rules),'export const reward=1\n',{flag:'wx'})
const scenarioModule=fs.readFileSync('tools/qa/scenario-fixture.mjs','utf8').replace('state.coins+=2','state.coins+=reward')
fs.writeFileSync(path.join(root,'tools/playtest.mjs'),"import {reward} from '../src/game/HarborRules.mjs'\n"+scenarioModule,{flag:'wx'})
installRuntime(root)
if(!portable&&process.env.MAVERICK_VERIFY_CLAUDE){
  const {verifyClaude}=await import('./claude-mcp.mjs')
  await verifyClaude(root)
}
if(!portable&&(process.argv.includes('--codex')||process.env.MAVERICK_VERIFY_CODEX==='1')){
  const {verifyCodex}=await import('./codex-mcp.mjs')
  await verifyCodex(root)
  await verifyCodex(root,{write:true})
}
const files=['azure.glb','amber.glb'].map(name=>{
  const dest=path.join(base,name)
  fs.copyFileSync(new URL('./fixtures/room/'+name,import.meta.url),dest,fs.constants.COPYFILE_EXCL)
  return dest
})
const {pack}=devicePack(base,files)
const media=portable?[]:['--cinematic',await cinematicFixture(base),'--playtest']
for(const writable of [false,true]){
  const client=new Client({name:'maverick-qa',version:'0.19.0'},{versionNegotiation:{mode:'auto'}})
  const transport=new StdioClientTransport({command:process.execPath,
    args:['tools/mcp.mjs','--project',root,'--test-receipts',base,...(writable?['--execute','--cast',pack,...media,'--write','--output',output]:[])]})
  await client.connect(transport,writable?{}:{prior:{kind:'legacy'}})
  assert.equal(client.getNegotiatedProtocolVersion(),writable?'2026-07-28':'2025-11-25')
  console.log('PASS negotiated',client.getNegotiatedProtocolVersion())
  try{
    const {tools}=await client.listTools()
    const call=async(key,args={},fail=false)=>{
      const result=await client.callTool({name:'maverick_ide.'+key,arguments:args},{timeout:180000})
      assert.equal(!!result.isError,fail,result.content[0].text.slice(0,300))
      return result.structuredContent
    }
    const {projectId,revision,engine,cast,cinematic}=await call('capabilities')
    assert.equal(Boolean(cast),writable)
    const scope={projectId,revision}
    assert.equal(engine,'1.3.1')
    assert.equal(tools.some(t=>t.name.endsWith('apply_bundle')),writable)
    assert.equal(tools.some(t=>t.name.endsWith('analyze_game')),writable)
    if(writable){
      await call('analyze_game',{...scope,command:'audit',file:'../unexpected.json'},true)
      fs.copyFileSync('tools/qa/fixtures/benchmark-plan.mjs',path.join(root,'bench.mjs'))
      const audit=await call('analyze_game',{...scope,command:'benchmark',file:'bench.mjs',preset:'balanced-medium'})
      assert.equal(audit.qualified,false)
      assert.ok(audit.result.reports.length)
      assert.ok(audit.result.reports.every(report=>report.engine===engine))
    }
    assert.equal(tools.some(t=>t.name.endsWith('run_check')),writable)
    assert.equal(tools.some(t=>t.name.endsWith('playtest')),writable&&!portable)
    await call('inspect_project',{...scope,root:'..'},true)
    await call('inspect_project',{...scope,projectId:'other'},true)
    const {sessionId}=await call('open_project',scope)
    assert.equal((await call('list_projects')).projects[0].id,projectId)
    assert.ok((await call('plan_game',scope)).state)
    const read=await call('inspect_project',{...scope,scene:'starter',query:'Scene'})
    assert.ok(read.apis.length)
    const request={...scope,scene:'starter',names:['hero'],dx:3,dy:4}
    const preview=await call('propose_scene',request)
    const commit={...scope,token:preview.token,approved:true,idempotencyKey:'initial',correlationId:'qa-edit'}
    if(!writable){
      await call('apply_bundle',commit,true)
      console.log('PASS read-only discovery and grant checks')
      continue
    }
    const brief={brief:'Explore a harbor',audience:'General',platform:'PC',genre:'Adventure',style:'Simple',loop:'Explore',constraints:'Offline',controls:'Keyboard'}
    const plan=await call('plan_game',{...scope,brief,features:['Walk'],qa:['Reach gate']})
    const initialPlan=await call('plan_game',scope)
    assert.equal(initialPlan.sequence,0)
    assert.equal(initialPlan.review.creative,'pending')
    assert.equal(initialPlan.review.wornSessions,0)
    assert.deepEqual(initialPlan.review.distributionPending,initialPlan.available.map(a=>a.key))
    await call('apply_plan',{...scope,token:plan.token,approved:true,idempotencyKey:'brief',correlationId:'qa'})
    assert.deepEqual((await call('plan_game',scope)).state.brief,brief)
    const png=Buffer.from(JSON.parse(fs.readFileSync('tools/editor/new-project-template.json')).files.find(f=>f.path.endsWith('/marker.png')).base64,'base64')
    const asset={...scope,kind:'spritesheet',id:'signal',filename:'signal.png',license:'MIT starter fixture',
      sha256:createHash('sha256').update(png).digest('hex'),content:png.toString('base64')}
    await call('import_asset',{...asset,sha256:'0'.repeat(64)},true)
    const addition=await call('import_asset',asset)
    assert.equal(fs.existsSync(path.join(root,addition.file)),false)
    const imported=await call('apply_bundle',{...commit,token:addition.token,idempotencyKey:'import'})
    assert.deepEqual(fs.readFileSync(path.join(root,addition.file)),png)
    const removed=await call('apply_bundle',{...commit,token:imported.undo.token,revision:imported.revision,idempotencyKey:'undo-import'})
    assert.equal(removed.revision,scope.revision)
    assert.equal(fs.existsSync(path.join(root,addition.file)),false)
    const file='src/game/MyGame.ts'
    const {source}=await call('inspect_project',{...scope,file})
    assert.equal(source,fs.readFileSync(path.join(root,file),'utf8'))
    await call('inspect_project',{...scope,file:'../package.json'},true)
    const logic=await call('propose_logic',{...scope,file,search:source,replacement:'// reviewed fixture\n'+source})
    const edited=await call('apply_bundle',{...commit,token:logic.token,idempotencyKey:'source'})
    assert.match(fs.readFileSync(path.join(root,file),'utf8'),/^\/\/ reviewed fixture/)
    await call('apply_bundle',{...commit,revision:edited.revision,token:edited.undo.token,idempotencyKey:'restore-source'})
    assert.equal(fs.readFileSync(path.join(root,file),'utf8'),source)
    const start=async name=>{
      const skill='maverick_ide.skill.'+name
      const {runId,instructions}=await call('start_skill',{...scope,skill,idempotencyKey:name,correlationId:'qa'})
      assert.ok(instructions.includes('name: '+name))
      await call('finish_skill',{...scope,runId,success:true,idempotencyKey:name+'-early',correlationId:'qa'},true)
      await call('capabilities')
      return runId
    }
    const finish=async runId=>{
      const args={...scope,runId,success:true,idempotencyKey:runId,correlationId:'qa'}
      const result=await call('finish_skill',args)
      assert.equal(result.outcome,'completed')
      assert.deepEqual(await call('finish_skill',args),result)
    }
    const scene=path.join(root,preview.file)
    fs.appendFileSync(scene,'\n')
    const ownerBytes=fs.readFileSync(scene)
    await call('apply_bundle',commit,true)
    assert.deepEqual(fs.readFileSync(scene),ownerBytes)
    const editRun=await start('checked-edit')
    await call('inspect_project',{...scope,scene:'starter'})
    const retry=await call('propose_scene',request)
    const change={...commit,token:retry.token,idempotencyKey:'retry'}
    const result=await call('apply_bundle',change)
    assert.deepEqual(await call('apply_bundle',change),result)
    await call('apply_bundle',{...change,token:preview.token},true)
    await call('run_check',{...scope,revision:result.revision,kind:'check',idempotencyKey:'skill-check',correlationId:'qa'})
    await call('apply_bundle',{...commit,idempotencyKey:'undo',revision:result.revision,token:result.undo.token})
    assert.deepEqual(fs.readFileSync(scene),ownerBytes)
    await finish(editRun)
    const replayRun=await start('scenario-replay')
    const {version,contract}=await call('list_scenarios',scope)
    assert.equal(contract.entries.length,99)
    const scenario={entry:'stage-98',seed:42,values:{level:8,coins:12,item:'key',quest:true},
      actions:['spawn','battle','open-gate','despawn'],expected:{coins:14,gate:true,target:false}}
    const broken=await call('run_scenario',{...scope,version,scenario})
    assert.equal(broken.result.passed,false)
    assert.equal(broken.result.state.coins,13)
    const issue={severity:'medium',location:'stage-98',contentRevision:version,
      expected:'Collect the missing coin',actual:'Only 13 coins',steps:'Replay stage-98'}
    await call('plan_game',{...scope,issue:{...issue,status:'verified'}},true)
    await call('plan_game',{...scope,issue,brief},true)
    const candidate=await call('plan_game',{...scope,issue})
    assert.equal((await call('plan_game',scope)).state.issues.length,0)
    const record=await call('apply_plan',{...commit,token:candidate.token,idempotencyKey:'reward-issue'})
    assert.equal(record.state.issues[0].status,'candidate')
    assert.equal(record.state.issues[0].actor,'agent')
    assert.deepEqual(record.state.brief,brief)
    const fix=await call('propose_logic',{...scope,file:rules,search:'reward=1',replacement:'reward=2'})
    const repair=await call('apply_bundle',{...commit,token:fix.token,idempotencyKey:'reward'})
    await call('inspect_run',{...scope,sessionId,runId:broken.runId},true)
    await call('run_scenario',{...scope,version,scenario},true)
    const updated=await call('list_scenarios',scope)
    assert.notEqual(updated.version,version)
    const run=await call('run_scenario',{...scope,version:updated.version,scenario})
    assert.ok(run.result.passed)
    const inspect={...scope,sessionId,runId:run.runId}
    assert.deepEqual((await call('inspect_run',inspect)).result,run.result)
    await call('inspect_run',{...inspect,sessionId:'other'},true)
    assert.equal(run.result.state.entry,'stage-98')
    assert.equal(run.result.mode,'Game.beginReplay')
    assert.equal(run.result.status,'completed')
    assert.equal(run.result.coverage.compared,4)
    assert.equal(run.result.last.phase,'contacts')
    assert.equal(run.result.diagnostics.costs[0].calls,4)
    await call('run_scenario',{...scope,version:updated.version,scenario:{...scenario,values:{coins:-1}}},true)
    await call('apply_bundle',{...commit,revision:repair.revision,token:repair.undo.token,idempotencyKey:'reward-inverse'})
    assert.equal((await call('run_scenario',{...scope,version,scenario})).result.passed,false)
    const finalFix=await call('propose_logic',{...scope,file:rules,search:'reward=1',replacement:'reward=2'})
    await call('apply_bundle',{...commit,token:finalFix.token,idempotencyKey:'reward-confirmed'})
    assert.ok((await call('run_scenario',{...scope,version:updated.version,scenario})).result.passed)
    await finish(replayRun)
    console.log('PASS stage 98 reward bug, stale report rejection, repair and regression after inverse')
    const check={...scope,kind:'check',idempotencyKey:'qa-check',correlationId:'qa'}
    await call('run_check',check)
    const job=await call('run_check',{...check,kind:'typecheck',background:true,idempotencyKey:'job'})
    const ref={...scope,jobId:job.jobId}
    assert.equal((await call('job_status',ref)).status,'running')
    await call('cancel_job',{...ref,idempotencyKey:'cancel',correlationId:'qa'})
    for(let i=0;i<100;i++){
      if((await call('job_status',ref)).status==='cancelled')break
      await new Promise(resolve=>setTimeout(resolve,50))
    }
    assert.equal((await call('job_status',ref)).status,'cancelled')
    await call('job_status',{...ref,jobId:'other'},true)
    let shot,importedFilm,reviewedFilm
    if(!portable){
      const cue={...scope,manifest:cinematic.manifest,artifactId:cinematic.artifactId,sourceRevision:cinematic.revision,id:'intro',trigger:'opening'}
      await call('import_cinematic',{...cue,id:'../outside'},true)
      await call('import_cinematic',{...cue,sourceRevision:'wrong'},true)
      const pendingFilm=await call('import_cinematic',cue)
      const track=path.join(base,'sample.vtt')
      const originalTrack=fs.readFileSync(track)
      fs.appendFileSync(track,' ')
      await call('apply_bundle',{...commit,token:pendingFilm.token,idempotencyKey:'stale-film'},true)
      fs.writeFileSync(track,originalTrack)
      reviewedFilm=await call('import_cinematic',cue)
      const filmApproval={...commit,token:reviewedFilm.token,idempotencyKey:'film'}
      importedFilm=await call('apply_bundle',filmApproval)
      assert.deepEqual(await call('apply_bundle',filmApproval),importedFilm)
      assert.deepEqual((await call('plan_game',scope)).missingRights.sort(),['cinematic:intro:captions','cinematic:intro:video'])
      await call('import_cinematic',cue,true)
      const playRun=await start('graybox-playtest')
      await call('plan_game',scope)
      await call('inspect_project',{...scope,scene:'starter'})
      const play={...scope,approved:true,keys:['ArrowRight','Space'],idempotencyKey:'play',correlationId:'qa'}
      await call('playtest',{...play,keys:['F12']},true)
      await call('playtest',{...play,approved:false},true)
      shot=await call('playtest',play)
      assert.deepEqual(shot.diagnostics,{exceptions:0,missing:0,blocked:0,keys:play.keys})
      assert.deepEqual(await call('playtest',play),shot)
      const viewport=fs.readFileSync(path.join(output,shot.file))
      assert.equal(viewport.readUInt32BE(16),960)
      assert.equal(viewport.readUInt32BE(20),540)
      await finish(playRun)
    }
    const archive=await call('export_build',{...scope,approved:true,idempotencyKey:'export',correlationId:'qa'})
    assert.equal(fs.statSync(path.join(output,archive.file)).size,archive.bytes)
    if(!portable)assert.equal(shot.buildId,archive.sha256)
    const delivery=await call('package_game',{...scope,approved:true,target:'web',idempotencyKey:'package',correlationId:'qa'})
    assert.ok(fs.existsSync(path.join(output,delivery.name,'delivery.json')))
    if(!portable){
      await checkCinematic(root)
      await call('apply_bundle',{...commit,token:importedFilm.undo.token,idempotencyKey:'film-undo'})
      assert.equal(fs.existsSync(path.join(root,reviewedFilm.file)),false)
    }
    const roomFile=path.join(root,'public/room.json')
    const original=JSON.stringify(starterRoom())+'\r\n'
    fs.mkdirSync(path.dirname(roomFile),{recursive:true})
    fs.writeFileSync(roomFile,original,{flag:'wx'})
    const {roomRevision,nodes}=await call('inspect_room',scope)
    const move={...scope,roomRevision,id:nodes[0].id,position:[1,-0.1,0]}
    await call('propose_room',{...move,position:[0,1]},true)
    const pending=await call('propose_room',move)
    fs.appendFileSync(roomFile,' ')
    await call('apply_bundle',{...commit,token:pending.token,idempotencyKey:'room-stale'},true)
    assert.equal(fs.readFileSync(roomFile,'utf8'),original+' ')
    await call('propose_room',move,true)
    const current=await call('inspect_room',scope)
    const roomChange=await call('propose_room',{...move,roomRevision:current.roomRevision})
    const moved=await call('apply_bundle',{...commit,token:roomChange.token,idempotencyKey:'room'})
    assert.deepEqual((await call('inspect_room',scope)).nodes[0].position,move.position)
    await call('apply_bundle',{...commit,token:moved.undo.token,idempotencyKey:'room-undo'})
    assert.equal(fs.readFileSync(roomFile,'utf8'),original+' ')
    const character={...scope,roomRevision:current.roomRevision,manifest:cast.sha256,castProject:cast.projectId,
      castRevision:cast.revision,member:'probe',actor:'runner',replace:false,lod:'gameplay',license:'Synthetic MIT fixture for QA only'}
    await call('import_character',{...character,manifest:'0'.repeat(64)},true)
    await call('import_character',{...character,castRevision:'stale'},true)
    await call('import_character',{...character,replace:true},true)
    await call('import_character',{...character,actor:'7new'},true)
    const stale=await call('import_character',character)
    const amber=fs.readFileSync(files[1])
    fs.appendFileSync(files[1],' ')
    await call('apply_bundle',{...commit,token:stale.token,idempotencyKey:'stale-cast'},true)
    fs.writeFileSync(files[1],amber)
    assert.equal(fs.readFileSync(roomFile,'utf8'),original+' ')
    const actor=await call('import_character',character)
    assert.deepEqual(actor.change.inventory,{added:['glb-'+actor.change.model],removed:[]})
    assert.equal(actor.change.rig,'test')
    const accept={...commit,token:actor.token,idempotencyKey:'import-cast'}
    const added=await call('apply_bundle',accept)
    assert.deepEqual(await call('apply_bundle',accept),added)
    const roomActors=await call('inspect_room',scope)
    assert.equal(roomActors.actors[0].id,'runner')
    assert.equal(roomActors.actors[0].asset,'glb-'+actor.change.model)
    const replacement=await call('import_character',{...character,replace:true,lod:'crowd',roomRevision:added.roomRevision})
    assert.deepEqual(replacement.change.inventory,{added:['glb-'+replacement.change.model],removed:[]})
    const changed=await call('apply_bundle',{...commit,token:replacement.token,idempotencyKey:'replace-cast'})
    assert.deepEqual(changed.undo.change.inventory,{added:[],removed:['glb-'+replacement.change.model]})
    assert.deepEqual((await call('inspect_room',scope)).assets.map(a=>a.sha256),[actor.change.model,replacement.change.model])
    assert.equal((await call('inspect_room',scope)).actors[0].asset,'glb-'+replacement.change.model)
    await call('apply_bundle',{...commit,token:changed.undo.token,idempotencyKey:'restore-cast'})
    await call('apply_bundle',{...commit,token:added.undo.token,idempotencyKey:'undo-cast'})
    assert.equal(fs.readFileSync(roomFile,'utf8'),original+' ')
    console.log('PASS scoped synthetic cast import, stale file refusal, stable replacement and exact Room undo')
    console.log('PASS Room position edit, stale human edit preserved and exact inverse')
    console.log('PASS official client, stale write, exact rollback, stage 98, range checks, game validation and export',tools.length)
  }finally{await client.close()}
}
const log=fs.readFileSync(path.join(base,'tool-usage.jsonl'),'utf8')
assert.ok(!log.includes(root)&&!log.includes('stage-98'))
assert.ok(log.trim().split('\n').every(line=>JSON.parse(line).test))

const hub=await openHub({settings:path.join(base,'recent.json')})
const origin='http://127.0.0.1:'+hub.httpServer.address().port
async function request(action,data={}){
  const response=await fetch(origin+'/__workspace',{method:'POST',headers:{Origin:origin,'X-Maverick-Hub':'1','Content-Type':'application/json'},
    body:JSON.stringify({action,root,...data})})
  const value=await response.json()
  assert.ok(response.ok,value.error)
  return value
}
const attached=new Client({name:'attached',version:'0.19.0'},{versionNegotiation:{mode:'auto'}})
try{
  const {revision,root:canonical}=await request('inspect')
  const {session,url}=await request('open',{root:canonical,revision,trust:true})
  await attached.connect(new StdioClientTransport({command:process.execPath,args:['tools/mcp.mjs','--project',canonical,
    '--studio','--execute','--write','--hub',origin,'--session',session,'--test-receipts',base]}))
  const read=()=>attached.callTool({name:'maverick_ide.capabilities',arguments:{}})
  assert.ok(!(await read()).isError)
  if(!portable)await controlRoom(attached,url)
  const {active}=await request('list')
  await request('close',{session,confirmation:JSON.stringify(active.tabs)})
  assert.ok((await read()).isError)
  console.log('PASS attached MCP access revoked after hub close')
}finally{await closeResources(attached,hub)}

const evidence=fs.readFileSync(path.join(base,'tool-usage.jsonl'),'utf8').trim().split('\n').map(line=>JSON.parse(line))
const inventory=JSON.parse(fs.readFileSync('docs/mcp-inventory.json'))
const localOnly=new Set(['import_cinematic','playtest','control_room'].map(id=>'maverick_ide.'+id))
const expectedTools=inventory.tools.filter(tool=>!portable||!localOnly.has(tool.name))
for(const tool of expectedTools)assert.ok(evidence.some(e=>e.test&&e.id===tool.name&&e.success),tool.name)
console.log('PASS SDK client executed',expectedTools.length,'inventory tools')

const skills=fs.readFileSync(path.join(base,'skill-usage.jsonl'),'utf8').trim().split('\n').map(line=>JSON.parse(line))
const expectedSkills=inventory.skills.filter(skill=>!portable||skill.name!=='maverick_ide.skill.graybox-playtest')
assert.equal(skills.length,expectedSkills.length)
for(const skill of expectedSkills){
  const receipt=skills.find(item=>item.id===skill.name)
  assert.ok(receipt?.test&&receipt.success)
  assert.equal(receipt.sha256,skill.sha256)
  assert.equal(receipt.completedSteps,skill.uses.length)
}
console.log('PASS separate workflow execution receipts',skills.length)
} finally { temporary.dispose() }
