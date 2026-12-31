import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {starterRoom,validateRoom} from '@morvillestudios/maverick/production'
import {temporaryScope} from '../../qa/temporary.mjs'
import {devicePack} from '../../qa/device-pack.mjs'
import {castGrant} from '../../cast-grant.mjs'

test('single-tier cast selection preserves project, revision, tier and file checks',async t=>{
  const scope=temporaryScope()
  t.after(scope.dispose)
  fs.mkdirSync('.artifacts',{recursive:true})
  const dir=scope.directory(path.resolve('.artifacts/single-tier-'))
  const model=path.join(dir,'azure.glb')
  fs.copyFileSync(new URL('../../qa/fixtures/room/azure.glb',import.meta.url),model)
  const {pack}=devicePack(dir,[model])
  const data=JSON.parse(fs.readFileSync(pack))
  const select=()=>{
    fs.writeFileSync(pack,JSON.stringify(data))
    const grant=castGrant(process.cwd(),pack)
    return (args={},room=starterRoom())=>grant.preview({
      manifest:grant.summary.sha256,castProject:data.projectId,castRevision:data.revision,
      member:'probe',lod:'cinematic',actor:'guest',replace:false,...args
    },room)
  }
  data.entries[0].lod='cinematic'
  delete data.deviceProfile
  await assert.rejects(select()(),/Incomplete device/)
  delete data.characters
  const preview=select()
  for(const input of [{castProject:'other'},{castRevision:'stale'},{lod:'rts'},{member:'other'}])
    await assert.rejects(preview(input),/Unexpected character build|Invalid cast member/)
  const room=starterRoom()
  const {change,read}=await preview({},room)
  assert.equal(change.model,data.entries[0].sha256)
  assert.deepEqual(read(),fs.readFileSync(model))
  assert.deepEqual(change.materials,[])
  validateRoom(JSON.parse(JSON.stringify(room)))
  fs.appendFileSync(model,'changed')
  assert.throws(read,/Character file changed/)
  fs.appendFileSync(pack,' ')
  assert.throws(read,/manifest changed/)
})

test('manual multi-tier exports require an unambiguous member and requested tier',async t=>{
  const scope=temporaryScope()
  t.after(scope.dispose)
  fs.mkdirSync('.artifacts',{recursive:true})
  const dir=scope.directory(path.resolve('.artifacts/manual-tier-'))
  const files=['azure.glb','amber.glb'].map(name=>{
    const target=path.join(dir,name)
    fs.copyFileSync(new URL('../../qa/fixtures/room/'+name,import.meta.url),target)
    return target
  })
  const {pack,entries}=devicePack(dir,files)
  const data=JSON.parse(fs.readFileSync(pack))
  delete data.characters
  delete data.deviceProfile
  function preview(lod){
    fs.writeFileSync(pack,JSON.stringify(data))
    const grant=castGrant(process.cwd(),pack)
    return grant.preview({manifest:grant.summary.sha256,castProject:data.projectId,castRevision:data.revision,
      member:'probe',lod,actor:'guest',replace:false},starterRoom())
  }
  for(const entry of entries)assert.equal((await preview(entry.lod)).change.model,entry.sha256)
  data.entries.push(entries[0])
  await assert.rejects(preview(entries[0].lod),/Invalid cast member/)
})
