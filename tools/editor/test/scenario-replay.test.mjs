import {after as afterFixtures} from 'node:test'
import {temporaryScope} from '../../qa/temporary.mjs'
const testFixtures=temporaryScope()
afterFixtures(testFixtures.dispose)
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import * as runtime from '@morvillestudios/maverick'
import * as fixture from '../../qa/scenario-fixture.mjs'
import {runScenario} from '../scenario-runner.mjs'
import {scenarioService} from '../../scenario-service.cjs'

const scenario={entry:'stage-98',seed:42,values:{level:8,coins:12,item:'key',quest:true},
  actions:['spawn','battle','open-gate','despawn'],expected:{coins:14,gate:true,target:false}}

test('99 stages use paused Game input, engine diagnostics and dense checkpoint verification',()=>{
  assert.equal(fixture.contract.entries.length,99)
  let reference
  const good=runScenario(runtime,fixture,scenario,frames=>{reference=frames})
  assert.equal(good.mode,'Game.beginReplay')
  assert.equal(good.status,'completed')
  assert.equal(good.coverage.compared,4)
  assert.equal(good.coverage.finalCompared,true)
  assert.equal(good.last.phase,'contacts')
  assert.equal(good.diagnostics.costs[0].calls,4)
  const before=structuredClone(reference)
  const bad=runScenario(runtime,{...fixture,step(state,frame,dt,tick){
    fixture.step(state,frame,dt,tick)
    if(tick===1)state.coins--
    if(tick===2)state.coins++
  }},scenario,null,{reference})
  assert.equal(bad.status,'failed')
  assert.equal(bad.tick,2)
  assert.equal(bad.diagnostics.spans.at(-1).tick,2)
  assert.deepEqual(bad.coverage.mismatch.differences,[{path:'/coins',expected:14,actual:13}])
  assert.deepEqual(bad.state,good.state)
  assert.deepEqual(reference,before)
})

test('failed updates restore the last completed checkpoint, report engine phase and restart cleanly',()=>{
  const failed=runScenario(runtime,{...fixture,step(state,frame,dt,tick){
    fixture.step(state,frame,dt,tick)
    if(tick===1)throw Error('test failed update')
  }},scenario)
  assert.equal(failed.status,'failed')
  assert.equal(failed.tick,2)
  assert.equal(failed.last.consumed,true)
  assert.equal(failed.last.status,'interrupted')
  assert.equal(failed.last.phase,'behaviors')
  assert.equal(failed.diagnostics.costs[0].failures,1)
  assert.equal(failed.state.target,true)
  assert.equal(failed.state.won,false)
  assert.equal(failed.state.coins,12)
  assert.equal(runScenario(runtime,fixture,scenario).passed,true)
})

test('blocked input, unsupported controller layout and cancellation cannot pass',()=>{
  const blocked=runScenario(runtime,{...fixture,prepareReplay(game){
    const menu=new runtime.UIButton({id:'menu',label:'Menu',bounds:{x:0,y:0,width:20,height:10}})
    game.UI.add(menu)
    game.UI.pushModal([menu])
  }},scenario)
  assert.equal(blocked.status,'blocked')
  assert.equal(blocked.last.consumed,false)
  assert.equal(blocked.last.reason,'modal')
  assert.equal(blocked.log.length,0)
  const legacy=runScenario(runtime,{...fixture,inputFrame(){
    return {held:[],pressed:[],released:[],touches:[],axes:[.5]}
  }},scenario)
  assert.equal(legacy.status,'unsupported')
  assert.ok(legacy.last.unsupported.includes('legacy-axis-layout'))
  assert.equal(legacy.passed,false)
  const cancel=new AbortController()
  const cancelled=runScenario(runtime,{...fixture,step(){cancel.abort()}},scenario,null,{signal:cancel.signal})
  assert.equal(cancelled.status,'cancelled')
  assert.equal(cancelled.passed,false)
  assert.equal(runScenario(runtime,fixture,scenario).passed,true)
})

test('development worker bounds traces, honors cancellation and restores a named recording',async()=>{
  fs.mkdirSync('.artifacts',{recursive:true})
  const root=testFixtures.directory(path.resolve('.artifacts/replay-'))
  fs.mkdirSync(path.join(root,'tools'))
  fs.copyFileSync('tools/qa/scenario-fixture.mjs',path.join(root,'tools/playtest.mjs'))
  fs.writeFileSync(path.join(root,'maverick.project.json'),JSON.stringify({projectId:'training'}))
  const {projectId,version}=await scenarioService(root,{action:'list'})
  const scope={projectId,version}
  const request={...scope,action:'run',scenario:{...scenario,actions:Array(600).fill('right'),expected:{x:600}},trace:true}
  const abort=new AbortController()
  const pending=scenarioService(root,request,abort.signal)
  abort.abort()
  await assert.rejects(pending,{name:'AbortError'})
  const {result,trace}=await scenarioService(root,request)
  assert.equal(result.passed,true)
  assert.equal(result.coverage.compared,600)
  assert.equal(result.traceTruncated,true)
  assert.equal(result.diagnostics.spans.length,32)
  assert.equal(result.diagnostics.spans.at(-1).tick,600)
  assert.equal(trace.length,120)
  assert.equal(trace.at(-1).state.x,119)
  await scenarioService(root,{...scope,action:'save',scenario,approved:true,name:'gate'})
  const replay=await scenarioService(root,{...scope,action:'replay',name:'gate'})
  assert.equal(replay.result.coverage.status,'matched')
  assert.equal(replay.result.passed,true)
})
