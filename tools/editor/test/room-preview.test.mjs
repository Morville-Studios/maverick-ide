import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as engine from '@morvillestudios/maverick/production'
import {budgetInspector,facialInspector} from '../room-preview.mjs'

test('Room actors share one model and preserve distinct poses through a 600-tick replay',async()=>{
  const bytes=Uint8Array.from(await readFile(new URL('../../qa/fixtures/room/amber.glb',import.meta.url))).buffer
  const sha256=await engine.assetHash(bytes),asset='glb-'+sha256
  const room=engine.starterRoom()
  room.assets=[{id:asset,bytes:bytes.byteLength,sha256}]
  room.actors=[
    {id:'lead',asset,position:[-2,0,0],control:'player',character:{priority:'interactive',bounds:{radius:.3,height:1.75}}},
    {id:'standby',asset,position:[2,0,0],control:'static'}
  ]
  const calls=[]
  const view={loadGLB(id){calls.push('load '+id);return {id,clips:[]}},unloadGLB(id){calls.push('release '+id)}}
  const bundle=await engine.prepareRoom(view,room,async digest=>{assert.equal(digest,sha256);return bytes})
  assert.equal(bundle.loaded.size,1)
  bundle.release()
  assert.deepEqual(calls,['load '+asset,'release '+asset])
  const live=engine.createRoomSimulation(room),restored=engine.createRoomSimulation(room)
  for(let i=0;i<10;i++)live.step({x:1,jump:i===9})
  const checkpoint=JSON.parse(JSON.stringify(live.snapshot()))
  assert.ok(restored.validateSnapshot(checkpoint))
  restored.restore(checkpoint)
  const before=restored.snapshot()
  assert.throws(()=>restored.restore({...checkpoint,version:999}))
  assert.deepEqual(restored.snapshot(),before)
  for(let i=0;i<600;i++){
    const input={x:i%120<60?-1:1,jump:i%60===0}
    live.step(input)
    restored.step(input)
    assert.deepEqual(restored.frame(),live.frame(),'frame '+live.tick)
  }
  assert.deepEqual(restored.snapshot(),live.snapshot())
  const [lead,standby]=restored.frame().actors
  assert.notDeepEqual(lead.position,standby.position)
  const grid=engine.createRoomSimulation({...engine.starterRoom(),landscape:[{x:0,y:0,z:0,color:0xffffff}]})
  assert.throws(()=>grid.snapshot())
})

test('Room preview budgets cap workers and keep telemetry separate from simulation',async()=>{
  const fields={'budget-panel':{hidden:true},'budget-file':{},'budget-report':{}}
  budgetInspector(id=>fields[id])
  assert.equal(fields['budget-panel'].hidden,false)
  const profile={mode:'pc',backend:'webgl2',width:1280,height:720,hz:60}
  const score=engine.gradeDevice(profile,[])
  const requirements={version:1,profiles:[{profile,minimum:{cpu:'F',graphics:'F',memory:'F'}}]}
  const level={workers:4,optionalMs:1,accelerated:true,shadows:1,viewDistance:8,draws:60,assetTier:'crowd',residentBytes:1024}
  const plan={levels:{performance:level,balanced:level,quality:level},acceleratorAvailable:false,maxWorkers:2}
  const observations=[{hz:60,intervalMs:17}]
  async function inspect(){
    await fields['budget-file'].onchange({target:{files:[new Blob([JSON.stringify({score,requirements,plan,observations})])]}})
    return fields['budget-report'].textContent
  }
  const advice=JSON.parse(await inspect())
  assert.equal(advice.current.workers,2)
  assert.equal(advice.current.accelerated,false)
  assert.equal(advice.frames,1)
  observations[0].hz=90
  assert.match(await inspect(),/cadence/)
})

test('Studio samples scoped jaw motion on teeth, reports diagnostics and leaves the other actor alone',t=>{
  const option=globalThis.Option
  globalThis.Option=class {constructor(name,value){this.name=name;this.value=value}}
  t.after(()=>{if(option)globalThis.Option=option;else delete globalThis.Option})
  const fields={}
  function $(id){
    return fields[id]??={replaceChildren(...items){this.length=items.length;this.value=items[0]?.value},
      add(item){if(!this.length)this.value=item.value;this.length++}}
  }
  const info={id:'hero',meshes:['skin','teeth'].map(name=>({name,morphs:['jaw']}))}
  const actor={id:'one',asset:info.id},other={id:'two',asset:info.id}
  const view={readMorphs(id){assert.equal(id,'one');return [{mesh:0,meshName:'skin',target:'jaw'},{mesh:1,meshName:'teeth',target:'jaw'}]}}
  const panel=facialInspector({$,view,engine,draw(){},status:error=>assert.fail(error)})
  panel.select(actor,info)
  $('face-mesh').value='1'
  $('face-mesh').onchange()
  $('face-keys').value='[{"frame":0,"weight":0},{"frame":10,"weight":1}]'
  $('face-start').onclick()
  const frame={actors:[actor,other]}
  panel.apply(frame,5)
  const [binding]=frame.actors[0].meshMorphs
  assert.equal(binding.meshName,'teeth')
  assert.equal(binding.weight,.5)
  assert.equal(frame.actors[1].meshMorphs,undefined)
  assert.equal(frame.actors[0].inspectMorphs,true)
  panel.inspect()
  assert.match($('face-report').textContent,/teeth/)
  assert.doesNotMatch($('face-report').textContent,/skin/)
  panel.select(other,info)
  panel.apply(frame,7)
  assert.equal(frame.actors[1].meshMorphs,undefined)
})
