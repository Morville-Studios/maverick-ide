// Local consumer verification. Supply a trusted installed Cat Fighters checkout.
// Only temporary copies are granted writes. Run from the IDE root.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/client'
import {StdioClientTransport} from '@modelcontextprotocol/client/stdio'
import {temporaryScope} from './temporary.mjs'
import {copyCatGame} from './cat-cast-fixture.mjs'

const sha=data=>createHash('sha256').update(data).digest('hex')
const source=fs.realpathSync(process.argv[2])
const temporary=temporaryScope()
fs.mkdirSync('.artifacts',{recursive:true})
const base=temporary.directory(path.resolve('.artifacts/cat-cast-'))
const root=path.join(base,'game')
const output=path.join(base,'out')
const read=name=>fs.readFileSync(path.join(root,name))
const file='public/room.json'
const manifests={
  'lagoon-v3':'06b8df376dd35ccc15b27ce327e15373be2c487f45d19b0e6cecf885504e8e07',
  v2:'ec7669ef0013340d548b69249380d344e5de995695724ca7eca08ee77a6e4ffb'
}
try{
  copyCatGame(source,root)
  fs.mkdirSync(output)
  const original=read(file)
  const room=JSON.parse(original)
  const tiers=JSON.parse(read('src/game/tiers.json'))
  const hashes=Object.values(tiers).flatMap(Object.values).sort()
  assert.equal(hashes.length,8)
  assert.equal(room.actors.length,2)
  assert.deepEqual(room.assets.map(a=>a.sha256).sort(),hashes)
  assert.equal(sha(original),'487d8ba8acfb05526dacc316b5661bf7677e470120e9a8c72225f8e0525d31cb')
  console.log('Room',sha(original),'game engine',JSON.parse(read('node_modules/@morvillestudios/maverick/package.json')).version)
  for(const [delivery,actor] of [['lagoon-v3','701e26e0-772a-4b4d-9a4a-f9146b2ab92c-1'],['v2','edf946b6-df26-47c1-ae77-a236285f804a-1']]){
    const manifest=path.join(root,'deliveries',delivery,'build','manifest.json')
    const client=new Client({name:'cat-cast',version:'0.19.0'},{versionNegotiation:{mode:'auto'}})
    try{
      await client.connect(new StdioClientTransport({command:process.execPath,args:['tools/mcp.mjs','--project',root,
        '--write','--execute','--cast',manifest,'--test-receipts',base,'--output',output]}))
      const call=async(key,args={})=>{
        const result=await client.callTool({name:'maverick_ide.'+key,arguments:args},{timeout:120000})
        if(result.isError)throw Error(result.content[0].text)
        return result.structuredContent
      }
      const {projectId,revision,cast}=await call('capabilities')
      assert.equal(cast.sha256,manifests[delivery])
      const scope={projectId,revision}
      const {roomRevision}=await call('inspect_room',scope)
      assert.equal(roomRevision,sha(original))
      const member=actor.slice(0,-2)
      const input={...scope,roomRevision,manifest:cast.sha256,castProject:cast.projectId,castRevision:cast.revision,
        member,actor,lod:'crowd',replace:true,license:'Private review only'}
      const propose=changes=>call('import_character',{...input,...changes})
      const approved={...scope,approved:true,correlationId:'cat-'+delivery}
      const apply=({token},key)=>call('apply_bundle',{...approved,token,idempotencyKey:delivery+'-'+key})
      await assert.rejects(propose({actor:'missing'}),/existing actor/)
      await assert.rejects(propose({replace:false}),/existing actor|slug/)
      await assert.rejects(propose({actor:'9bad',replace:false}),/slug/)
      await assert.rejects(propose({roomRevision:'0'.repeat(64)}),/current Room/)
      await assert.rejects(propose({manifest:'0'.repeat(64)}),/manifest/)
      const stale=await propose()
      const proposal=await propose()
      const unchanged={added:[],removed:[]}
      assert.deepEqual(proposal.change.inventory,unchanged)
      const expected=JSON.parse(original)
      const target=expected.actors.find(a=>a.id===actor)
      assert.equal(target.asset,'glb-'+tiers[member].gameplay)
      target.asset='glb-'+tiers[member].crowd
      assert.deepEqual(proposal.change.to,target)
      assert.equal(proposal.sha256,sha(JSON.stringify(expected,null,2)+'\n'))
      assert.deepEqual(read(file),original)
      const applied=await apply(proposal,'apply')
      assert.equal(applied.roomRevision,proposal.sha256)
      assert.deepEqual(applied.undo.change.inventory,unchanged)
      assert.equal(sha(read(file)),proposal.sha256)
      await assert.rejects(apply(stale,'stale'),/changed after review/)
      const restored=await apply(applied.undo,'undo')
      assert.deepEqual(read(file),original)
      const redone=await apply(restored.undo,'redo')
      assert.equal(sha(read(file)),proposal.sha256)
      await apply(redone.undo,'restore')
      assert.deepEqual(read(file),original)
      assert.equal((await call('capabilities')).revision,revision)
      console.log('PASS',delivery,proposal.sha256,'eight retained, exact apply/undo/redo/restore, stale and invalid refused')
      if(delivery==='v2'){
        // A disposable static guest shares Celia's approved gameplay model.
        const guest={actor:'cast-guest',lod:'gameplay',replace:false}
        const shared=await apply(await propose(guest),'guest')
        const staged=JSON.parse(read(file))
        assert.equal(staged.actors.filter(a=>a.asset==='glb-'+tiers[member].gameplay).length,2)
        await assert.rejects(propose({...guest,roomRevision:shared.roomRevision}),/existing actor/)
        const swap=await propose({roomRevision:shared.roomRevision})
        assert.deepEqual(swap.change.inventory,unchanged)
        const swapped=await apply(swap,'shared')
        assert.equal(swapped.roomRevision,swap.sha256)
        const next=JSON.parse(read(file))
        assert.deepEqual(next.assets,room.assets)
        assert.equal(next.actors.find(a=>a.id===guest.actor).asset,'glb-'+tiers[member].gameplay)
        await apply(swapped.undo,'shared-undo')
        await apply(shared.undo,'guest-undo')
        assert.deepEqual(read(file),original)
        console.log('PASS shared gameplay asset, duplicate guest refusal and exact restoration')
        // Cat Fighters requires gameplay on disk. Export only the restored state.
        const archive=await call('export_build',{...approved,idempotencyKey:'cat-export'})
        assert.equal(sha(fs.readFileSync(path.join(output,archive.file))),archive.sha256)
        for(const hash of hashes)for(const dir of ['.maverick-room','dist'])
          assert.equal(sha(read(dir+'/models/'+hash+'.glb')),hash)
        console.log('PASS standalone build',archive.bytes,'bytes, eight model digests intact')
      }
    }finally{await client.close()}
  }
  execFileSync(process.execPath,['tools/qa.js','--web'],{cwd:root,windowsHide:true,stdio:'inherit'})
  const receipt=JSON.parse(read('qa/web.json'))
  assert.equal(receipt.externalRequests,0)
  assert.equal(receipt.rematch,true)
  assert.equal(receipt.qaHooks,false)
  assert.deepEqual(receipt.errors,[])
  assert.deepEqual(fs.readdirSync(path.join(root,'.artifacts')).filter(name=>name.startsWith('edge-')),[])
  console.log('PASS independent production playback, two fighters, KO and rematch')
}finally{temporary.dispose()}
