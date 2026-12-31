import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as engine from '@morvillestudios/maverick/production'
import {budgetInspector,facialInspector,poseSampler} from '../room-preview.mjs'

test('intermediate inspection retains the full scene and never reads a stale pose',()=>{
  const actor={id:'a'},other={id:'b'},next={...actor,seconds:1}
  const frame={actors:[actor,other],nodes:[{id:'prop'}]}
  for(const version of ['1.3.0','1.3.1','1.3.10',undefined,'1.3.1-rc']){
    let status='ready',reads=0
    const sample=poseSampler({
      render(scene,options){
        assert.deepEqual(scene.actors,[next,other])
        assert.equal(scene.nodes,frame.nodes)
        assert.deepEqual(options,['1.3.1','1.3.10'].includes(version)?{evaluateOnly:true}:undefined)
        return {status}
      },
      readPose(id){reads++;return id}
    },frame,actor,version)
    assert.equal(sample(next),'a')
    for(status of ['suspended','lost','disposed'])assert.throws(()=>sample(next),/Pose unavailable/)
    assert.equal(reads,1)
    assert.equal(frame.actors[0],actor)
  }
})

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
  const painted={...engine.starterRoom(),landscape:[{x:0,y:0,z:0,color:0xffffff}]}
  const grid=engine.createRoomSimulation(painted)
  grid.step({x:1})
  const saved=JSON.parse(JSON.stringify(grid.snapshot()))
  assert.ok(saved.terrain)
  const copy=engine.createRoomSimulation(painted)
  copy.restore(saved)
  assert.deepEqual(copy.snapshot(),saved)
  assert.throws(()=>copy.restore({...saved,terrain:undefined}))
  assert.deepEqual(copy.snapshot(),saved)
  assert.equal(engine.createRoomSimulation(engine.starterRoom()).validateSnapshot(saved),false)
})

test('painted traffic preserves the waiting actor and its reservation owner for 600 ticks',()=>{
  const scene={...engine.starterRoom(),bounds:[-4,-.5,4,1.5],
    assets:[{id:'unit',bytes:1,sha256:'1'.repeat(64)}],
    actors:[-3,3].map(x=>({id:x<0?'west':'east',asset:'unit',position:[x,0,0],
      control:'patrol',route:[[-x,0,0]]})),
    landscape:[{x:0,y:0,z:0}],
    nodes:[-3,-1,0,1,2,3].map((x,i)=>({id:'divider'+i,shape:'box',
      position:[x,.5,1],scale:[1,1,1],solid:true}))}
  const start=actorCollisions=>engine.createRoomSimulation(scene,undefined,{actorCollisions})
  const live=start(true)
  for(let tick=0;tick<300;tick++){
    live.step()
    const agents=live.snapshot().terrain.agents
    if(agents.some(a=>a.traffic.request)&&agents.some(a=>a.target))break
  }
  const mark=JSON.parse(JSON.stringify(live.snapshot()))
  assert.ok(mark.terrain.agents.some(a=>a.traffic.request))
  assert.ok(mark.terrain.agents.some(a=>a.target))
  const wrong=start(false),before=wrong.snapshot()
  assert.throws(()=>wrong.restore(mark))
  assert.deepEqual(wrong.snapshot(),before)
  const resumed=start(true)
  resumed.restore(mark)
  for(let i=0;i<600;i++){
    live.step()
    resumed.step()
    assert.deepEqual(resumed.snapshot(),live.snapshot(),'traffic tick '+live.tick)
  }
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
