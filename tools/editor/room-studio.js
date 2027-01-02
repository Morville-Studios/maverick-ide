import {shareSimulation} from './room-sharing.js'
import {inspectMesh} from './mesh-clearance.mjs'
import {budgetInspector,facialInspector,poseSampler} from './room-preview.mjs'
import * as cinematic from '@morvillestudios/maverick/cinematic'
import * as render from '@morvillestudios/maverick/render3d'
import {roomPortraits} from './room-portraits.mjs'
import {inspectRoute,navigationAvailable} from './room-navigation.mjs'
import * as engine from '@morvillestudios/maverick/production'
import {mountViewport} from '@morvillestudios/maverick/render3d'
import {roomDisplay,mountParticleEditor3D,duplicateRoomObject,assetHash,castEntry,createRoomSimulation,starterRoom,validateRoom} from '@morvillestudios/maverick/production'
import * as behavior from '../../src/game/RoomBehavior.ts'
const {roomInput}=behavior

const $=id=>document.getElementById(id)
const view=mountViewport($('stage'),{studio:true})
const display=roomDisplay(view)
const Profiler=Reflect.get(engine,'FrameProfiler3D')
const profiler=Profiler && new Profiler(view,120)
let lastReport=0
function report(){
  if(!profiler||!room||!$('graphics').open)return
  const {p50Ms,p95Ms}=profiler.report()
  const sample=profiler.latest()
  const reasons={
    disabled:'Skin batching is off for this view.',
    shadows:'Shadow passes require separate submissions.',
    unsupported:'The current renderer or mesh does not support batching.',
    count:'Too few matching actors to batch.',
    materialOrRig:'Materials or skeletons differ.',
    coincident:'Overlapping actors require separate draws.'
  }
  const notes=Object.entries(sample?.actorBatches?.fallbacks??{}).filter(([,count])=>count)
    .map(([key,count])=>count+' × '+(reasons[key]??key))
  $('batch-notes').textContent=notes.join(' ')
  $('report').textContent=JSON.stringify({
    submitMs:sample?.submitMs,gpuMs:sample?.gpuMs??'unavailable',p50Ms,p95Ms,
    passes:sample?.passes,programs:sample?.programs,actorBatches:sample?.actorBatches??'unavailable',
    memory:profiler.memory(),models:room.assets.map(({id,bytes})=>({id,bytes})),
    capabilities:profiler.capabilities
  },null,2)
}
$('graphics').ontoggle=()=>{if(room)report()}

