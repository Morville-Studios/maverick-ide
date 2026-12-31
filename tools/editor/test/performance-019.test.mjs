import test from 'node:test'
import assert from 'node:assert/strict'
import {gameCapture} from '../../qa/performance-019-capture.mjs'

const info={cold:{first:100},data:{download:123}}
const frames=()=>Array.from({length:80},(_,i)=>[1000/120,4,7,80,2,i%2?0.3:0,i%2])

test('Signal Run timings align fixed steps with every drawing interval',()=>{
  const {steps,capture}=gameCapture('demo',info,frames(),true)
  assert.equal(steps,40)
  assert.equal(capture.cpuMs.length,80)
  assert.deepEqual(capture.cpuMs.slice(0,4),[0,0.3,0,0.3])
  assert.equal(capture.gpuMs.length,80)
  assert.equal(capture.peaks.memory,undefined)
})

test('disjoint GPU, missing CPU and invalid simulation samples cannot qualify a device',()=>{
  const rows=frames()
  rows[4][4]=null
  assert.equal(gameCapture('demo',info,rows,true).capture.gpuMs,undefined)
  rows[0][5]=1
  assert.throws(()=>gameCapture('demo',info,rows,true),/without an update/)
  const control=frames().map(a=>[...a.slice(0,5),0,0])
  assert.equal(gameCapture('control',info,control,false).capture.cpuMs,undefined)
  assert.throws(()=>gameCapture('demo',info,control,true),/fixed-step count/)
})
