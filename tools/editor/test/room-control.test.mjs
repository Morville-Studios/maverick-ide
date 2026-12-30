import {after as afterFixtures} from 'node:test'
import {temporaryScope} from '../../qa/temporary.mjs'
const testFixtures=temporaryScope()
afterFixtures(testFixtures.dispose)
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {randomUUID,createHash} from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import {roomControl} from '../../room-control.mjs'

function fixture(){
  fs.mkdirSync('.artifacts',{recursive:true})
  const root=testFixtures.directory(path.resolve('.artifacts/share-'))
  fs.mkdirSync(path.join(root,'public'))
  const file=path.join(root,'public/room.json')
  fs.writeFileSync(file,'{}')
  const roomRevision=createHash('sha256').update('{}').digest('hex')
  const tab=randomUUID(),control=roomControl(root)
  const poll=ack=>control.poll({action:'poll',tab,ack})
  const share=()=>control.poll({action:'share',tab})
  const step=signal=>control.request({command:'step',roomRevision},signal)
  return {file,tab,control,poll,share,step,roomRevision}
}

test('Room grants require explicit sharing and do not deliver a step twice',async()=>{
  const {control,share,step,poll,roomRevision}=fixture()
  assert.throws(()=>step(),/Enable/)
  share()
  assert.throws(()=>control.poll({action:'share',tab:randomUUID()}),/Another/)
  assert.throws(()=>control.request({command:'save',roomRevision}),/Invalid/)
  const pending=step()
  assert.throws(()=>step(),/concurrent/)
  const {id}=poll()
  assert.ok(id)
  assert.deepEqual(poll(),{})
  poll({id,revision:roomRevision,tick:1,running:false,actors:0,nodes:1})
  assert.equal((await pending).tick,1)
  control.close()
  assert.throws(()=>poll(),/Invalid/)
})

test('Cancellation and revocation discard pending commands and stale Room reports',async()=>{
  const {file,share,control,step,poll,roomRevision}=fixture()
  share()
  const cancel=new AbortController()
  const first=step(cancel.signal)
  cancel.abort()
  await assert.rejects(first,/cancelled/)
  assert.deepEqual(poll(),{})
  const second=step()
  const {id}=poll()
  fs.appendFileSync(file,' ')
  poll({id,revision:roomRevision,tick:1,running:false,actors:0,nodes:1})
  await assert.rejects(second,/changed/)
  assert.throws(()=>step(),/changed/)
  fs.writeFileSync(file,'{}')
  const third=step()
  control.close()
  await assert.rejects(third,/revoked/)
})
