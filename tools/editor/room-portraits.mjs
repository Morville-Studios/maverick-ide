const projectModule='/tools/portrait-maps.js'
export function releaseUnused(cache,bindings,mapIds){
  const keep=new Set()
  for(const snapshot of bindings)for(const binding of snapshot.values()){
    for(const id of mapIds(binding.portrait))keep.add(id)
  }
  for(const [id,texture] of Object.entries(cache)){
    if(keep.has(id))continue
    texture.dispose()
    delete cache[id]
  }
}

export function roomPortraits({$,engine,loaded,post,action,draw,state}){
let savedActors='{}'
let portraitPreview = new Map(),lookRevision=null,lookDirty=false
const resolvedLooks=new WeakMap()
const mapCache=Object.create(null)
let mapAdapter
const resolveLook=Reflect.get(engine,'resolvePortrait3D')
async function preloadPortrait(portrait,imports){
  mapAdapter??=await import(/* @vite-ignore */ projectModule)
  await mapAdapter.loadMaps(portrait,mapCache,location.origin+'/',undefined,imports)
  return resolveLook(portrait,mapCache)
}
$('look-map').onchange=e=>{
  const file=e.target.files[0]
  e.target.value=''
  if(!file)return
  const id=state.selected,material=$('portrait-material').value,channel=$('look-channel').value
  action(async()=>{
    const binding=structuredClone(portraitPreview.get(id))
    if(!state.room.actors.some(a=>a.id===id&&a.asset===binding?.asset))throw Error('Preview the current actor first.')
    const surface=binding?.portrait.materials[material]
    if(!surface)throw Error('Preview a layer on this material before binding a map.')
    if(file.size>8*1024*1024)throw Error('Use a PNG up to 8 MiB.')
    const bytes=new Uint8Array(await file.arrayBuffer())
    let binary=''
    for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768))
    const map=await post({action:'map',base64:btoa(binary)},'portraits')
    const target=['mask','normal'].includes(channel)?surface.layers[0]:surface
    target[channel]=map.id
    const resolved=await preloadPortrait(binding.portrait,{[map.id]:bytes.buffer})
    validateLook(resolved,loaded.get(binding.asset).materials)
    binding.maps=mapAdapter.mapIds(binding.portrait)
    checkpointLook()
    portraitPreview.set(id,binding)
    showPortraits()
    $('portrait-note').textContent='Bound '+channel+' · '+map.id.slice(0,12)
  })
}
const lookHistory=[],lookFuture=[]
function checkpointLook(){
  lookHistory.push(structuredClone(portraitPreview))
  if(lookHistory.length>64)lookHistory.shift()
  lookFuture.length=0
  lookDirty=true
}
function updateLookControls(){
  $('look-map').disabled=state.busy||state.running||!lookRevision
  $('look-save').disabled=state.busy||state.running||!lookRevision||!lookDirty
  $('look-undo').disabled=state.busy||state.running||!lookHistory.length
  $('look-redo').disabled=state.busy||state.running||!lookFuture.length
  $('portrait-preview').disabled=$('portrait-reset').disabled=state.busy||state.running
}
for(const [id,from,to] of [['look-undo',lookHistory,lookFuture],['look-redo',lookFuture,lookHistory]]){
  $(id).onclick=()=>{
    if(!from.length)return
    to.push(portraitPreview)
    portraitPreview=from.pop()
    lookDirty=true
    showPortraits()
  }
}
async function saveLooks(){
  if(!lookRevision)return
  if(state.dirty||!state.revision)throw Error('Save the Room before saving materials.')
  const actors=Object.fromEntries([...portraitPreview].filter(([id,binding])=>
    state.room.actors.some(actor=>actor.id===id&&actor.asset===binding.asset)))
  const serialized=JSON.stringify(actors)
  if(!lookDirty&&serialized===savedActors)return
  const saved=await post({action:'save',roomRevision:state.revision,revision:lookRevision,document:{version:1,actors}},'portraits')
  savedActors=serialized
  lookRevision=saved.revision
  lookDirty=false
  $('portrait-note').textContent='Saved actor materials'
}
$('look-save').onclick=()=>action(saveLooks)
window.addEventListener('beforeunload',e=>{
  if(state.dirty||lookDirty){e.preventDefault();e.returnValue=''}
})
const validateLook = Reflect.get(engine,'validatePortrait3D')
function portraitFrame() {
  const frame=state.simulation.frame()
  for(const actor of frame.actors||[]) {
    const look=portraitPreview.get(actor.id)
    if(look?.asset===actor.asset){
      if(!resolvedLooks.has(look))resolvedLooks.set(look,resolveLook(look.portrait,mapCache))
      actor.portrait=resolvedLooks.get(look)
    }
  }
  return frame
}
function showPortraits() {
  collect()
  updateLookControls()
  $('portrait-json').value=JSON.stringify(Object.fromEntries([...portraitPreview].map(([id,x])=>[id,x.portrait])),null,2)
  draw()
}
$('portrait-reset').onclick=()=>{checkpointLook();portraitPreview.clear();$('portrait-note').textContent='';showPortraits()}
$('portrait-preview').onclick=()=>{
  const selected=state.selected
  const actor=state.room.actors.find(a=>a.id===selected)
  if(!actor)return
  const name=$('portrait-material').value,role=$('portrait-role').value
  const value=$('portrait-weight').valueAsNumber
  const layer={color:parseInt($('portrait-tint').value.slice(1),16),strength:$('portrait-strength').valueAsNumber}
  const existing=portraitPreview.get(selected)
  const previous=existing?.asset===actor.asset?existing:undefined
  const prior=previous?.portrait.materials[name]
  const base=prior?.role===role?prior:{}
  const surface={...base,role,layers:[{...base.layers?.[0],...layer}],[role==='eye'?'irisDepth':'moisture']:value}
  const portrait={version:1,materials:{...previous?.portrait.materials,[name]:surface}}
  try {
    const warnings=validateLook(resolveLook(portrait,mapCache),loaded.get(actor.asset).materials)
    $('portrait-note').textContent=warnings.join(' · ') || (lookRevision?'WebGL2 · save to include in the game':'WebGL2 preview only')
    checkpointLook()
    portraitPreview.set(selected,{asset:actor.asset,portrait,maps:mapAdapter?.mapIds(portrait)??[]})
    showPortraits()
  }catch(error){
    if(existing)portraitPreview.set(selected,existing)
    else portraitPreview.delete(selected)
    $('portrait-note').textContent=error.message
    showPortraits()
  }
}
function collect(){
  if(mapAdapter)releaseUnused(mapCache,[portraitPreview,...lookHistory,...lookFuture],mapAdapter.mapIds)
}
async function stage(data){
  const looks=await post({action:'read'},'portraits')
  const matching=new Map()
  for(const [id,binding] of Object.entries(looks.document?.actors??{})){
    if(!data.room.actors.some(a=>a.id===id&&a.asset===binding.asset))continue
    validateLook(await preloadPortrait(binding.portrait))
    matching.set(id,binding)
  }
  return ()=>{
  savedActors=JSON.stringify(Object.fromEntries(matching))
  portraitPreview=matching
  lookRevision=looks.revision??null
  lookDirty=false
  lookHistory.length=lookFuture.length=0
  $('portrait-json').value=JSON.stringify(Object.fromEntries([...matching].map(([id,x])=>[id,x.portrait])),null,2)
    collect()
  }
}
return {stage,collect,saveLooks,portraitFrame,updateLookControls,get dirty(){return lookDirty},
  available:!!validateLook,dispose:()=>mapAdapter?.releaseMaps(mapCache)}
}
