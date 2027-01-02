import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {tracePad,validatePad} from '../../playtest.mjs'

test('playtest keeps keyboard calls and bounds synthetic standard-pad traces before building',()=>{
  const held={frames:60,buttons:[2,15],axes:[-1,0,1,0]}
  const lost={frames:1,buttons:[],connected:false}
  validatePad(['Enter'])
  validatePad([],Array(6).fill(held))
  validatePad([],[held,lost])
  assert.throws(()=>validatePad(['Enter'],[held]))
  for(const trace of [[],Array(65).fill(lost),[...Array(6).fill(held),lost],
    ...[{frames:0},{frames:61},{frames:1.25},{buttons:[-1]},{buttons:[17]},{buttons:[10,10]},
      {axes:[0,0,0]},{axes:[0,0,2,0]},{axes:[NaN,0,0,0]},{connected:false},
      {buttons:[],connected:false}].map(override=>[{...held,...override}])])
    assert.throws(()=>validatePad([],trace))
})

test('page trace keeps simultaneous controls for the requested frames, disconnects and reconnects neutral',async()=>{
  const seen=[],navigator={}
  const samples=[{frames:2,buttons:[2,15],axes:[.5,0,-1,0]},
    {frames:1,buttons:[],connected:false},{frames:1,buttons:[]}]
  const reads=await runInNewContext('('+tracePad.toString()+')(samples)',{
    samples,navigator,performance:{now:()=>1},
    requestAnimationFrame:resolve=>{
      const pad=navigator.getGamepads()[0]
      seen.push(pad?[pad.mapping,pad.axes[0],pad.buttons[2].pressed,pad.buttons[15].value]:null)
      resolve()
    }
  })
  assert.deepEqual(seen,[null,['standard',.5,true,1],['standard',.5,true,1],null,['standard',0,false,0]])
  assert.equal(reads,seen.length)
})
