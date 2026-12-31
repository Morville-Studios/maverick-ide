// Re-analyze private captures with the current published package. No browser,
// imports from a game project, new measurements or hardware qualification.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {benchmarkGame} from '@morvillestudios/maverick/analysis'
import {gameCapture} from './performance-019-capture.mjs'

const directory=process.argv[2]
assert.ok(directory,'Pass the evidence directory from a matrix run')
const presets=['performance','balanced','quality'].flatMap(
  p=>['low','medium','high'].map(r=>p+'-'+r))
let environment,frames=0,rounds=0,steps=0
for(const id of ['control',...presets]){
  const row=JSON.parse(fs.readFileSync(path.join(directory,id+'.json')))
  const timed=id!=='control'
  environment??=row.env
  assert.deepEqual(row.env,environment)
  assert.equal(row.preset,timed?id:'quality-high')
  const {env,info,preset,samples,report}=row
  const {capture,steps:count}=gameCapture(id,info,samples,timed)
  assert.equal(count,row.steps)
  const {width,height}=info.data
  const scenario=preset==='quality-high'?'extended':'typical'
  const plan={engine:'1.1.0',build:timed?env.probeDigest:env.build,assets:env.assets,
    fixture:'actions-13',profile:{mode:'pc',backend:'webgl2',width,height,hz:60},
    seed:1,tickHz:60,limits:{},run:()=>capture}
  const current=await benchmarkGame(plan,preset,scenario,false)
  assert.deepEqual(current,report,id+' report differs')
  assert.ok(current.reports[0].durationMs>=(scenario==='extended'?60000:10000))
  assert.equal(current.complete,false)
  assert.equal(current.draft,null)
  assert.ok(row.rounds>0&&row.heaps.length===row.rounds+1)
  for(const [field,key] of [['js','usedSize'],['backing','backingStorageSize']]){
    assert.equal(row.memory[field],Math.max(...row.heaps.map(h=>h[key]))-row.baseline[key])
  }
  if(timed){
    frames+=samples.length
    rounds+=row.rounds
    steps+=count
  }
}
console.log('PASS matched control and nine reports. Timed totals', {frames,rounds,steps})