// Keep the authored camera bank and particles on their original viewport.
const evaluatePose=Reflect.get(engine,'evaluatePose3D')
const inspectFrame=Reflect.get(engine,'inspectFrame3D')
$('inspect-frame').disabled=!inspectFrame||!evaluatePose
$('inspect-frame').onclick=()=>action(()=>{
  if(!simulation)return
  if(running)$('play').click()
  const frame=simulation.frame()
  try{
    const inspected=inspectFrame(view,()=>display.draw(frame,room.shading,room.particles,simulation.tick/60))
    // Read the displayed simulation pose before evaluatePose samples intermediate frames.
    const target=frame.actors?.find(actor=>actor.id===selected)
    const mesh=$('clearance-mesh').value
    const clearance=mesh===''?undefined:inspectMesh(view,target,Number(mesh),loaded.get(target?.asset),
      simulation.tick,$('clearance-floor').valueAsNumber)
    const actors=[]
    for(const actor of frame.actors??[]){
      const sample=poseSampler(view,frame,actor,Reflect.get(cinematic,'rendererVersion3D'))
      const info=loaded.get(actor.asset)
      const {diagnostics}=evaluatePose(info,actor,sample,{seconds:simulation.tick/60,diagnostics:true})
      actors.push({id:actor.id,position:actor.position,writers:diagnostics.writers.length,overlaps:diagnostics.overlaps})
    }
    $('frame-details').textContent=JSON.stringify({
      tick:simulation.tick,actors,clearance,obstacles:engine.roomColliders(room),bounds:room.bounds,
      draws:inspected.draws.slice(0,20).map(({pass,object,material,shader})=>({pass,object,material,shader}))
    },null,2)
  }finally{draw()}
})
const createSession=Reflect.get(engine,'createGraphicsSession3D')
$('compare').disabled=!createSession
let session,request,frame
function closeComparison(){
  request?.abort()
  session?.dispose()
  session=frame=undefined
  $('snapshot').replaceChildren()
}
async function compare(recover=false){
  request?.abort()
  request=new AbortController()
  const {signal}=request, host=$('snapshot'), choice=$('backend').value
  $('backend-info').textContent='Preparing frame…'
  $('recover').disabled=$('backend').disabled=true
  try{
    if(!session){
      const next=await createSession(host,{backend:choice},signal)
      try{
        for(const asset of room.assets){
          const response=await fetch('/models/'+asset.sha256+'.glb',{signal})
          const bytes=await response.arrayBuffer()
          if(!response.ok||await assetHash(bytes)!==asset.sha256)throw Error('Changed model '+asset.id)
          await next.loadGLB(asset.id,bytes,signal)
        }
        signal.throwIfAborted()
        session=next
      }catch(error){next.dispose();throw error}
    }else if(recover)await session.recover(signal)
    else await session.switchBackend(choice,signal)
    signal.throwIfAborted()
    session.resize(host.clientWidth,host.clientHeight,Number($('resolution').value))
    const stats=session.render(frame)
    const {actual,requested,reason,maxTextureSize}=session.info
    $('backend-info').textContent=[requested+' → '+actual,reason,stats.draws+' draws','Max texture '+maxTextureSize,session.retainedBytes+' retained bytes'].filter(Boolean).join(' · ')
  }catch(error){
    if(!signal.aborted)$('backend-info').textContent=error.message+' · Try WebGL2.'
  }finally{
    if(!signal.aborted)$('recover').disabled=$('backend').disabled=false
  }
}
$('compare').onclick=()=>{
  if(busy||!simulation)return
  if(running)$('play').click()
  frame=simulation.frame()
  $('comparison').showModal()
  compare()
}
$('backend').onchange=()=>compare()
$('recover').onclick=()=>compare(true)
$('dismiss').onclick=()=>$('comparison').close()
$('comparison').onclose=closeComparison
let room,revision,simulation,selected='',running=false,last,elapsed=0,busy=false,dirty=false
const history=[],future=[],keys=new Set(),loaded=new Map()
function status(text,error=false){$('status').textContent=text;$('status').dataset.error=String(error)}
async function post(data,path='room'){
  const r=await fetch('/__maverick/ide/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Maverick-IDE':'1'},body:JSON.stringify(data)})
  if(!r.ok)throw Error((await r.json()).error)
  return path==='export'?r.blob():r.json()
}
function lock(){
  updateLookControls()
  checkpointControls()
  for(const id of ['undo','redo','files','replace-model','stream-files','stream-distance','stream-bind','stream-clear','stream-prune','group','box','sphere','open','export','save'])$(id).disabled=busy||running
  $('undo').disabled||=!history.length
  $('redo').disabled||=!future.length
  $('avoid').disabled=busy||running||!room?.landscape?.length
  $('land').inert=busy||running
  $('fields').inert=busy||running
  $('play').disabled=$('step').disabled=$('stop').disabled=busy||!simulation
}
async function action(fn){
  if(busy)return
  busy=true;lock()
  try{await fn()}catch(e){status(e.message,true)}finally{portraits.collect();busy=false;lock()}
}
const portraits=roomPortraits({$,engine,loaded,post,action,draw,state:{
  get selected(){return selected},get revision(){return revision},get room(){return room},get dirty(){return dirty},
  get busy(){return busy},get running(){return running},get simulation(){return simulation}
}})
const {updateLookControls,saveLooks,portraitFrame}=portraits
const faces=facialInspector({$,view,engine,draw,status})
budgetInspector($)
const captureState=Reflect.get(behavior,'captureRoomState')
const restoreState=Reflect.get(behavior,'restoreRoomState')
let checkpoint,terrainSnapshotError
function checkpointControls(){
  const reason=!simulation?.snapshot?'Requires Room snapshots in Maverick 1.2.1.':
    terrainSnapshotError?terrainSnapshotError:
    (captureState!==undefined||restoreState!==undefined)&&(typeof captureState!=='function'||typeof restoreState!=='function')?
      'Export both captureRoomState and restoreRoomState in RoomBehavior.ts.':''
  $('room-mark').disabled=!!reason||busy||running
  $('room-restore').disabled=$('room-mark').disabled||!checkpoint
  $('room-mark-status').textContent=reason||(checkpoint?'Captured tick '+checkpoint.world.tick:'No checkpoint')
  $('room-mark-scope').textContent=captureState?'Includes game state from RoomBehavior.ts.':'Engine state only. Game scripts must restore their own progress.'
  $('prepare-frame').disabled=busy||running||!simulation||!render.prepareFrameAsync
}
$('room-mark').onclick=()=>action(()=>{
  checkpoint={world:simulation.snapshot(),script:structuredClone(captureState?.())}
  status('Captured Room tick '+simulation.tick)
})
$('room-restore').onclick=()=>action(()=>{
  if(!simulation.validateSnapshot(checkpoint.world))throw Error('Capture a new checkpoint for this Room.')
  const previous=simulation.snapshot()
  const script=structuredClone(captureState?.())
  simulation.restore(checkpoint.world)
  try{restoreState?.(structuredClone(checkpoint.script))}
  catch(error){
    simulation.restore(previous)
    restoreState(script)
    throw error
  }
  elapsed=0;last=undefined;keys.clear()
  draw()
  status('Restored Room tick '+simulation.tick)
})
$('prepare-frame').onclick=()=>action(async()=>{
  const frame=portraitFrame()
  faces.apply(frame,simulation.tick)
  try{
    await render.prepareFrameAsync(view,frame)
    status('Prepared '+room.actors.length+' actors from '+room.assets.length+' models')
  }finally{draw()}
})
const devicePack = Reflect.get(engine,'deviceCharacter3D')
const chooseTier = Reflect.get(engine,'chooseCharacter3D')
if(devicePack && chooseTier) {
  $('tier').add(new Option('Device budget','device'))
  $('device-import').hidden=false
}
function demand(){
  return {preference:$('pack-preference').value,device:$('pack-device').value.trim()||undefined,
    visible:$('pack-count').valueAsNumber,triangles:$('pack-triangles').valueAsNumber,
    transferBytes:$('pack-transfer').valueAsNumber*1048576,residentBytes:$('pack-memory').valueAsNumber*1048576}
}
function modelEntries(build,files) {
  if($('tier').value!=='device') return build
    ? build.entries.filter(e=>e.lod===$('tier').value).map(e=>castEntry(build,e.id,e.lod))
    : files.filter(f=>/\.glb$/i.test(f.name)).map(f=>({file:f.name,id:f.name.slice(0,-4)}))
  if(!build)throw Error('Select manifest.json and the exported GLBs together.')
  const pack=devicePack(build,$('pack-project').value,$('pack-revision').value,$('pack-member').value)
  const choice=chooseTier(pack,demand())
  $('pack-result').textContent=[choice.entry?.lod,choice.reason].filter(Boolean).join(' · ')
  if(!choice.entry)throw Error(choice.reason)
  $('pack-result').textContent+=' · '+choice.transferBytes+' transfer bytes · '+choice.overlapBytes+
    ' resident bytes · '+choice.entry.triangles*$('pack-count').valueAsNumber+' visible triangles'
  return [choice.entry]
}
const Stream=Reflect.get(engine,'CharacterStream3D'),Library=Reflect.get(engine,'CastLibrary3D')
let preview,streamState
function endPreview(){
  if(!preview)return
  preview.stream.dispose()
  preview.library.dispose()
  preview=undefined
  $('stream-stop').disabled=true
  $('stream-report').textContent=''
}
function showStreams(data){
  streamState=data
  $('stream-prune').hidden=$('stream-bind').hidden=$('stream-clear').hidden=!data?.supported
  $('stream-bindings').textContent=data?.supported?'Bound actors: '+(Object.keys(data.document.actors).join(', ')||'none'):''
}
async function bindStream(clear){
  if(dirty||!revision)throw Error('Save the Room first.')
  const actors=structuredClone(streamState.document.actors)
  if(clear==='stale'){
    const stale=Object.keys(actors).filter(id=>!room.actors.some(a=>a.id===id&&a.asset===actors[id].asset))
    if(!stale.length){status('All stream bindings match saved actors.');return}
    if(!confirm('Remove bindings for missing or changed actors? '+stale.join(', ')))return
    for(const id of stale)delete actors[id]
    showStreams(await post({action:'save',roomRevision:revision,revision:streamState.revision,document:{version:1,actors}},'streams'))
    return
  }
  const actor=room.actors.find(a=>a.id===selected)
  if(!actor)throw Error('Select an actor.')
  if(clear){
    if(!Object.hasOwn(actors,actor.id))throw Error('No stream for that actor.')
    if(!confirm('Remove the game stream for '+actor.id+'? The fixed model will remain.'))return
    delete actors[actor.id]
  }else{
    if(preview?.stream.actorId!==actor.id)throw Error('Preview tiers on this actor first.')
    const {pack,member,build,read}=preview
    if(!confirm('Confirm rights for all '+pack.costs.length+' tiers and bind '+member+' to '+actor.id+'? This replaces any previous stream. Streamed models use their own materials.'))return
    const budget=demand()
    for(const entry of pack.costs){
      const bytes=await read(entry.file,new AbortController().signal)
      if(bytes.byteLength!==entry.bytes||await assetHash(bytes)!==entry.sha256)throw Error('Model mismatch '+entry.file)
      await storeModel(bytes,entry.sha256)
    }
    actors[actor.id]={asset:actor.asset,member,project:build.projectId,revision:build.revision,demand:budget,
      build:{format:build.format,formatVersion:build.formatVersion,projectId:build.projectId,revision:build.revision,
        deviceProfile:pack.profile,entries:pack.costs,characters:[pack.manifest]}}
  }
  showStreams(await post({action:'save',roomRevision:revision,revision:streamState.revision,document:{version:1,actors}},'streams'))
}
$('stream-prune').onclick=()=>action(()=>bindStream('stale'))
$('stream-bind').onclick=()=>action(()=>bindStream(false))
$('stream-clear').onclick=()=>action(()=>bindStream(true))
function pose(id){
  const actor=simulation.frame().actors?.find(a=>a.id===id)
  if(!actor)throw Error('Select an actor before previewing tiers.')
  const {asset,portrait,id:actorId,...transform}=actor
  return transform
}
async function switchTier(){
  if(!preview)return
  const current=preview
  const {pack,stream,member,library}=current
  const projected=stream.detail(member,$('stream-distance').valueAsNumber,0.5)
  const choice=chooseTier(pack,{...demand(),projected,current:stream.lod})
  if(!choice.entry)throw Error(choice.reason)
  const actor=await stream.switchTo(member,choice.entry.lod,()=>pose(stream.actorId))
  if(current!==preview)return
  current.asset=actor.asset
  draw()
  $('stream-report').textContent=stream.actorId+' · '+stream.lod+' · '+choice.reason+' · '+library.residency.activeBytes+' active bytes'
}
if(Stream&&Library&&devicePack&&chooseTier){
  $('stream-controls').hidden=false
  $('stream-files').onchange=e=>{
    const files=[...e.target.files],id=selected
    e.target.value=''
    action(async()=>{
      pose(id)
      const json=files.find(f=>f.name==='manifest.json')
      if(!json||json.size>2*1024*1024)throw Error('Choose a manifest.json up to 2 MiB and the tier GLBs.')
      const build=JSON.parse(await json.text()),member=$('pack-member').value
      const pack=devicePack(build,$('pack-project').value,$('pack-revision').value,member)
      const read=async(name,signal)=>{
        signal.throwIfAborted()
        const matches=files.filter(f=>f.name===name)
        if(matches.length!==1||matches[0].size>47*1024*1024)throw Error('Select one '+name+' up to 47 MiB.')
        return matches[0].arrayBuffer()
      }
      endPreview()
      const library=new Library(view,0)
      try{
        const stream=new Stream(library,pack.manifest,build,read,id)
        preview={stream,library,member,pack,build,read}
        $('stream-stop').disabled=false
        await switchTier()
      }catch(error){
        if(preview?.library===library)endPreview()
        else library.dispose()
        draw()
        throw error
      }
    })
  }
  $('stream-distance').onchange=()=>action(switchTier)
  $('stream-stop').onclick=()=>{endPreview();draw()}
  window.addEventListener('pagehide',e=>{if(!e.persisted)endPreview()})
}
function draw(){
  if(!simulation)return
  const frame=portraitFrame()
  if(preview?.asset){
    const actor=frame.actors?.find(a=>a.id===preview.stream.actorId)
    if(actor){actor.asset=preview.asset;delete actor.portrait}
  }
  faces.apply(frame,simulation.tick)
  const render=()=>display.draw(frame,room.shading,room.particles,simulation.tick/60)
  const start=performance.now()
  const stats=profiler?profiler.measure(simulation.tick,render):render()
  const drawMs=profiler?.latest()?.submitMs??performance.now()-start
  if(start-lastReport>350||!running){report();faces.inspect();lastReport=start}
  $('metrics').textContent='Tick '+simulation.tick+' · '+stats.draws+' draws · '+stats.triangles+' triangles · '+drawMs.toFixed(2)+' ms draw call · '+room.actors.length+' actors'
}
function reset(keepCheckpoint=false){
  endPreview()
  if(!keepCheckpoint){
    checkpoint=undefined
    faces.select(undefined,undefined)
  }
  running=false;elapsed=0;last=undefined;keys.clear()
  $('play').textContent='Play'
  $('avoid-info').textContent=''
  if(!room.landscape?.length)$('avoid').checked=false
  try{simulation=createRoomSimulation(room,roomInput,{actorCollisions:$('avoid').checked})}
  catch(error){
    if(!$('avoid').checked)throw error
    $('avoid').checked=false
    simulation=createRoomSimulation(room,roomInput)
    $('avoid-info').textContent='Collision preview off · '+error.message
  }
  terrainSnapshotError=''
  // Older game pins expose snapshot() but reject painted terrain.
  if(room.landscape?.length&&simulation.snapshot){
    try{simulation.snapshot()}catch(error){terrainSnapshotError='Terrain checkpoint unavailable · '+error.message}
  }
  draw();lock()
}
function commit(next,choice=selected){
  validateRoom(next)
  createRoomSimulation(next)
  const previous=room
  room=next
  try{reset()}catch(error){room=previous;reset();throw error}
  selected=choice;dirty=true
  history.push(previous)
  if(history.length>64)history.shift()
  future.length=0
  inspect();status('Unsaved changes')
}
function edit(change){
  const copy=structuredClone(room)
  try{change(copy);commit(copy)}catch(e){inspect();status(e.message,true)}
}
function button(parent,label,fn){
  const b=document.createElement('button')
  b.textContent=label;b.onclick=fn;parent.append(b)
  return b
}
function field(label,value,change,options){
  const l=document.createElement('label')
  l.textContent=label
  const el=document.createElement(options?'select':'input')
  if(options)for(const v of options)el.add(new Option(v||'None',v))
  else if(typeof value==='number'){el.type='number';el.step='any'}
  else if(typeof value==='boolean')el.type='checkbox'
  if(el.type==='checkbox')el.checked=value
  else el.value=Array.isArray(value)?value.join(', '):value
  el.onchange=()=>edit(copy=>{
    const v=el.type==='checkbox'?el.checked:el.type==='number'?el.valueAsNumber:
      Array.isArray(value)?el.value.split(',').map(Number):el.value
    change(copy,v)
  })
  l.append(el);$('fields').append(l)
}
const deckOf=t=>t.deck??(t.bridge?1:0)
$('deck').onchange=()=>{
  if($('brush').value==='Bridge')$('brush').value='Steps'
  $('elevation').value=Number($('deck').value)*21/10||.3
  landscape()
}
$('brush').onchange=()=>{
  if($('brush').value==='Bridge'){
    $('deck').value='1'
    if(!($('elevation').valueAsNumber>=2))$('elevation').value='2.1'
    landscape()
  }
}
let endpoints=[],route
$('routes').hidden=!navigationAvailable
function previewRoute(){
  route=undefined
  $('route-source').value=''
  const result=$('route-result')
  result.textContent=endpoints.length?'Choose a goal.':'Choose a start.'
  if(endpoints.length!==2)return
  try{
    const {path,source}=inspectRoute(room,endpoints,$('link-kind').value,$('link-busy').checked)
    route=new Set(path.map(step=>step.tile.id))
    result.textContent=path.length?(path.length-1)+' steps · cost '+path.at(-1).cost+(path.some(s=>s.link)?' · uses link':' · walking'):'No available route'
    $('route-source').value=source
  }catch(error){result.textContent=error.message}
}
$('routes').ontoggle=()=>{endpoints=[];landscape()}
$('link-kind').onchange=$('link-busy').onchange=()=>landscape()
function landscape(){
  if(!room)return
  previewRoute()
  const grid=$('terrain'),[a,b,c,d]=room.bounds
  grid.replaceChildren()
  $('help').textContent=room.landscape?.length?'WASD grid travel · Shift run':'WASD move · Shift run · Space jump'
  const left=Math.ceil(a+.5),top=Math.ceil(b+.5)
  if((c-a)*(d-b)>4096||room.bounds.some(v=>Math.abs(v)>1e7)){grid.textContent='Reduce navigation bounds to 4096 square metres to paint.';return}
  const width=Math.floor(c-.5)-left+1
  if(width<=0)return
  grid.style.gridTemplateColumns='repeat('+width+',1fr)'
  const deck=Number($('deck').value)
  const tiles=new Map()
  for(const tile of room.landscape??[]){
    const key=tile.x+','+tile.z
    if(!tiles.has(key))tiles.set(key,[])
    tiles.get(key).push(tile)
  }
  for(let z=top;z<=d-.5;z++)for(let x=left;x<=c-.5;x++){
    const column=tiles.get(x+','+z)??[]
    const tile=column.find(t=>deckOf(t)===deck)
    const label=tile?.bridge?'B':tile?.riseX?(tile.riseX>0?'→':'←'):
      tile?.riseZ?(tile.riseZ>0?'↓':'↑'):tile?.y??(column.length?'○':'·')
    const cell=button(grid,label,()=>edit(r=>{
      const brush=$('brush').value
      r.landscape=(r.landscape??[]).filter(t=>t.x!==x||t.z!==z||deckOf(t)!==deck)
      if(brush!=='Erase')r.landscape.push({x,z,y:$('elevation').valueAsNumber,deck,
        color:parseInt($('ground').value.slice(1),16),bridge:brush==='Bridge',
        riseX:brush==='Ramp east' ? .4 : brush==='Ramp west' ? -.4 : 0,
        riseZ:brush==='Ramp south' ? .4 : brush==='Ramp north' ? -.4 : 0})
    }))
    if($('routes').open){
      const key=deck*width*(Math.floor(d-.5)-top+1)+(z-top)*width+x-left
      if(route?.has(key))cell.style.outline='2px solid #73e0c0'
      const index=endpoints.findIndex(p=>p.x===x&&p.z===z&&p.deck===deck)
      if(index>=0)cell.textContent=index?'B':'A'
      cell.onclick=()=>{
        if(endpoints.length===2)endpoints=[]
        endpoints.push({x,z,deck})
        landscape()
      }
    }
    cell.title='X '+x+', Z '+z+' · Editing deck '+deck+
      column.map(t=>' · Deck '+deckOf(t)+' at '+t.y+' m').join('')
    cell.setAttribute('aria-label',cell.title)
    if(tile)cell.style.background='#276257'
  }
}
function staircase(){
  return Array.from({length:8},(_,i)=>({x:i-3,z:3,y:Math.min(i+1,7)*3/10,bridge:i===7}))
}
$('stairs').onclick=()=>edit(r=>{
  $('deck').value='1'
  $('elevation').value='2.1'
  r.landscape=[...(r.landscape??[]).filter(t=>t.z!==3||t.x< -3||t.x>4),...staircase()]
})
$('crossing').onclick=()=>edit(r=>{
  const gold=0xe6ac51
  const walk=staircase()
  for(let i=1;i<=7;i++)walk.push({x:4,z:3-i,y:(7+i)*3/10,deck:1,color:0x509fc4})
  for(let z=-4;z<=3;z++)walk.push({x:3,z,y:4.5,deck:2,color:gold})
  walk.push({x:4,z:3,y:4.5,deck:2,color:gold})
  $('deck').value='2'
  $('elevation').value='4.5'
  if($('brush').value==='Bridge')$('brush').value='Steps'
  r.landscape=[...(r.landscape??[]).filter(t=>!walk.some(p=>p.x===t.x&&p.z===t.z)),...walk]
})
$('clear-land').onclick=()=>edit(r=>delete r.landscape)
function inspect(){
  endpoints=[]
  if(room)landscape()
  const tree=$('tree'),panel=$('fields')
  tree.replaceChildren();panel.replaceChildren()
  const node=room.nodes.find(n=>n.id===selected),actor=room.actors.find(a=>a.id===selected)
  const materials=actor && loaded.get(actor.asset)?.materials
  faces.select(actor,actor&&loaded.get(actor.asset))
  const meshes=actor&&loaded.get(actor.asset)?.meshes
  const picker=$('clearance-mesh')
  const previous=picker.dataset.asset===actor?.asset?picker.value:''
  picker.replaceChildren(new Option(!actor?'Select an actor':meshes?.length?'Off':'Mesh data unavailable',''),
    ...(meshes??[]).map(({name},i)=>new Option(i+' · '+name,String(i))))
  picker.disabled=!meshes?.length
  picker.dataset.asset=actor?.asset??''
  picker.value=previous
  $('replace-label').hidden=!actor
  $('portrait-panel').hidden=!(portraits.available && materials?.length)
  $('portrait-material').replaceChildren(...(materials||[]).map(name=>new Option(name,name)))
  if(!node&&!actor)selected=''
  const choose=(id,name)=>button(tree,name,()=>{selected=id;inspect()}).setAttribute('aria-current',String(id===selected))
  choose('','Camera & light')
  for(const n of room.nodes)choose(n.id,(n.parent?n.parent+' / ':'')+n.id)
  for(const a of room.actors)choose(a.id,'◇ '+a.id)
  if(!selected){
    const w=room.world
    button(panel,'Add particle effect',()=>edit(r=>(r.particles??=[]).push({preset:'magic',position:[0,1,0]}))).id='add-effect'
    for(const [index,settings] of (room.particles??[]).entries()){
      mountParticleEditor3D(panel,settings,next=>{
        const copy=structuredClone(room)
        if(next.preset!==settings.preset&&['rain','snow','wind','petals'].includes(next.preset)){
          next.position=[next.position[0],next.height,next.position[2]]
        }
        copy.particles[index]=next
        commit(copy)
      })
      button(panel,'Remove effect '+(index+1),()=>edit(r=>r.particles.splice(index,1)))
    }
    if(w.camera.kind==='perspective'){
      field('Shading',room.shading?.look??'realistic',(r,look)=>r.shading={...r.shading,look},['realistic','cel','anime'])
      if(room.shading?.look==='anime'){
        for(const [name,key,initial] of [['Paint bands (2–8)','bands',4],['Brush (0–1)','brush',.35],
          ['Rim light (0–1)','rim',0],['Shadow strength (0–1)','shadowStrength',1],['Ink (0–1)','ink',.85],['Ink width (0–5 px)','inkWidth',1.5]])
          field(name,room.shading[key]??initial,(r,v)=>r.shading[key]=v)
        for(const [name,key,initial] of [['Rim light (hex)','rimColor',0xffd994],['Ink (hex)','inkColor',0x19152c],['Shadow tint (hex)','shadowTint',0x8785d9]])
          field(name,(room.shading[key]??initial).toString(16).padStart(6,'0'),
            (r,v)=>r.shading[key]=/^[a-f0-9]{6}$/i.test(v)?parseInt(v,16):NaN)
      }
    }
    field('Camera XYZ',w.camera.position,(r,v)=>r.world.camera.position=v)
    field('Target XYZ',w.camera.target,(r,v)=>r.world.camera.target=v)
    const key=w.camera.kind==='perspective'?'fov':'height'
    field(key==='fov'?'Field of view (radians)':'Height',w.camera[key],(r,v)=>r.world.camera[key]=v)
    field('Sun enabled',!!w.sun,(r,v)=>{
      if(v)r.world.sun=starterRoom().world.sun
      else delete r.world.sun
    })
    if(w.sun){
      field('Sun XYZ',w.sun.position,(r,v)=>r.world.sun.position=v)
      field('Sun intensity',w.sun.intensity,(r,v)=>r.world.sun.intensity=v)
      field('Shadows',w.sun.shadows??false,(r,v)=>r.world.sun.shadows=v)
    }
    field('Ambient',w.ambient??1,(r,v)=>r.world.ambient=v)
    field('Navigation bounds (X, Z, X, Z)',room.bounds,(r,v)=>r.bounds=v)
  }else{
    const list=node?'nodes':'actors',item=node??actor
    const target=r=>r[list].find(n=>n.id===selected)
    field('Position XYZ',item.position??[0,0,0],(r,v)=>target(r).position=v)
    if(node){
      field('Parent',node.parent??'',(r,v)=>target(r).parent=v||undefined,['',...room.nodes.filter(n=>n.id!==selected).map(n=>n.id)])
      field('Rotation XYZ (radians)',node.rotation??[0,0,0],(r,v)=>target(r).rotation=v)
      field('Scale XYZ',node.scale??[1,1,1],(r,v)=>target(r).scale=v)
      field('Spin (radians/sec)',node.spin??0,(r,v)=>target(r).spin=v)
      field('Loop travel',!!node.travel,(r,v)=>target(r).travel=v?{offset:[0,1,0],seconds:2}:undefined)
      if(node.travel){
        field('Travel XYZ',node.travel.offset,(r,v)=>target(r).travel.offset=v)
        field('Round trip (seconds)',node.travel.seconds,(r,v)=>target(r).travel.seconds=v)
      }
      button(panel,'Duplicate subtree',()=>{
        const id=unique(node.id+'-copy')
        try{commit(duplicateRoomObject(room,node.id,id),id)}catch(error){status(error.message,true)}
      })
      if(node.shape!=='group'){
        field('Color (hex)',(node.color??0xffffff).toString(16).padStart(6,'0'),(r,v)=>target(r).color=/^[a-f0-9]{6}$/i.test(v)?parseInt(v,16):NaN)
        field('Solid bounds',!!node.solid,(r,v)=>target(r).solid=v)
      }
    }else{
      field('Behavior',actor.control,(r,v)=>{
        target(r).control=v
        if(v==='patrol')target(r).route??=[[-2,0,-2],[2,0,2]]
      },['static','player','patrol'])
      if(actor.control==='patrol')field('Patrol points (JSON)',JSON.stringify(actor.route),(r,v)=>target(r).route=JSON.parse(v))
      for(const clip of ['idle','walk','run','jump'])
        field(clip,actor[clip]??'',(r,v)=>target(r)[clip]=v||undefined,['',...loaded.get(actor.asset).clips.map(c=>c.name)])
      if(engine.createRoomCharacters3D){
        const character=r=>target(r).character??={}
        field('Character priority',actor.character?.priority??'normal',(r,v)=>character(r).priority=v,['normal','interactive'])
        if(!room.landscape?.length){
          for(const [key,initial] of [['radius',.25],['height',1.8]])
            field('Character '+key+' (m)',actor.character?.bounds?.[key]??initial,(r,v)=>{
              const bounds=character(r).bounds??={radius:.25,height:1.8}
              bounds[key]=v
            })
        }
      }
      button(panel,'Duplicate actor',()=>{
        const next=structuredClone(room),id=unique('actor')
        next.actors.push({...structuredClone(actor),id,control:'static'})
        try{commit(next,id)}catch(error){status(error.message,true)}
      }).title='Share the same model with an independent pose, control and collision bounds.'
    }
    button(panel,'Remove',()=>edit(r=>{
      r[list]=r[list].filter(n=>n.id!==selected)
      // Retained models may be used by external tier maps.
    }))
  }
  lock()
}
function unique(name,data=room){
  let i=1
  while([...data.nodes,...data.actors].some(n=>n.id===name+i))i++
  return name+i
}
async function open(){
  if((dirty||portraits.dirty)&&!confirm('Discard unsaved room and material changes?'))return
  const data=await post({kind:'open'})
  validateRoom(data.room)
  const commitPortraits=await portraits.stage(data)
  const incomingStreams=Stream?await post({action:'read'},'streams'):null
  for(const asset of data.room.assets){
    if(asset.id!=='glb-'+asset.sha256)throw Error('Invalid model identity')
  }
  createRoomSimulation(data.room)
  // Reuse current assets while prepareRoom validates incoming hashes and clips.
  // Rollback must only unload models acquired during this attempt.
  const staging={
    get status(){return view.status},
    loadGLB:(id,bytes,signal)=>loaded.get(id)??view.loadGLB(id,bytes,signal),
    unloadGLB(id){if(!loaded.has(id))view.unloadGLB(id)}
  }
  const {loaded:incoming}=await engine.prepareRoom(staging,data.room,async hash=>{
    const response=await fetch('/models/'+hash+'.glb')
    if(!response.ok)throw Error('Missing model '+hash)
    return response.arrayBuffer()
  })
  for(const id of loaded.keys())if(!incoming.has(id))view.unloadGLB(id)
  commitPortraits()
  showStreams(incomingStreams)
  loaded.clear()
  for(const [id,info] of incoming)loaded.set(id,info)
  room=data.room;revision=data.revision;dirty=false;history.length=future.length=0
  reset();inspect();status(revision?'Room reopened':'Starter room · save to launch this room at startup')
}
async function save(){
  revision=(await post({kind:'save',room,revision})).revision
  dirty=false
  await saveLooks()
  status('Saved · open the game to play')
}
async function storeModel(bytes,hash){
  const raw=new Uint8Array(bytes)
  let binary=''
  for(let i=0;i<raw.length;i+=32768)binary+=String.fromCharCode(...raw.subarray(i,i+32768))
  await post({kind:'model',hash,base64:btoa(binary)})
}
async function importModels(files,replaceId){
  const json=files.find(f=>f.name==='manifest.json')
  const build=json&&JSON.parse(await json.text())
  const entries=modelEntries(build,files)
  if(!entries.length)throw Error('No models at the selected detail tier')
  const next=structuredClone(room),added=[]
  const target=replaceId&&next.actors.find(a=>a.id===replaceId)
  if(replaceId&&(!target||entries.length!==1))throw Error('Select one model for an existing actor.')
  if(target&&!confirm('Replace '+target.id+' with '+entries[0].file+'? Confirm import rights. Existing model tiers stay in the export inventory. Existing portrait maps will not transfer.'))return
  try{
    for(const entry of entries){
      const file=files.find(f=>f.name===entry.file)
      if(!file)throw Error('Select the manifest and '+entry.file+' together')
      if(file.size>47*1024*1024)throw Error('Use a GLB up to 47 MiB. Select a smaller Avatarium detail tier.')
      status('Loading '+file.name)
      const bytes=await file.arrayBuffer(),sha256=await assetHash(bytes)
      if(build&&(entry.bytes!==bytes.byteLength||entry.sha256!==sha256))throw Error('Asset mismatch '+file.name)
      const asset='glb-'+sha256
      if(!loaded.has(asset)){
        const info=await view.loadGLB(asset,bytes)
        added.push(asset);loaded.set(asset,info)
        await storeModel(bytes,sha256)
      }
      if(!next.assets.some(a=>a.id===asset))next.assets.push({id:asset,bytes:bytes.byteLength,sha256})
      if(target){
        for(const key of ['idle','walk','run','jump']){
          if(target[key]&&!loaded.get(asset).clips.some(c=>c.name===target[key]))throw Error('Missing replacement clip '+target[key])
        }
        target.asset=asset
        continue
      }
      const id=unique(entry.id+'-',next)
      const clip=name=>loaded.get(asset).clips.find(c=>c.name.toLowerCase()===name)?.name
      next.actors.push({id,asset,position:[next.actors.length%2?2:-2,0,2],
        control:next.actors.length?'static':'player',idle:clip('idle'),walk:clip('walk'),run:clip('run'),jump:clip('jump')})
    }
    commit(next,target?.id??next.actors.at(-1).id)
  }catch(error){for(const id of added){view.unloadGLB(id);loaded.delete(id)}throw error}
}
for(const shape of ['box','sphere','group'])$(shape).onclick=()=>{
  const next=structuredClone(room),id=unique(shape)
  next.nodes.push({id,shape,position:[-2,.5,0],color:0x87ddc4,castShadow:true})
  commit(next,id)
}
$('replace-model').onchange=e=>{
  const files=[...e.target.files],id=selected
  e.target.value=''
  if(id&&files.length)action(()=>importModels(files,id))
}
$('files').onchange=e=>{const files=[...e.target.files];e.target.value='';action(()=>importModels(files))}
$('open').onclick=()=>action(open)
$('save').onclick=()=>action(save)
$('export').onclick=()=>action(async()=>{
  await save()
  const url=URL.createObjectURL(await post({kind:'web'},'export'))
  const link=document.createElement('a')
  link.href=url;link.download='room.zip';link.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
  status('Exported checked web ZIP')
})
for(const [id,from,to] of [['undo',history,future],['redo',future,history]])$(id).onclick=()=>{
  if(!from.length)return
  to.push(room);room=from.pop();dirty=true;reset();inspect();status('Unsaved changes')
}
$('play').onclick=()=>{running=!running;last=undefined;$('play').textContent=running?'Pause':'Play';lock()}
$('step').onclick=()=>{if(running)$('play').click();simulation.step();draw()}
$('stop').onclick=()=>reset(true)
shareSimulation($,()=>({running,revision,tick:simulation?.tick,actors:room?.actors.length,nodes:room?.nodes.length,
  refused:busy||dirty||portraits.dirty||!!preview||!simulation}))
