// CF-IDE-02. Exercise the granted read and Room proposal without applying it.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import path from 'node:path'
import {starterRoom,validateRoom} from '@morvillestudios/maverick/production'
import {castGrant} from '../cast-grant.mjs'

assert.ok(process.argv[2],'Supply the reviewed v2 manifest.json')
const grant=castGrant(process.cwd(),path.resolve(process.argv[2]))
const {projectId,revision,sha256,entries}=grant.summary
assert.equal(sha256,'ec7669ef0013340d548b69249380d344e5de995695724ca7eca08ee77a6e4ffb')
const members=[...new Set(entries.map(e=>e.id))]
assert.equal(members.length,2)
let room=starterRoom()
for(const [i,member] of members.entries()){
  const actor='guest'+i
  for(const lod of ['cinematic','gameplay','crowd','rts']){
    const entry=entries.find(e=>e.id===member&&e.lod===lod)
    const proposal=await grant.preview({manifest:sha256,castProject:projectId,castRevision:revision,
      member,lod,actor,replace:lod!=='cinematic',license:'Private review only'},room)
    assert.equal(createHash('sha256').update(proposal.read()).digest('hex'),entry.sha256)
    room=JSON.parse(JSON.stringify(room))
    validateRoom(room)
    assert.equal(room.actors.find(a=>a.id===actor).asset,'glb-'+entry.sha256)
    console.log('PASS',actor,lod,entry.bytes,'bytes')
  }
}
