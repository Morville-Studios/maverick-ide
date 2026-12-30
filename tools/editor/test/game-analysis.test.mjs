import {after as afterFixtures} from 'node:test'
import {temporaryScope} from '../../qa/temporary.mjs'
const testFixtures=temporaryScope()
afterFixtures(testFixtures.dispose)
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {analyzeGame} from '../../game-analysis.mjs'
import {workspace} from '../../workspace.mjs'
import plan from '../../qa/fixtures/benchmark-plan.mjs'

const bench='tools/qa/fixtures/benchmark-plan.mjs'
const run=(command,file,options={},signal)=>analyzeGame(process.cwd(),{command,file,...options},signal)
function fixture(){
  fs.mkdirSync('.artifacts',{recursive:true})
  const dir=testFixtures.directory('.artifacts/analysis-')
  return (name,data)=>{
    const file=dir+'/'+name
    fs.writeFileSync(file,typeof data==='string'?data:JSON.stringify(data),{flag:'wx'})
    return file
  }
}
test('installed maverick-check runs one scenario, enforces qualification and compares matching reports',async()=>{
  const write=fixture()
  const {result}=await run('benchmark',bench,{preset:'balanced-medium',scenario:'typical'})
  assert.equal(result.complete,false)
  assert.equal(result.provisional,true)
  assert.equal(result.draft,null)
  assert.equal(result.reports.length,1)
  const [report]=result.reports
  for(const metric of ['cpu','gpu','memory','startup','download','draws','triangles','frame50','frame95','frame99'])
    assert.ok(report.metrics[metric].value>0,metric)
  const before=write('before.json',{...report,limits:{cpu:2}})
  const limited=await run('limits',before)
  assert.equal(limited.ok,false)
  assert.match(limited.result.failures[0],/qualified runner required/)
  assert.equal((await run('limits',before,{qualified:true})).ok,true)
  const other=write('changed.json',{...report,build:'game-b',metrics:{...report.metrics,draws:{unit:'count',value:45}}})
  const changed=await run('compare',before,{other})
  assert.equal(changed.result.deltas.find(v=>v.metric==='draws').percent,50)
  const mixed=write('mixed.json',{...report,build:'game-b',engine:'1.1.0'})
  assert.equal((await run('compare',before,{other:mixed})).ok,false)
  await assert.rejects(run('compare',before,{other:write('unmatched.json',{...report,tickHz:30})}),/mismatch/)
})
test('independent presets produce provisional drafts and flag higher compatibility requirements',async()=>{
  const write=fixture()
  const options={preset:'performance-low',other:'quality-high',calibration:'v1',qualified:true}
  const {result,qualified,ok}=await run('presets',bench,options)
  assert.ok(ok&&qualified)
  assert.equal(result.draft.provisional,true)
  assert.equal(result.draft.ratings.minimum.cpu,'F')
  assert.equal(result.draft.ratings.recommended.graphics,'E')
  const before=write('before.json',result.evidence)
  assert.deepEqual((await run('draft',before)).result,result.draft)
  const after=structuredClone(result.evidence)
  for(const report of [...after.minimum,...after.recommended])report.build='game-b'
  after.minimum[0].resources.cpu.grade='E'
  const score=plan.calibration()
  score.samples.find(s=>s.resource==='cpu'&&s.grade==='E').cpuMs=Array(60).fill(12)
  after.profiles=[{label:'test PC',score}]
  const other=write('after.json',after)
  const {changes}=(await run('compatibility',before,{other})).result
  assert.deepEqual(changes.map(c=>[c.resource,c.from,c.to,c.tier]),[['cpu','F','E','minimum']])
  assert.deepEqual(changes[0].affected,['test PC'])
  await assert.rejects(run('compatibility',before,{other:write('bad.json',{...after,calibration:'v2'})}),/calibration/)
  after.minimum.pop()
  await assert.rejects(run('draft',write('missing.json',after)),/coverage/)
  await assert.rejects(run('presets',bench,{...options,other:options.preset}),/different minimum/)
})
test('incomplete timing evidence preserves missing data and cannot generate a grade',async()=>{
  const write=fixture()
  const file=write('incomplete.mjs',`
    import plan from '../../tools/qa/fixtures/benchmark-plan.mjs'
    export default {...plan,run(...args){
      const capture=plan.run(...args)
      delete capture.gpuMs
      return capture
    }}`)
  const {result,ok}=await run('presets',file,{preset:'performance-low',other:'quality-high',calibration:'v1'})
  assert.equal(ok,false)
  assert.equal(result.draft,null)
  const [report]=result.evidence.minimum
  assert.equal(report.metrics.gpu.value,null)
  assert.equal(report.resources.graphics.confidence,'unknown')
  assert.equal(report.outcome,'incomplete')
})
test('inspectScenery3D checks real mesh eligibility and audit suggests fixes without changing inputs',async()=>{
  const write=fixture()
  const file=write('scenery.mjs',`
    import {Group,Mesh,BoxGeometry,MeshBasicMaterial} from 'three'
    const group=new Group(),shape=new BoxGeometry(),material=new MeshBasicMaterial()
    group.add(new Mesh(shape,material),new Mesh(shape,material),new Mesh(shape,material))
    group.children[2].name='dynamic'
    export default group`)
  const {scenery}= (await run('scenery',file)).result
  assert.equal(scenery.groups[0].length,2)
  assert.equal(scenery.excluded.length,1)
  const [report]=(await run('benchmark',bench,{preset:'balanced'})).result.reports
  const audit=write('audit.json',{report,scenes:[{location:'forest',scenery,
    textures:[{contentKey:'tree',allocation:'a'},{contentKey:'tree',allocation:'b'}]}],
    sources:['runtime','adapter'].map(role=>({role,path:role+'.js',source:'requestAnimationFrame(loop)'}))})
  const bytes=fs.readFileSync(audit)
  const {findings}=(await run('audit',audit)).result
  assert.deepEqual(findings.map(f=>f.kind).sort(),['instancing','texture','timing'])
  assert.ok(findings.every(f=>f.recommendation))
  assert.equal(findings.find(f=>f.kind==='timing').location,'runtime.js:1')
  assert.deepEqual(fs.readFileSync(audit),bytes)
})
test('requires an open project grant, local paths and an installed matching version, supports cancellation',async()=>{
  const write=fixture()
  for(const file of ['../bench.mjs','node_modules/bench.mjs','/bench.mjs','C:/escaped.mjs','bench.json'])
    await assert.rejects(run('benchmark',file,{preset:'low'}),/project-relative/)
  const {run:dispatch}=workspace({})
  await assert.rejects(dispatch({action:'analysis',root:process.cwd(),options:{},trust:true}),/revoked/)
  const opts={command:'benchmark',file:bench,preset:'low'}
  const root=path.dirname(write('package.json',{dependencies:{'@morvillestudios/maverick':'1.1.0'}}))
  fs.mkdirSync(path.join(root,'node_modules/@morvillestudios/maverick'),{recursive:true})
  write('node_modules/@morvillestudios/maverick/package.json',{name:'@morvillestudios/maverick',version:'1.1.0'})
  await assert.rejects(analyzeGame(root,opts),/exact installed/)
  const cancel=new AbortController()
  const pending=run('benchmark',write('slow.mjs','await new Promise(r=>setTimeout(r,5000))'),{preset:'low'},cancel.signal)
  cancel.abort()
  await assert.rejects(pending,/cancelled/)
})
