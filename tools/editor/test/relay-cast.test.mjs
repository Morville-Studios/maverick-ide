import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {createHash} from 'node:crypto'
import {stageRelayCast,relayMotion} from '../../qa/relay-cast.mjs'

test('Signal Run selects complete Actions poses and preserves conventional clip names',()=>{
  const motion=(...names)=>relayMotion({clips:names.map(name=>({name}))})
  assert.deepEqual(motion('crouch','crouchWalk','sprint'),{idle:'crouch',walk:'crouchWalk',run:'sprint'})
  assert.deepEqual(motion('crouchWalk','Idle','WALK','Run','Jump','sprint'),{idle:'Idle',walk:'WALK',run:'Run',jump:'Jump'})
  assert.deepEqual(motion('crouch','fallBack'),{})
})

const digest=data=>createHash('sha256').update(data).digest('hex')
test('Signal Run pins its two gameplay models and optional lead crowd tier before opening Studio',async t=>{
  const dir=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'relay-cast-')))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  const file=path.join(dir,'manifest.json')
  const entries=['azure','amber'].map(id=>{
    const bytes=fs.readFileSync(new URL('../../qa/fixtures/room/'+id+'.glb',import.meta.url))
    fs.writeFileSync(path.join(dir,id+'.glb'),bytes)
    return {id,lod:'gameplay',file:id+'.glb',bytes:bytes.length,sha256:digest(bytes),
      rigProfile:'test',rigVersion:1,clips:[{name:'idle',duration:1},{name:'walk',duration:1}]}
  })
  function save(items){
    const raw=JSON.stringify({format:'avatarium.glb-build',formatVersion:1,projectId:'relay',revision:'r1',entries:items})
    fs.writeFileSync(file,raw)
    return digest(raw)
  }
  const stage=hash=>stageRelayCast(process.cwd(),dir,file,hash)
  const first=save(entries)
  const snapshot=await stage(first)
  assert.deepEqual(snapshot.actors,entries)
  assert.equal(snapshot.crowd,undefined)
  assert.notEqual(snapshot.manifest,file)
  fs.copyFileSync(path.join(dir,'amber.glb'),path.join(dir,'far.glb'))
  const crowd={...entries[1],id:'azure',file:'far.glb',lod:'crowd'}
  const second=save([...entries,crowd])
  await assert.rejects(stage(first),/digest mismatch/)
  assert.deepEqual((await stage(second)).crowd,crowd)
  await assert.rejects(stage(save(entries.slice(0,1))),/two distinct/)
  await assert.rejects(stage(save([entries[0],{...entries[1],file:'../amber.glb'}])),/Invalid cast member/)
  const bytes=fs.readFileSync(path.join(dir,'amber.glb'))
  bytes[0]^=1
  fs.writeFileSync(path.join(dir,'amber.glb'),bytes)
  await assert.rejects(stage(save(entries)),/digest mismatch/)
  assert.equal(digest(fs.readFileSync(path.join(path.dirname(snapshot.manifest),'amber.glb'))),entries[1].sha256)
})
