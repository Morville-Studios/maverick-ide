import {after as afterFixtures} from 'node:test'
import {temporaryScope} from '../../qa/temporary.mjs'
const testFixtures=temporaryScope()
afterFixtures(testFixtures.dispose)
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {cinematicGrant} from '../../cinematic-grant.mjs'
import {assets,fingerprint} from '../../creation-records.cjs'

// Metadata and file preconditions only. The SDK journey checks actual WebM playback.
function fixture(){
  fs.mkdirSync('.artifacts',{recursive:true})
  const root=testFixtures.directory(path.resolve('.artifacts/handoff-'))
  const source=path.join(root,'delivery.json')
  const video=Buffer.concat([Buffer.from('1a45dfa3','hex'),Buffer.from('webm'),Buffer.alloc(16)])
  fs.writeFileSync(path.join(root,'sample.webm'),video)
  const artifact={schemaVersion:1,kind:'cinematic',ownerProduct:'Cinemo',artifactId:'test',sourceProject:'test',
    revision:'r1',approval:{status:'approved',evidence:'qa-only'},license:'Fixture only',engine:'1.3.1',
    createdAt:new Date().toISOString(),files:{video:{file:'sample.webm',bytes:video.length,sha256:createHash('sha256').update(video).digest('hex')}}}
  function open(){
    fs.writeFileSync(source,JSON.stringify(artifact))
    const service=cinematicGrant(root,source)
    const request={projectId:'fixture',revision:'demo',manifest:service.summary.manifest,artifactId:'test',sourceRevision:'r1',id:'intro',trigger:'opening'}
    return {service,request}
  }
  return {root,artifact,open,source}
}

test('cinematic grants reject candidates, wrong engines and external media paths',()=>{
  const {artifact,open}=fixture()
  artifact.approval.status='candidate'
  assert.throws(open,/approved/)
  artifact.approval.status='approved'
  artifact.engine='1.0.0'
  assert.throws(open,/matching engine/)
  artifact.engine='1.3.1'
  artifact.files.video.file='../sample.webm'
  assert.throws(open,/local WebM/)
})

test('MP4 grant checks brand slots, length, extension and byte-exact rollback',()=>{
  const {root,artifact,open}=fixture()
  const file='strike.mp4'
  const bytes=Buffer.from('0000001c6674797069736f6d0000020069736f6d617663316d703431','hex')
  function preview(data){
    fs.writeFileSync(path.join(root,file),data)
    artifact.files.video={file,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')}
    const {service,request}=open()
    return {service,request,plan:service.preview(request)}
  }
  const badVersion=Buffer.from(bytes)
  badVersion.write('mp41',12)
  badVersion.write('avc1',24)
  assert.throws(()=>preview(badVersion),/header/)
  assert.throws(()=>preview(bytes.subarray(0,24)),/header/)
  assert.throws(()=>preview(fs.readFileSync(path.join(root,'sample.webm'))),/header/)
  const {service,request,plan}=preview(bytes)
  assert.equal(plan.cue.files.video,'video.mp4')
  const {undo}=service.apply({...request,approved:true,token:plan.token})
  const target=path.join(root,'public/cinematics/intro/video.mp4')
  assert.deepEqual(fs.readFileSync(target),bytes)
  fs.writeFileSync(path.join(root,'maverick.project.json'),JSON.stringify({resources:[]}))
  const [item]=assets(root)
  assert.equal(item.key,'cinematic:intro:video')
  assert.equal(item.required,true)
  assert.equal(fingerprint(root,item.key).sha256,artifact.files.video.sha256)
  service.apply({...request,approved:true,token:undo.token})
  assert.equal(fs.existsSync(target),false)
  assert.deepEqual(assets(root),[])
})

test('cinematic import and undo protect source revision, target files and later human work',()=>{
  const {root,source,open}=fixture()
  const {service,request}=open()
  const proposal=service.preview(request)
  const apply=({token})=>service.apply({...request,token,approved:true})
  fs.appendFileSync(source,' ')
  assert.throws(()=>apply(proposal),/changed/)
  const target=path.join(root,proposal.file)
  assert.equal(fs.existsSync(target),false)
  open()
  const another=service.preview(request)
  const {undo}=apply(another)
  const edited=path.join(path.dirname(target),'notes.txt')
  fs.writeFileSync(edited,'human edits')
  assert.throws(()=>apply(undo),/changed/)
  assert.equal(fs.readFileSync(edited,'utf8'),'human edits')
  assert.ok(fs.existsSync(target))
  assert.throws(()=>service.preview(request),/already in use/)
})