$('avoid').onchange=()=>{reset();inspect()}
window.onkeydown=e=>{if(!e.target.matches('input,select,textarea'))keys.add(e.code)}
window.onkeyup=e=>keys.delete(e.code)
window.onblur=()=>keys.clear()
function fit(){view.resize($('stage').clientWidth,$('stage').clientHeight,Math.min(devicePixelRatio,2)*Number($('resolution').value));draw()}
$('resolution').onchange=fit
const resize=new ResizeObserver(fit)
resize.observe($('stage'))
let raf
function loop(now){
  if(running){
    elapsed+=Math.min(.1,(now-(last??now))/1000);last=now
    const key=k=>Number(keys.has(k))
    while(elapsed>=1/60){
      simulation.step({x:key('KeyD')-key('KeyA'),z:key('KeyS')-key('KeyW'),run:keys.has('ShiftLeft'),jump:keys.has('Space')})
      elapsed-=1/60
      if(simulation.tick===$('breakpoint').valueAsNumber){
        $('play').click()
        status('Paused at tick '+simulation.tick)
        break
      }
    }
    draw()
  }
  raf=requestAnimationFrame(loop)
}
raf=requestAnimationFrame(loop)
window.addEventListener('pagehide',e=>{if(!e.persisted){cancelAnimationFrame(raf);resize.disconnect();closeComparison();portraits.dispose();profiler?.dispose();display.dispose();view.dispose()}})
action(open)
