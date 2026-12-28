import test from 'node:test'
import assert from 'node:assert/strict'
import {releaseUnused} from '../room-portraits.mjs'

test('portrait cache keeps undo and redo textures and releases abandoned loads exactly once',()=>{
  const cache=Object.create(null),released=[]
  const bind=id=>new Map([['player',{portrait:[id]}]])
  const collect=(...history)=>releaseUnused(cache,history,ids=>ids)
  for(const id of ['undo','live','redo','failed'])cache[id]={dispose:()=>released.push(id)}
  collect(bind('live'),bind('undo'),bind('redo'))
  assert.deepEqual(released,['failed'])
  for(let i=0;i<100;i++){
    cache[i]={dispose:()=>released.push(i)}
    collect(bind('live'))
    assert.deepEqual(Object.keys(cache),['live'])
  }
  collect()
  collect()
  assert.equal(new Set(released).size,104)
  assert.equal(released.length,104)
})
